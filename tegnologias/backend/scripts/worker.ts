import { config } from "../src/config.js";
import { pool } from "../src/db/pool.js";
import { runOutboxBatch } from "../src/modules/outbox/outbox.worker.js";

let stopping = false;
async function shutdown(signal: string) {
  console.log(`${signal} received; stopping outbox worker`);
  stopping = true;
  await pool.end();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

while (!stopping) {
  try {
    const processed = await runOutboxBatch();
    if (processed === 0) await new Promise((resolve) => setTimeout(resolve, config.outboxPollIntervalMs));
  } catch (error) {
    console.error("Outbox poll failed", error instanceof Error ? error.message : "UNKNOWN");
    await new Promise((resolve) => setTimeout(resolve, config.outboxPollIntervalMs));
  }
}
