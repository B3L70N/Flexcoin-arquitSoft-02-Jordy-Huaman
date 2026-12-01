import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import helmet from "helmet";
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { assistantRouter } from "./modules/ai/chat.routes.js";
import { balancesRouter } from "./modules/balances/balances.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { onchainTransactionsRouter } from "./modules/onchain-transactions/onchain-transactions.routes.js";
import { savedAddressesRouter } from "./modules/saved-addresses/saved-addresses.routes.js";
import { transfersRouter } from "./modules/transfers/transfers.routes.js";
import { walletsRouter } from "./modules/wallets/wallets.routes.js";
import { HttpError } from "./shared/http-error.js";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", config.trustProxyHops);
app.use(helmet());
app.use(cors({ origin: config.appOrigin, credentials: true }));
app.use(express.json({ limit: "16kb", strict: true }));
app.use(cookieParser());

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.get("/ready", async (_request, response) => {
  await pool.query("SELECT 1");
  response.status(200).json({ status: "ready" });
});

app.get("/api/docs/openapi.yaml", async (_request, response, next) => {
  try {
    response.type("application/yaml").send(await readFile(fileURLToPath(new URL("../openapi.yaml", import.meta.url)), "utf8"));
  } catch (error) {
    next(error);
  }
});

app.get("/api/docs", (_request, response) => {
  response.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com; font-src 'self' data: https://unpkg.com; img-src 'self' data:; connect-src 'self'");
  response.type("html").send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QuillaCoin API</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/api/docs/openapi.yaml',dom_id:'#swagger-ui'});</script></body></html>`);
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/saldos", balancesRouter);
app.use("/api/v1/transferencias", transfersRouter);
app.use("/api/v1/wallets", walletsRouter);
app.use("/api/v1/saved-addresses", savedAddressesRouter);
app.use("/api/v1/onchain-transactions", onchainTransactionsRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1/asistente", assistantRouter);

app.use((_request, _response, next) => {
  next(new HttpError(404, "NOT_FOUND", "Ruta no encontrada"));
});

const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({
      error: { code: "INVALID_JSON", message: "El cuerpo JSON no es válido" },
    });
    return;
  }

  console.error("Unhandled API error", error);
  response.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" },
  });
};

app.use(errorHandler);
