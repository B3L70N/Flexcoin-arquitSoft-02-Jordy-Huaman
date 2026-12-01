import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const enabled = process.env.RUN_DATABASE_TESTS === "true";
const suite = describe.skipIf(!enabled)("PostgreSQL integration", () => {
  let pool: typeof import("../src/db/pool.js").pool;
  let createTransfer: typeof import("../src/modules/transfers/transfers.service.js").createTransfer;
  let app: typeof import("../src/app.js").app;
  let config: typeof import("../src/config.js").config;
  const [firstUserId, secondUserId] = [randomUUID(), randomUUID()] as const;
  const [sourceAccountId, destinationAccountId] = [randomUUID(), randomUUID()] as const;
  const userIds = [firstUserId, secondUserId];
  const accountIds = [sourceAccountId, destinationAccountId];
  const firstWallet = privateKeyToAccount(
    "0x0000000000000000000000000000000000000000000000000000000000000001",
  );
  const secondWallet = privateKeyToAccount(
    "0x0000000000000000000000000000000000000000000000000000000000000002",
  );
  const thirdWallet = privateKeyToAccount(
    "0x0000000000000000000000000000000000000000000000000000000000000003",
  );
  const concurrentWallet = privateKeyToAccount(
    "0x0000000000000000000000000000000000000000000000000000000000000004",
  );
  const mainnetWallet = privateKeyToAccount(
    "0x0000000000000000000000000000000000000000000000000000000000000005",
  );
  const recipientWallet = privateKeyToAccount(
    "0x0000000000000000000000000000000000000000000000000000000000000006",
  );
  let polygonMainnetUsdcAddress: string;

  beforeAll(async () => {
    ({ config } = await import("../src/config.js"));
    ({ app } = await import("../src/app.js"));
    ({ polygonMainnetUsdcAddress } = await import("../src/modules/wallets/polygon.js"));
    const databaseName = new URL(config.databaseUrl).pathname.replace(/^\//, "");

    if (!databaseName.endsWith("_test")) {
      throw new Error("Database integration tests require a database name ending in _test");
    }

    ({ pool } = await import("../src/db/pool.js"));
    ({ createTransfer } = await import("../src/modules/transfers/transfers.service.js"));
    const migration = await pool.query(
      `SELECT 1 FROM schema_migrations
       WHERE name IN (
         '001_initial_schema.sql',
         '002_external_wallets.sql',
         '003_user_display_name.sql',
         '004_notifications_and_ai.sql',
         '005_recipient_onchain_history.sql'
       )`,
    );

    if (migration.rowCount !== 5) {
      throw new Error("Run npm run migrate before the database integration tests");
    }

    await pool.query(
      `INSERT INTO users (id, display_name, email, password_hash) VALUES
         ($1, 'Integration user one', $3, 'integration-test-hash'),
         ($2, 'Integration user two', $4, 'integration-test-hash')`,
      [firstUserId, secondUserId, `${firstUserId}@test.invalid`, `${secondUserId}@test.invalid`],
    );
    await pool.query(
      `INSERT INTO accounts (id, user_id, asset_code, balance_units) VALUES
         ($1, $3, 'TST', 100),
         ($2, $4, 'TST', 0)`,
      [sourceAccountId, destinationAccountId, firstUserId, secondUserId],
    );
  });

  afterAll(async () => {
    if (!pool) {
      return;
    }
    await pool.query("DROP SCHEMA public CASCADE");
    await pool.query("CREATE SCHEMA public");
    await pool.query("GRANT ALL ON SCHEMA public TO public");
    await pool.end();
  });

  it("registers an account with its name and can log in immediately", async () => {
    const email = `${randomUUID()}@test.invalid`;
    const password = "Secure-Password-2026!";

    await request(app)
      .post("/api/v1/auth/register")
      .send({ name: "   ", email, password })
      .expect(400);

    await request(app)
      .post("/api/v1/auth/register")
      .send({ name: "Quilla Tester", email, password: "short" })
      .expect(400);

    await request(app)
      .post("/api/v1/auth/register")
      .send({ name: "  Quilla Tester  ", email, password })
      .expect(202);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password })
      .expect(200);
    expect(login.body.user.name).toBe("Quilla Tester");

    await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.user.name).toBe("Quilla Tester");
        expect(body.user.email).toBe(email);
      });

    await request(app)
      .post("/api/v1/asistente/mensajes")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .send({ mensaje: `QuillaCoin, mi correo es ${email}, ¿cómo reviso mi saldo?` })
      .expect(200)
      .expect(({ body }) => {
        expect(body.requestId).toMatch(/^[0-9a-f-]{36}$/i);
        expect(body.respuesta).toContain("No compartas");
      });
  });

  it("replays the original success without creating duplicate ledger entries", async () => {
    const key = `integration-${randomUUID()}`;
    const input = {
      destinationId: secondUserId,
      asset: "TST",
      amountUnits: "25",
    };

    const first = await createTransfer(firstUserId, key, input);
    const replay = await createTransfer(firstUserId, key, input);
    const counts = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM ledger_entries
       WHERE transfer_id = $1::uuid`,
      [first.body.transferenciaId],
    );

    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.replayed).toBe(true);
    expect(counts.rows[0]?.count).toBe("2");

    const conflictingReuse = await createTransfer(firstUserId, key, {
      ...input,
      amountUnits: "24",
    });

    expect(conflictingReuse.status).toBe(409);
    expect(conflictingReuse.body.error).toEqual({
      code: "IDEMPOTENCY_KEY_REUSED",
      message: "La clave ya se usó con otra solicitud",
    });
  });

  it("persists insufficient-funds rejection for identical retries", async () => {
    const key = `integration-${randomUUID()}`;
    const input = {
      destinationId: secondUserId,
      asset: "TST",
      amountUnits: "100000",
    };

    const first = await createTransfer(firstUserId, key, input);
    const replay = await createTransfer(firstUserId, key, input);

    expect(first.status).toBe(409);
    expect(replay.status).toBe(409);
    expect(replay.replayed).toBe(true);
    expect(replay.body).toEqual(first.body);
  });

  it("allows only one of two concurrent debits that exceed the available total", async () => {
    const results = await Promise.all([
      createTransfer(firstUserId, `integration-${randomUUID()}`, {
        destinationId: secondUserId,
        asset: "TST",
        amountUnits: "60",
      }),
      createTransfer(firstUserId, `integration-${randomUUID()}`, {
        destinationId: secondUserId,
        asset: "TST",
        amountUnits: "60",
      }),
    ]);
    const source = await pool.query<{ balance: string }>(
      "SELECT balance_units::text AS balance FROM accounts WHERE id = $1",
      [sourceAccountId],
    );

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(source.rows[0]?.balance).toBe("15");
  });

  it("requires authentication and rejects chains outside Polygon", async () => {
    await request(app).get("/api/v1/wallets").expect(401);
    await request(app).get("/api/v1/saved-addresses").expect(401);
    await request(app).get("/api/v1/onchain-transactions").expect(401);

    await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${accessToken(firstUserId)}`)
      .send({ address: firstWallet.address, chainId: 1 })
      .expect(400)
      .expect(({ body }) => {
        expect(body.error.code).toBe("UNSUPPORTED_CHAIN");
      });
  });

  it("links a wallet after its owner signs the one-time challenge", async () => {
    const token = accessToken(firstUserId);
    const challenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${token}`)
      .send({ address: firstWallet.address, chainId: config.polygonChainId })
      .expect(201);
    const signature = await firstWallet.signMessage({ message: challenge.body.message });

    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ challengeId: challenge.body.challengeId, signature })
      .expect(201)
      .expect(({ body }) => {
        expect(body.wallet.address).toBe(firstWallet.address);
        expect(body.wallet.chainId).toBe(config.polygonChainId);
      });

    await request(app)
      .get("/api/v1/wallets")
      .set("Authorization", `Bearer ${token}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.wallets).toHaveLength(1);
        expect(body.wallets[0].address).toBe(firstWallet.address);
      });

    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ challengeId: challenge.body.challengeId, signature })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe("WALLET_CHALLENGE_USED");
      });
  });

  it("does not consume a challenge when the signature belongs to another wallet", async () => {
    const token = accessToken(firstUserId);
    const challenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${token}`)
      .send({ address: secondWallet.address, chainId: config.polygonChainId })
      .expect(201);
    const wrongSignature = await thirdWallet.signMessage({ message: challenge.body.message });

    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ challengeId: challenge.body.challengeId, signature: wrongSignature })
      .expect(401);

    const signature = await secondWallet.signMessage({ message: challenge.body.message });
    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ challengeId: challenge.body.challengeId, signature })
      .expect(201);
  });

  it("consumes a valid challenge only once when verification requests race", async () => {
    const token = accessToken(firstUserId);
    const challenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${token}`)
      .send({ address: concurrentWallet.address, chainId: config.polygonChainId })
      .expect(201);
    const signature = await concurrentWallet.signMessage({ message: challenge.body.message });
    const results = await Promise.all([
      request(app)
        .post("/api/v1/wallets/verify")
        .set("Authorization", `Bearer ${token}`)
        .send({ challengeId: challenge.body.challengeId, signature }),
      request(app)
        .post("/api/v1/wallets/verify")
        .set("Authorization", `Bearer ${token}`)
        .send({ challengeId: challenge.body.challengeId, signature }),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  });

  it("rejects expired challenges and prevents linking one address to a second account", async () => {
    const firstToken = accessToken(firstUserId);
    const expiredChallenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${firstToken}`)
      .send({ address: thirdWallet.address, chainId: config.polygonChainId })
      .expect(201);
    await pool.query(
      "UPDATE wallet_nonces SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1",
      [expiredChallenge.body.challengeId],
    );
    const expiredSignature = await thirdWallet.signMessage({ message: expiredChallenge.body.message });

    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${firstToken}`)
      .send({ challengeId: expiredChallenge.body.challengeId, signature: expiredSignature })
      .expect(410)
      .expect(({ body }) => {
        expect(body.error.code).toBe("WALLET_CHALLENGE_EXPIRED");
      });

    const secondToken = accessToken(secondUserId);
    const duplicateChallenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${secondToken}`)
      .send({ address: firstWallet.address, chainId: config.polygonChainId })
      .expect(201);
    const duplicateSignature = await firstWallet.signMessage({
      message: duplicateChallenge.body.message,
    });

    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${secondToken}`)
      .send({ challengeId: duplicateChallenge.body.challengeId, signature: duplicateSignature })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe("WALLET_ALREADY_LINKED");
      });
  });

  it("links wallets on Polygon mainnet as well as Amoy", async () => {
    const token = accessToken(firstUserId);
    const challenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${token}`)
      .send({ address: mainnetWallet.address, chainId: 137 })
      .expect(201);
    const signature = await mainnetWallet.signMessage({ message: challenge.body.message });

    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ challengeId: challenge.body.challengeId, signature })
      .expect(201)
      .expect(({ body }) => {
        expect(body.wallet.chainId).toBe(137);
        expect(body.wallet.address).toBe(mainnetWallet.address);
      });
  });

  it("validates saved addresses, normalizes duplicates, and restricts deletion to their owner", async () => {
    const token = accessToken(firstUserId);
    const contactAddress = thirdWallet.address;
    const saved = await request(app)
      .post("/api/v1/saved-addresses")
      .set("Authorization", `Bearer ${token}`)
      .send({ label: "Mi contacto", address: contactAddress.toLowerCase(), chainId: 137 })
      .expect(201);

    expect(saved.body.address.address).toBe(contactAddress);
    await request(app)
      .post("/api/v1/saved-addresses")
      .set("Authorization", `Bearer ${token}`)
      .send({ label: "Duplicada", address: contactAddress, chainId: 137 })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe("ADDRESS_ALREADY_SAVED");
      });

    await request(app)
      .post("/api/v1/saved-addresses")
      .set("Authorization", `Bearer ${token}`)
      .send({ label: "Inválida", address: "0x1234", chainId: 137 })
      .expect(400)
      .expect(({ body }) => {
        expect(body.error.code).toBe("INVALID_WALLET_ADDRESS");
      });

    await request(app)
      .post("/api/v1/saved-addresses")
      .set("Authorization", `Bearer ${token}`)
      .send({ label: "Red inválida", address: contactAddress, chainId: 1 })
      .expect(400)
      .expect(({ body }) => {
        expect(body.error.code).toBe("UNSUPPORTED_CHAIN");
      });

    await request(app)
      .get("/api/v1/saved-addresses?chainId=137")
      .set("Authorization", `Bearer ${token}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.addresses).toHaveLength(1);
        expect(body.addresses[0].id).toBe(saved.body.address.id);
      });

    await request(app)
      .delete(`/api/v1/saved-addresses/${saved.body.address.id}`)
      .set("Authorization", `Bearer ${accessToken(secondUserId)}`)
      .expect(404);
    await request(app)
      .delete(`/api/v1/saved-addresses/${saved.body.address.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(204);
  });

  it("registers USDC transaction hashes idempotently and keeps terminal states", async () => {
    const token = accessToken(firstUserId);
    const recipientToken = accessToken(secondUserId);
    const recipientChallenge = await request(app)
      .post("/api/v1/wallets/nonce")
      .set("Authorization", `Bearer ${recipientToken}`)
      .send({ address: recipientWallet.address, chainId: 137 })
      .expect(201);
    const recipientSignature = await recipientWallet.signMessage({ message: recipientChallenge.body.message });
    await request(app)
      .post("/api/v1/wallets/verify")
      .set("Authorization", `Bearer ${recipientToken}`)
      .send({ challengeId: recipientChallenge.body.challengeId, signature: recipientSignature })
      .expect(201);

    const transaction = {
      chainId: 137,
      txHash: `0x${"a".repeat(64)}`,
      direction: "send",
      tokenContract: polygonMainnetUsdcAddress,
      fromAddress: mainnetWallet.address,
      toAddress: recipientWallet.address,
      amountBaseUnits: "5000000",
      decimals: 6,
      status: "pending",
    };

    await request(app)
      .post("/api/v1/onchain-transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...transaction, fromAddress: "0x1234" })
      .expect(400)
      .expect(({ body }) => {
        expect(body.error.code).toBe("INVALID_WALLET_ADDRESS");
      });

    await request(app)
      .post("/api/v1/onchain-transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...transaction, tokenContract: secondWallet.address })
      .expect(400)
      .expect(({ body }) => {
        expect(body.error.code).toBe("INVALID_USDC_CONTRACT");
      });

    await request(app)
      .post("/api/v1/onchain-transactions")
      .set("Authorization", `Bearer ${accessToken(secondUserId)}`)
      .send(transaction)
      .expect(403)
      .expect(({ body }) => {
        expect(body.error.code).toBe("WALLET_NOT_LINKED");
      });

    const created = await request(app)
      .post("/api/v1/onchain-transactions")
      .set("Authorization", `Bearer ${token}`)
      .send(transaction)
      .expect(201);
    expect(created.body.transaction.status).toBe("pending");

    const confirmed = await request(app)
      .post("/api/v1/onchain-transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...transaction, status: "confirmed" })
      .expect(200);
    expect(confirmed.body.transaction.status).toBe("confirmed");

    const transactionEvents = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM outbox_events WHERE aggregate_id = $1`,
      [created.body.transaction.id],
    );
    expect(transactionEvents.rows[0]?.count).toBe("2");

    const cannotRegress = await request(app)
      .post("/api/v1/onchain-transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...transaction, status: "failed" })
      .expect(200);
    expect(cannotRegress.body.transaction.status).toBe("confirmed");
    const replayedEvents = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM outbox_events WHERE aggregate_id = $1`,
      [created.body.transaction.id],
    );
    expect(replayedEvents.rows[0]?.count).toBe("2");

    await request(app)
      .get("/api/v1/onchain-transactions?chainId=137")
      .set("Authorization", `Bearer ${token}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.transactions).toHaveLength(1);
        expect(body.transactions[0].status).toBe("confirmed");
        expect(body.transactions[0].amountBaseUnits).toBe("5000000");
      });

    await request(app)
      .get("/api/v1/onchain-transactions?chainId=137")
      .set("Authorization", `Bearer ${recipientToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.transactions).toHaveLength(1);
        expect(body.transactions[0].direction).toBe("receive");
        expect(body.transactions[0].amountBaseUnits).toBe("5000000");
      });

    const recipientTransaction = await pool.query<{ id: string }>(
      "SELECT id FROM onchain_transactions WHERE user_id = $1 AND chain_id = 137 AND tx_hash = $2",
      [secondUserId, transaction.txHash],
    );
    expect(recipientTransaction.rows[0]?.id).toBeTruthy();

    const { runOutboxBatch } = await import("../src/modules/outbox/outbox.worker.js");
    while (await runOutboxBatch() > 0) {
      // Drain events created by the suite using the default fake adapter.
    }
    const assessmentCount = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM ai_risk_assessments",
    );
    expect(Number(assessmentCount.rows[0]?.count)).toBeGreaterThan(0);
    expect(await runOutboxBatch()).toBe(0);
    const userNotifications = await request(app)
      .get("/api/v1/notifications?limit=30")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(userNotifications.body.notifications.length).toBeGreaterThanOrEqual(2);
    const statusNotifications = userNotifications.body.notifications.filter(
      (item: { data?: { transactionId?: string } }) => item.data?.transactionId === created.body.transaction.id,
    );
    expect(statusNotifications).toHaveLength(2);
    const incomingNotifications = await request(app)
      .get("/api/v1/notifications?limit=30")
      .set("Authorization", `Bearer ${recipientToken}`)
      .expect(200);
    const incoming = incomingNotifications.body.notifications.filter(
      (item: { data?: { transactionId?: string; direction?: string }; details?: { txHash?: string } }) =>
        item.data?.transactionId === recipientTransaction.rows[0]?.id && item.details?.txHash === transaction.txHash,
    );
    expect(incoming).toHaveLength(2);
    expect(incoming[0].body).toContain("5 USDC");
    expect(incoming[0].details).toMatchObject({
      direction: "receive",
      amountBaseUnits: "5000000",
      chainId: 137,
      txHash: transaction.txHash,
    });
    const unread = statusNotifications.find((item: { readAt: string | null }) => item.readAt === null);
    await request(app)
      .patch(`/api/v1/notifications/${unread.id}/read`)
      .set("Authorization", `Bearer ${token}`)
      .expect(204);
    await request(app)
      .patch(`/api/v1/notifications/${unread.id}/read`)
      .set("Authorization", `Bearer ${accessToken(secondUserId)}`)
      .expect(404);
  });

  function accessToken(userId: string): string {
    return jwt.sign({}, config.jwtAccessSecret, {
      algorithm: "HS256",
      subject: userId,
      issuer: "quillacoin-api",
      audience: "quillacoin-client",
      expiresIn: "15m",
    });
  }
});

void suite;
