import { randomBytes, randomUUID } from "node:crypto";
import { getAddress, verifyMessage, type Address, type Hex } from "viem";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { HttpError } from "../../shared/http-error.js";
import { isPolygonChainId } from "./polygon.js";

const challengeLifetimeMs = 5 * 60 * 1000;

interface WalletRow {
  id: string;
  user_id: string;
  chain_id: string;
  address: string;
  created_at: Date;
}

interface WalletChallengeRow {
  id: string;
  user_id: string;
  chain_id: string;
  address: string;
  message: string;
  expires_at: Date;
  consumed_at: Date | null;
}

function checksumAddress(address: string): Address {
  try {
    return getAddress(address);
  } catch {
    throw new HttpError(400, "INVALID_WALLET_ADDRESS", "La dirección de wallet no es válida");
  }
}

function toWalletResponse(wallet: WalletRow) {
  return {
    id: wallet.id,
    chainId: Number(wallet.chain_id),
    address: checksumAddress(wallet.address),
    createdAt: wallet.created_at,
  };
}

export async function listWallets(userId: string) {
  const result = await pool.query<WalletRow>(
    `SELECT id, user_id, chain_id::text, address, created_at
     FROM user_wallets
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );

  return result.rows.map(toWalletResponse);
}

export async function createWalletChallenge(
  userId: string,
  addressInput: string,
  chainId: number,
) {
  if (!isPolygonChainId(chainId)) {
    throw new HttpError(400, "UNSUPPORTED_CHAIN", "La red solicitada no está habilitada");
  }

  const address = checksumAddress(addressInput);
  const challengeId = randomUUID();
  const nonce = randomBytes(16).toString("hex");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + challengeLifetimeMs);
  const domain = new URL(config.appOrigin).host;
  const message = [
    `${domain} requests a message signature from this Ethereum account:`,
    address,
    "",
    "Sign this message to link this wallet to your QuillaCoin account.",
    "This signature does not authorize or send a transaction.",
    "",
    `URI: ${config.appOrigin}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt.toISOString()}`,
    `Expiration Time: ${expiresAt.toISOString()}`,
  ].join("\n");
  await pool.query(
    `INSERT INTO wallet_nonces
       (id, user_id, chain_id, address, message, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [challengeId, userId, chainId, address, message, expiresAt],
  );

  return { challengeId, message, expiresAt };
}

export async function verifyAndLinkWallet(
  userId: string,
  challengeId: string,
  signature: string,
) {
  const client = await pool.connect();
  let transactionOpen = false;
  let wallet: WalletRow | undefined;
  let linkedToAnotherUser = false;

  try {
    await client.query("BEGIN");
    transactionOpen = true;

    const challengeResult = await client.query<WalletChallengeRow>(
      `SELECT id, user_id, chain_id::text, address, message, expires_at, consumed_at
       FROM wallet_nonces
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [challengeId, userId],
    );
    const challenge = challengeResult.rows[0];

    if (!challenge) {
      throw new HttpError(404, "WALLET_CHALLENGE_NOT_FOUND", "El desafío de vinculación no existe");
    }
    if (challenge.consumed_at) {
      throw new HttpError(409, "WALLET_CHALLENGE_USED", "El desafío de vinculación ya fue utilizado");
    }
    if (!isPolygonChainId(Number(challenge.chain_id))) {
      throw new HttpError(400, "WALLET_CHALLENGE_CHAIN_MISMATCH", "La red del desafío ya no está habilitada");
    }
    if (challenge.expires_at.getTime() <= Date.now()) {
      throw new HttpError(410, "WALLET_CHALLENGE_EXPIRED", "El desafío de vinculación expiró");
    }

    let signatureIsValid = false;
    try {
      signatureIsValid = await verifyMessage({
        address: challenge.address as Address,
        message: challenge.message,
        signature: signature as Hex,
      });
    } catch {
      signatureIsValid = false;
    }

    if (!signatureIsValid) {
      throw new HttpError(401, "INVALID_WALLET_SIGNATURE", "La firma no corresponde a la wallet");
    }

    const inserted = await client.query<WalletRow>(
      `INSERT INTO user_wallets (id, user_id, chain_id, address)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (chain_id, address) DO NOTHING
       RETURNING id, user_id, chain_id::text, address, created_at`,
      [randomUUID(), userId, Number(challenge.chain_id), challenge.address],
    );

    wallet = inserted.rows[0];

    if (!wallet) {
      const existing = await client.query<WalletRow>(
        `SELECT id, user_id, chain_id::text, address, created_at
         FROM user_wallets
         WHERE chain_id = $1 AND address = $2`,
        [Number(challenge.chain_id), challenge.address],
      );
      wallet = existing.rows[0];
      linkedToAnotherUser = wallet?.user_id !== userId;
    }

    await client.query(
      "UPDATE wallet_nonces SET consumed_at = NOW() WHERE id = $1",
      [challengeId],
    );
    await client.query("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }

  if (linkedToAnotherUser) {
    throw new HttpError(409, "WALLET_ALREADY_LINKED", "La wallet ya está vinculada a otra cuenta");
  }
  if (!wallet) {
    throw new Error("Wallet link completed without a wallet record");
  }

  return { wallet: toWalletResponse(wallet) };
}
