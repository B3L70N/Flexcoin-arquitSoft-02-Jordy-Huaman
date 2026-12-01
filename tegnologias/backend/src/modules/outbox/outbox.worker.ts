import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { aiAdapter } from "../ai/ai.adapter.js";

interface OutboxEvent {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  attempts: number;
}

const analyzerVersion = "risk-v1";

function formatTokenAmount(value: unknown, decimalsValue: unknown): string {
  if (typeof value !== "string" || !/^\d+$/.test(value) || !Number.isInteger(Number(decimalsValue))) return "un monto de";
  const decimals = Number(decimalsValue);
  if (decimals < 0 || decimals > 36) return "un monto de";
  const units = BigInt(value);
  if (decimals === 0) return units.toString();
  const scale = 10n ** BigInt(decimals);
  const whole = units / scale;
  const fraction = (units % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

async function claimEvents(): Promise<OutboxEvent[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const claimed = await client.query<OutboxEvent>(
      `WITH candidates AS (
         SELECT id FROM outbox_events
         WHERE processed_at IS NULL AND terminal_status IS NULL
           AND next_retry_at <= NOW() AND (locked_until IS NULL OR locked_until < NOW())
         ORDER BY created_at
         FOR UPDATE SKIP LOCKED
         LIMIT $1
       )
       UPDATE outbox_events event
       SET locked_until = NOW() + INTERVAL '60 seconds', attempts = attempts + 1
       FROM candidates
       WHERE event.id = candidates.id
       RETURNING event.id, event.event_type, event.payload, event.attempts`,
      [config.outboxBatchSize],
    );
    await client.query("COMMIT");
    return claimed.rows;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function userId(value: unknown): string | undefined {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value) ? value : undefined;
}

async function insertNotification(
  client: PoolClient,
  input: { userId: string; eventId: string; type: "TRANSACTION_STATUS" | "RISK_ADVISORY"; title: string; body: string; data: Record<string, unknown> },
): Promise<void> {
  await client.query(
    `INSERT INTO user_notifications (id, user_id, event_id, notification_type, title, body, data)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, event_id, notification_type) DO NOTHING`,
    [randomUUID(), input.userId, input.eventId, input.type, input.title, input.body.slice(0, 500), input.data],
  );
}

async function persistEventNotifications(event: OutboxEvent): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (event.event_type === "TRANSFER_COMPLETED") {
      const sender = userId(event.payload.senderUserId);
      const recipient = userId(event.payload.recipientUserId);
      const asset = typeof event.payload.asset === "string" ? event.payload.asset.slice(0, 16) : "activo";
      const recipients = [...new Set([sender, recipient].filter((id): id is string => Boolean(id)))];
      for (const recipientId of recipients) {
        await insertNotification(client, {
          userId: recipientId,
          eventId: event.id,
          type: "TRANSACTION_STATUS",
          title: "Transferencia completada",
          body: `Tu transferencia de ${asset} fue registrada como completada.`,
          data: { eventType: event.event_type },
        });
      }
    } else if (event.event_type === "ONCHAIN_TRANSACTION_STATUS_CHANGED") {
      const owner = userId(event.payload.userId);
      const status = typeof event.payload.status === "string" ? event.payload.status.toUpperCase() : "UNKNOWN";
      const transactionId = typeof event.payload.transactionId === "string" ? event.payload.transactionId : undefined;
      if (owner && transactionId) {
        const statusLabel = status === "CONFIRMED" ? "confirmado" : status === "FAILED" ? "fallido" : "pendiente";
        const chainId = Number(event.payload.chainId);
        const networkLabel = chainId === 137 ? "Polygon PoS" : chainId === 80002 ? "Polygon Amoy" : "Polygon";
        const direction = event.payload.direction === "RECEIVE" ? "RECEIVE" : "SEND";
        const notificationTitle = direction === "RECEIVE" ? "USDC recibido" : "Actualización de transacción";
        const amount = formatTokenAmount(event.payload.amountBaseUnits, event.payload.decimals);
        const notificationBody = direction === "RECEIVE"
          ? status === "FAILED"
            ? `El intento de envío de ${amount} USDC hacia tu wallet en ${networkLabel} aparece como fallido. Verifica el hash en el explorador.`
            : status === "CONFIRMED"
              ? `Has recibido ${amount} USDC en ${networkLabel}. Verifica el hash en el explorador.`
              : `Se detectó un ingreso reportado de ${amount} USDC en ${networkLabel}. El estado sigue pendiente; verifica el hash en el explorador.`
          : `El estado observado de tu transacción es ${statusLabel}. Verifica la red para confirmar su estado final.`;
        await insertNotification(client, {
          userId: owner,
          eventId: event.id,
          type: "TRANSACTION_STATUS",
          title: notificationTitle,
          body: notificationBody,
          data: {
            transactionId,
            chainId,
            txHash: event.payload.txHash,
            direction,
            fromAddress: event.payload.fromAddress,
            toAddress: event.payload.toAddress,
            amountBaseUnits: event.payload.amountBaseUnits,
            decimals: event.payload.decimals,
            status,
            nonAuthoritative: true,
          },
        });
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function createRiskAssessment(event: OutboxEvent) {
  const payload = event.payload;
  const amountUnits = typeof payload.amountUnits === "string" && /^\d+$/.test(payload.amountUnits)
    ? BigInt(payload.amountUnits)
    : 0n;
  const features = Object.freeze({
    eventType: "TRANSFER_COMPLETED",
    asset: typeof payload.asset === "string" ? payload.asset.slice(0, 16) : "UNKNOWN",
    amountBucket: amountUnits >= 10000n ? "HIGH" : amountUnits >= 1000n ? "MEDIUM" : "LOW",
  });
  return aiAdapter.assess(features);
}

async function persistProcessed(event: OutboxEvent, assessment?: Awaited<ReturnType<typeof createRiskAssessment>>): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (event.event_type === "TRANSFER_COMPLETED") {
      if (assessment) {
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO ai_risk_assessments
             (id, event_id, analyzer_version, risk_level, reason_codes, explanation, model_version)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (event_id, analyzer_version) DO NOTHING
           RETURNING id`,
          [randomUUID(), event.id, analyzerVersion, assessment.level, JSON.stringify(assessment.reasonCodes), assessment.explanation, assessment.modelVersion],
        );
        if (assessment.level === "REVIEW" && inserted.rowCount) {
          const owner = userId(event.payload.senderUserId);
          if (owner) {
            await insertNotification(client, {
              userId: owner,
              eventId: event.id,
              type: "RISK_ADVISORY",
              title: "Sugerencia automática no vinculante",
              body: `Se generó una señal informativa que requiere revisión humana. ${assessment.explanation}`,
              data: { nonBinding: true, eventType: event.event_type },
            });
          }
        }
      }
    }

    await client.query(
      `UPDATE outbox_events SET processed_at = NOW(), locked_until = NULL, last_error = NULL
       WHERE id = $1 AND processed_at IS NULL`,
      [event.id],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function recordFailure(event: OutboxEvent, error: unknown): Promise<void> {
  const client = await pool.connect();
  const terminal = event.attempts >= config.outboxMaxAttempts;
  const sanitized = error instanceof Error && error.message.startsWith("AI_PROVIDER_HTTP_")
    ? error.message.slice(0, 80)
    : error instanceof Error && error.name === "AbortError" ? "AI_PROVIDER_TIMEOUT" : "EVENT_PROCESSING_FAILED";
  try {
    await client.query(
      `UPDATE outbox_events
       SET locked_until = NULL,
           next_retry_at = CASE WHEN $2 THEN next_retry_at ELSE NOW() + LEAST(POWER(2, attempts), 3600) * INTERVAL '1 second' END,
           terminal_status = CASE WHEN $2 THEN 'DEAD' ELSE NULL END,
           last_error = $3
       WHERE id = $1 AND processed_at IS NULL`,
      [event.id, terminal, sanitized],
    );
  } finally {
    client.release();
  }
}

export async function runOutboxBatch(): Promise<number> {
  const events = await claimEvents();
  await Promise.all(events.map(async (event) => {
    try {
      await persistEventNotifications(event);
      const assessment = event.event_type === "TRANSFER_COMPLETED"
        ? await createRiskAssessment(event)
        : undefined;
      await persistProcessed(event, assessment);
    } catch (error) {
      await recordFailure(event, error);
      console.error("Outbox event processing failed", { eventId: event.id, attempt: event.attempts });
    }
  }));
  return events.length;
}

export function startOutboxWorker(intervalMs = config.outboxPollIntervalMs): () => Promise<void> {
  let stopped = false;
  let running = false;
  let inFlight: Promise<void> | undefined;

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    inFlight = (async () => {
      try {
        await runOutboxBatch();
      } catch (error) {
        console.error("Outbox poll failed", error instanceof Error ? error.message : "UNKNOWN");
      } finally {
        running = false;
      }
    })();
    await inFlight;
  };

  void tick();
  const timer = setInterval(() => void tick(), intervalMs);
  return async () => {
    stopped = true;
    clearInterval(timer);
    await inFlight;
  };
}
