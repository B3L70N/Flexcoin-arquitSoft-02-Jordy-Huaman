import { randomUUID } from "node:crypto";
import { getAddress, isAddress, type Address, type Hash } from "viem";
import { pool } from "../../db/pool.js";
import { HttpError } from "../../shared/http-error.js";
import { getUsdcContractAddress, requirePolygonChainId } from "../wallets/polygon.js";

type TransactionStatus = "PENDING" | "CONFIRMED" | "FAILED";

interface OnchainTransactionRow {
  id: string;
  chain_id: string;
  tx_hash: string;
  direction: "SEND" | "RECEIVE";
  token_contract: string;
  from_address: string;
  to_address: string;
  amount_base_units: string;
  decimals: number;
  status: TransactionStatus;
  block_number: string | null;
  confirmations: number;
  submitted_at: Date | null;
  confirmed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface OnchainTransactionInput {
  chainId: number;
  txHash: string;
  direction: "send" | "receive";
  tokenContract: string;
  fromAddress: string;
  toAddress: string;
  amountBaseUnits: string;
  decimals: number;
  status: "pending" | "confirmed" | "failed";
}

function normalizeAddress(value: string): Address {
  if (!isAddress(value, { strict: false })) {
    throw new HttpError(400, "INVALID_WALLET_ADDRESS", "La dirección EVM no es válida");
  }

  try {
    return getAddress(value);
  } catch {
    throw new HttpError(400, "INVALID_WALLET_ADDRESS", "La dirección EVM no es válida");
  }
}

function toResponse(row: OnchainTransactionRow) {
  return {
    id: row.id,
    chainId: Number(row.chain_id),
    txHash: row.tx_hash,
    direction: row.direction.toLowerCase(),
    tokenContract: row.token_contract,
    fromAddress: row.from_address,
    toAddress: row.to_address,
    amountBaseUnits: row.amount_base_units,
    decimals: row.decimals,
    status: row.status.toLowerCase(),
    blockNumber: row.block_number,
    confirmations: row.confirmations,
    submittedAt: row.submitted_at,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeInput(input: OnchainTransactionInput) {
  const chainId = requirePolygonChainId(input.chainId);
  const expectedContract = getUsdcContractAddress(chainId);
  const tokenContract = normalizeAddress(input.tokenContract);

  if (tokenContract.toLowerCase() !== expectedContract.toLowerCase()) {
    throw new HttpError(400, "INVALID_USDC_CONTRACT", "El contrato no corresponde a USDC en la red seleccionada");
  }

  if (!/^0x[a-fA-F0-9]{64}$/.test(input.txHash)) {
    throw new HttpError(400, "INVALID_TRANSACTION_HASH", "El hash de transacción no es válido");
  }

  return {
    chainId,
    txHash: input.txHash.toLowerCase() as Hash,
    direction: input.direction === "send" ? "SEND" as const : "RECEIVE" as const,
    tokenContract,
    fromAddress: normalizeAddress(input.fromAddress),
    toAddress: normalizeAddress(input.toAddress),
    amountBaseUnits: input.amountBaseUnits,
    decimals: input.decimals,
    status: input.status.toUpperCase() as TransactionStatus,
  };
}

export async function listOnchainTransactions(
  userId: string,
  options: { chainId?: number; limit: number },
) {
  const chainId = options.chainId === undefined
    ? undefined
    : requirePolygonChainId(options.chainId);
  const result = await pool.query<OnchainTransactionRow>(
    `SELECT id, chain_id::text, tx_hash, direction, token_contract, from_address,
            to_address, amount_base_units::text, decimals, status, block_number::text,
            confirmations, submitted_at, confirmed_at, created_at, updated_at
     FROM onchain_transactions
     WHERE user_id = $1 AND ($2::bigint IS NULL OR chain_id = $2)
     ORDER BY created_at DESC
     LIMIT $3`,
    [userId, chainId ?? null, options.limit],
  );

  return result.rows.map(toResponse);
}

export async function registerOnchainTransaction(
  userId: string,
  input: OnchainTransactionInput,
) {
  const normalized = normalizeInput(input);
  const walletAddress = normalized.direction === "SEND"
    ? normalized.fromAddress
    : normalized.toAddress;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const wallet = await client.query(
      `SELECT 1 FROM user_wallets
       WHERE user_id = $1 AND chain_id = $2 AND address = $3`,
      [userId, normalized.chainId, walletAddress],
    );
    if (!wallet.rowCount) {
      throw new HttpError(403, "WALLET_NOT_LINKED", "Vincula la wallet a tu cuenta antes de guardar la transacción");
    }

    const inserted = await client.query<OnchainTransactionRow>(
      `INSERT INTO onchain_transactions
         (id, user_id, chain_id, tx_hash, direction, token_contract, from_address,
          to_address, amount_base_units, decimals, status, submitted_at, confirmed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
               CASE WHEN $11 = 'PENDING' THEN NOW() ELSE NULL END,
               CASE WHEN $11 = 'CONFIRMED' THEN NOW() ELSE NULL END)
       ON CONFLICT (chain_id, tx_hash) DO NOTHING
       RETURNING id, chain_id::text, tx_hash, direction, token_contract, from_address,
                 to_address, amount_base_units::text, decimals, status, block_number::text,
                 confirmations, submitted_at, confirmed_at, created_at, updated_at`,
      [randomUUID(), userId, normalized.chainId, normalized.txHash, normalized.direction,
        normalized.tokenContract, normalized.fromAddress, normalized.toAddress,
        normalized.amountBaseUnits, normalized.decimals, normalized.status],
    );

    let transaction = inserted.rows[0];
    let created = Boolean(transaction);
    let statusChanged = created;
    if (!transaction) {
      const existingResult = await client.query<OnchainTransactionRow & { user_id: string }>(
        `SELECT id, user_id, chain_id::text, tx_hash, direction, token_contract, from_address,
                to_address, amount_base_units::text, decimals, status, block_number::text,
                confirmations, submitted_at, confirmed_at, created_at, updated_at
         FROM onchain_transactions
         WHERE chain_id = $1 AND tx_hash = $2
         FOR UPDATE`,
        [normalized.chainId, normalized.txHash],
      );
      const existing = existingResult.rows[0];
      if (!existing || existing.user_id !== userId) {
        throw new HttpError(409, "TRANSACTION_ALREADY_REGISTERED", "La transacción ya está registrada");
      }
      const metadataMatches = existing.direction === normalized.direction &&
        existing.token_contract.toLowerCase() === normalized.tokenContract.toLowerCase() &&
        existing.from_address.toLowerCase() === normalized.fromAddress.toLowerCase() &&
        existing.to_address.toLowerCase() === normalized.toAddress.toLowerCase() &&
        existing.amount_base_units === normalized.amountBaseUnits &&
        existing.decimals === normalized.decimals;
      if (!metadataMatches) {
        throw new HttpError(409, "TRANSACTION_METADATA_MISMATCH", "El hash ya está registrado con otros datos");
      }
      const nextStatus = existing.status === "PENDING" ? normalized.status : existing.status;
      statusChanged = existing.status !== nextStatus;
      const updated = await client.query<OnchainTransactionRow>(
        `UPDATE onchain_transactions
         SET status = $2,
             confirmed_at = CASE WHEN status = 'PENDING' AND $2 = 'CONFIRMED' THEN NOW() ELSE confirmed_at END,
             updated_at = CASE WHEN status <> $2 THEN NOW() ELSE updated_at END
         WHERE id = $1
         RETURNING id, chain_id::text, tx_hash, direction, token_contract, from_address,
                   to_address, amount_base_units::text, decimals, status, block_number::text,
                   confirmations, submitted_at, confirmed_at, created_at, updated_at`,
        [existing.id, nextStatus],
      );
      transaction = updated.rows[0];
      created = false;
      if (!transaction) throw new Error("On-chain transaction update did not return its row");
    }

    if (statusChanged) {
      await client.query(
        `INSERT INTO outbox_events (id, event_type, aggregate_id, payload)
         VALUES ($1, 'ONCHAIN_TRANSACTION_STATUS_CHANGED', $2, $3)`,
        [randomUUID(), transaction.id, {
          userId,
          transactionId: transaction.id,
          chainId: normalized.chainId,
          txHash: normalized.txHash,
          status: transaction.status,
        }],
      );
    }
    await client.query("COMMIT");
    return { transaction: toResponse(transaction), created };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
