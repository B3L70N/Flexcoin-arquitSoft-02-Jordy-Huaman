import pg from "pg";
import { config } from "../config.js";

const { Pool } = pg;

// node-postgres lets sslmode in the URL replace the ssl object. Keep channel_binding
// and credentials from Neon, but let this explicit setting enforce certificate checks.
const connectionUrl = new URL(config.databaseUrl);
if (config.databaseSsl) {
  for (const parameter of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    connectionUrl.searchParams.delete(parameter);
  }
}

export const pool = new Pool({
  connectionString: connectionUrl.toString(),
  ssl: config.databaseSsl ? { rejectUnauthorized: true } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on("error", (error) => {
  console.error("Unexpected idle PostgreSQL client error", error);
});
