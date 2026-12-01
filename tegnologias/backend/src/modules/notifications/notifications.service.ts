import { pool } from "../../db/pool.js";
import { HttpError } from "../../shared/http-error.js";

export async function listNotifications(userId: string, options: { limit: number; unreadOnly: boolean }) {
  const [result, unread] = await Promise.all([pool.query(
    `SELECT notification.id, notification.notification_type AS type, notification.title,
            notification.body, notification.data, notification.created_at AS "createdAt",
            notification.read_at AS "readAt", tx.chain_id::text AS "chainId",
            tx.tx_hash AS "txHash", tx.direction,
            tx.token_contract AS "tokenContract",
            tx.from_address AS "fromAddress", tx.to_address AS "toAddress",
            tx.amount_base_units::text AS "amountBaseUnits", tx.decimals,
            tx.status AS "transactionStatus",
            tx.created_at AS "transactionCreatedAt"
     FROM user_notifications notification
     LEFT JOIN onchain_transactions tx
       ON tx.id::text = notification.data->>'transactionId'
      AND tx.user_id = notification.user_id
     WHERE notification.user_id = $1
       AND ($2::boolean = false OR notification.read_at IS NULL)
     ORDER BY notification.created_at DESC
     LIMIT $3`,
    [userId, options.unreadOnly, options.limit],
  ), pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM user_notifications WHERE user_id = $1 AND read_at IS NULL",
    [userId],
  )]);
  const notifications = result.rows.map((row) => {
    const hasTransaction = typeof row.txHash === "string";
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      data: row.data,
      createdAt: row.createdAt,
      readAt: row.readAt,
      details: hasTransaction ? {
        chainId: Number(row.chainId),
        txHash: row.txHash,
        direction: String(row.direction).toLowerCase(),
        tokenContract: row.tokenContract,
        fromAddress: row.fromAddress,
        toAddress: row.toAddress,
        amountBaseUnits: row.amountBaseUnits,
        decimals: row.decimals,
        status: String(row.transactionStatus).toLowerCase(),
        transactionCreatedAt: row.transactionCreatedAt,
      } : null,
    };
  });
  return { notifications, unreadCount: Number(unread.rows[0]?.count ?? 0) };
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  const result = await pool.query(
    `UPDATE user_notifications SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  if (!result.rowCount) throw new HttpError(404, "NOTIFICATION_NOT_FOUND", "Notificación no encontrada");
}
