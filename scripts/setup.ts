import { readFileSync, existsSync } from "node:fs";
import { pool, transaction, initialize } from "../lib/db";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
transaction(async (db) => {
  await db.query(readFileSync("database/schema.sql", "utf8"));
  await initialize(db);
}, true)
  .then(() => console.log("Clinic schema and initial data ready."))
  .catch((e) => {
    console.error("Setup failed", e.code || e.name);
    process.exitCode = 1;
  })
  .finally(() => pool().end());
