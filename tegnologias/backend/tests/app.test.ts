import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { Express } from "express";
import type { Server } from "node:http";

describe("API HTTP behavior", () => {
  let app: Express;
  let server: Server;
  let closePool: () => Promise<void>;

  beforeAll(async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/quillacoin_test");
    vi.stubEnv("JWT_ACCESS_SECRET", "test-secret-that-is-long-enough-for-hs256");
    vi.stubEnv("APP_ORIGIN", "http://localhost:5173");
    vi.stubEnv("COOKIE_SECURE", "false");
    vi.stubEnv("DATABASE_SSL", "false");

    ({ app } = await import("../src/app.js"));
    const { pool } = await import("../src/db/pool.js");
    closePool = () => pool.end();
    server = app.listen(0);
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await closePool();
    vi.unstubAllEnvs();
  });

  it("reports liveness without requiring PostgreSQL", async () => {
    await request(server).get("/health").expect(200, { status: "ok" });
  });

  it("serves Swagger UI and the OpenAPI contract", async () => {
    await request(server).get("/api/docs").expect(200).expect("Content-Type", /html/);
    await request(server)
      .get("/api/docs/openapi.yaml")
      .expect(200)
      .expect("Content-Type", /yaml/)
      .expect(({ text }) => expect(text).toContain("openapi: 3.0.3"));
  });

  it("uses cross-site secure cookies for HTTPS and lax cookies for localhost", async () => {
    const { getRefreshCookieOptions } = await import("../src/modules/auth/auth.service.js");
    expect(getRefreshCookieOptions(true)).toMatchObject({ secure: true, sameSite: "none" });
    expect(getRefreshCookieOptions(false)).toMatchObject({ secure: false, sameSite: "lax" });
  });

  it("rejects protected API requests without a bearer token", async () => {
    await request(server)
      .get("/api/v1/saldos")
      .expect(401)
      .expect(({ body }) => {
        expect(body.error.code).toBe("UNAUTHENTICATED");
      });
  });

  it("requires a bearer token for notifications and assistant requests", async () => {
    await request(server).get("/api/v1/notifications").expect(401);
    await request(server)
      .post("/api/v1/asistente/mensajes")
      .send({ mensaje: "¿Cómo funciona QuillaCoin?" })
      .expect(401);
  });

  it("rejects cookie-authenticated requests from an untrusted origin", async () => {
    await request(server)
      .post("/api/v1/auth/refresh")
      .set("Origin", "https://attacker.invalid")
      .expect(403);
  });
});
