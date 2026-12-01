import { app } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { startOutboxWorker } from "./modules/outbox/outbox.worker.js";

const stopOutboxWorker = config.enableInlineOutboxWorker
  ? startOutboxWorker(config.outboxPollIntervalMs)
  : async () => undefined;

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`QuillaCoin API listening on port ${config.port}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received; shutting down`);
  await stopOutboxWorker();
  server.close(async (error) => {
    if (error) {
      console.error("HTTP server shutdown failed", error);
      process.exitCode = 1;
    }

    await pool.end();
    process.exit();
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
