import { Pool, type PoolClient } from "pg";
import {
  staff,
  accounts,
  type User,
  type Doctor,
  type Visit,
  type Snapshot,
} from "./model";
import { hash } from "bcryptjs";
import { clock, slots } from "./schedule";
const globalDB = globalThis as typeof globalThis & { shifa?: Pool };
export function pool() {
  if (!process.env.DATABASE_URL) throw Error("Missing DATABASE_URL");
  return (globalDB.shifa ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 6,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 15000,
  }));
}
export type DB = PoolClient;
export async function transaction<T>(
  run: (db: DB) => Promise<T>,
  reset = false,
) {
  const db = await pool().connect();
  try {
    await db.query("BEGIN");
    await db.query(
      reset
        ? "SELECT pg_advisory_xact_lock(262615)"
        : "SELECT pg_advisory_xact_lock_shared(262615)",
    );
    const value = await run(db);
    await db.query("COMMIT");
    return value;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
export async function reset(db: DB) {
  await db.query(
    "DELETE FROM change_logs; DELETE FROM pending_actions; DELETE FROM messages; DELETE FROM appointments; UPDATE users SET context='{}'",
  );
  await db.query(`INSERT INTO appointments(patient_id,doctor_id,start_at,reason) VALUES
 ('bilal','nadia','2026-12-17 11:00',null), ('usama','kashif','2026-12-16 16:00',null),
 ('rabia','amna','2026-12-17 11:00','Appointment for her child')`);
}
export async function initialize(db: DB) {
  const password = await hash("Demo123!", 10);
  for (const [id, name] of Object.entries(accounts))
    await db.query(
      "INSERT INTO users(id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING",
      [
        id,
        name,
        id + "@shifacare.example",
        password,
        id === "reception" ? "RECEPTION" : "PATIENT",
      ],
    );
  for (const d of staff)
    await db.query(
      "INSERT INTO doctors VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING",
      [d.id, d.name, d.specialty, d.days, d.opens, d.closes],
    );
  if (
    (
      await db.query(
        "INSERT INTO initialization VALUES ('demo') ON CONFLICT DO NOTHING",
      )
    ).rowCount
  )
    await reset(db);
}
export const stamp = (col: string) => `to_char(${col},'YYYY-MM-DD"T"HH24:MI')`;
export async function doctors(db: DB) {
  return (await db.query<Doctor>("SELECT * FROM doctors ORDER BY opens")).rows;
}
export async function visits(db: DB, user?: string, lock = false) {
  return (
    await db.query<Visit>(
      `SELECT a.id,u.name as patient,doctor_id as doctor,${stamp("start_at")} as start,status,reason,version,updated_at as updated FROM appointments a JOIN users u ON u.id=a.patient_id ${user ? "WHERE patient_id=$1 AND status='BOOKED'" : ""} ORDER BY start_at ${lock ? "FOR UPDATE OF a" : ""}`,
      user ? [user] : [],
    )
  ).rows;
}
export async function snapshot(user: User): Promise<Snapshot> {
  return transaction(async (db) => {
    const admin = user.role === "RECEPTION";
    if (!admin)
      await db.query("SELECT id FROM users WHERE id=$1 FOR SHARE", [user.id]);
    const list = await visits(db, admin ? undefined : user.id),
      docs = await doctors(db);
    const messages = admin
      ? []
      : (
          await db.query(
            "SELECT id,role,body FROM messages WHERE user_id=$1 ORDER BY id",
            [user.id],
          )
        ).rows.map((r) => ({ ...r.body, role: r.role, id: r.id }));
    const changes = admin
      ? (
          await db.query(
            `SELECT l.id,u.name AS patient,doctor_id AS doctor,action,${stamp("old_start")} as "before",${stamp("new_start")} as "after",l.created_at AS created FROM change_logs l JOIN users u ON u.id=l.patient_id ORDER BY l.id DESC`,
          )
        ).rows
      : [];
    const pending = admin
      ? null
      : ((
          await db.query(
            "SELECT id FROM pending_actions WHERE user_id=$1 AND status='pending' AND expires_at>now()",
            [user.id],
          )
        ).rows[0]?.id ?? null);
    const available = admin
      ? docs.flatMap((d) =>
          slots(d, clock().slice(0, 10)).filter(
            (s) =>
              !list.some(
                (v) =>
                  v.doctor === d.id && v.start === s && v.status === "BOOKED",
              ),
          ),
        ).length
      : 0;
    return {
      user,
      clock: clock(),
      zone: process.env.CLINIC_TIMEZONE || "Asia/Karachi",
      visits: list,
      doctors: docs,
      messages,
      pending,
      changes,
      available,
      refreshed: new Date().toISOString(),
      ai: !!(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY),
    };
  });
}
