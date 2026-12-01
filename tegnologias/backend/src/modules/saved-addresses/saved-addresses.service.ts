import { randomUUID } from "node:crypto";
import { getAddress, isAddress, type Address } from "viem";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { HttpError } from "../../shared/http-error.js";
import { requirePolygonChainId } from "../wallets/polygon.js";

interface SavedAddressRow {
  id: string;
  chain_id: string;
  address: string;
  label: string;
  created_at: Date;
  updated_at: Date;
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

function toResponse(row: SavedAddressRow) {
  return {
    id: row.id,
    chainId: Number(row.chain_id),
    address: row.address,
    label: row.label,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listSavedAddresses(userId: string, requestedChainId?: number) {
  const chainId = requirePolygonChainId(requestedChainId ?? config.polygonChainId);
  const result = await pool.query<SavedAddressRow>(
    `SELECT id, chain_id::text, address, label, created_at, updated_at
     FROM saved_addresses
     WHERE user_id = $1 AND chain_id = $2
     ORDER BY label ASC, created_at DESC`,
    [userId, chainId],
  );

  return result.rows.map(toResponse);
}

export async function createSavedAddress(
  userId: string,
  input: { label: string; address: string; chainId: number },
) {
  const chainId = requirePolygonChainId(input.chainId);
  const address = normalizeAddress(input.address);
  const result = await pool.query<SavedAddressRow>(
    `INSERT INTO saved_addresses (id, user_id, chain_id, address, label)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, chain_id, address) DO NOTHING
     RETURNING id, chain_id::text, address, label, created_at, updated_at`,
    [randomUUID(), userId, chainId, address, input.label],
  );
  const savedAddress = result.rows[0];

  if (!savedAddress) {
    throw new HttpError(409, "ADDRESS_ALREADY_SAVED", "Esta dirección ya está guardada en la libreta");
  }

  return toResponse(savedAddress);
}

export async function deleteSavedAddress(userId: string, id: string): Promise<void> {
  const result = await pool.query(
    "DELETE FROM saved_addresses WHERE id = $1 AND user_id = $2",
    [id, userId],
  );

  if (result.rowCount !== 1) {
    throw new HttpError(404, "SAVED_ADDRESS_NOT_FOUND", "La dirección guardada no existe");
  }
}
