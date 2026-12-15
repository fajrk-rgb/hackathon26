import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
async function start() {
  const url = new URL(process.env.DATABASE_URL!);
  if (
    url.hostname !== "127.0.0.1" ||
    url.port !== "55432" ||
    url.pathname !== "/postgres" ||
    !url.password
  )
    throw Error("Local mode requires 127.0.0.1:55432/postgres");
  mkdirSync(".local", { recursive: true });
  const instance = new EmbeddedPostgres({
    databaseDir: resolve(".local/pg"),
    user: url.username,
    password: url.password,
    port: 55432,
    persistent: true,
    authMethod: "scram-sha-256",
    initdbFlags: ["--locale=C", "--encoding=UTF8"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog: () => {},
    onError: () => {},
  });
  if (!existsSync(".local/pg/PG_VERSION")) await instance.initialise();
  await instance.start();
  console.log("Local PostgreSQL ready on 127.0.0.1:55432");
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.on(signal, async () => {
      await instance.stop();
      process.exit();
    });
}
start().catch((e) => {
  console.error("Local database failed", e.code || e.name);
  process.exitCode = 1;
});
