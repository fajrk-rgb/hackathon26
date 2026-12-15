import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { compare } from "bcryptjs";
import { z } from "zod";
import { pool, transaction, snapshot, reset } from "@/lib/db";
import { chat, Stale } from "@/lib/chat";
import { sign, session } from "@/lib/auth";
export const maxDuration = 30;
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const unavailable = () =>
  error("Clinic connection failed. Refresh and try again.", 503);
const requests = new Map<string, number[]>();
function limited(key: string) {
  const now = Date.now(),
    recent = (requests.get(key) ?? []).filter((n) => n > now - 60000);
  if (recent.length >= 45) return true;
  if (requests.size > 1000) requests.clear();
  requests.set(key, [...recent, now]);
  return false;
}
export async function GET(req: NextRequest) {
  try {
    const user = await session();
    if (!user) return error("Please sign in.", 401);
    if (req.nextUrl.pathname !== "/api/state")
      return error("Unknown request.", 404);
    return Response.json(await snapshot(user), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return unavailable();
  }
}
const schema = z.strictObject({
  message: z.string().trim().min(1).max(800),
  visit: z.uuid().optional(),
  option: z.number().int().min(1).max(50).optional(),
  proposal: z.uuid().optional(),
  revision: z.string().regex(/^\d*$/).optional(),
});
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      new URL(origin).host !== req.headers.get("host") ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return error("Invalid origin.", 403);
    const op = req.nextUrl.pathname.split("/").at(-1);
    const raw = await req.text();
    if (raw.length > 4096) return error("Request too large.");
    const body = JSON.parse(raw);
    if (op === "login") {
      const parsed = z
        .strictObject({
          email: z.string().trim().toLowerCase().max(120).email(),
          password: z.string().min(1).max(80),
        })
        .safeParse(body);
      if (!parsed.success) return error("Enter your email and password.");
      if (limited("login" + (req.headers.get("x-forwarded-for") || "local")))
        return error("Please wait a minute.", 429);
      const u = (
        await pool().query(
          "SELECT id,role,password_hash FROM users WHERE email=$1",
          [parsed.data.email],
        )
      ).rows[0];
      if (!u || !(await compare(parsed.data.password, u.password_hash)))
        return error("Incorrect email or password.", 401);
      await sign(u.id);
      return Response.json({
        path: u.role === "PATIENT" ? "/patient" : "/reception",
      });
    }
    if (op === "logout") {
      (await cookies()).delete("saathi");
      return Response.json({ ok: true });
    }
    const user = await session();
    if (!user) return error("Please sign in.", 401);
    if (op === "reset" && user.role === "RECEPTION" && body.confirm === true) {
      await transaction(reset, true);
      return Response.json({ ok: true });
    }
    if (op !== "chat" || user.role !== "PATIENT")
      return error("Access denied.", 403);
    const input = schema.safeParse(body);
    if (!input.success) return error("Please check your message.");
    if (limited("chat" + user.id)) return error("Please wait a minute.", 429);
    return new Response(
      new ReadableStream({
        async start(controller) {
          const emit = (data: object) => {
            try {
              controller.enqueue(
                new TextEncoder().encode(JSON.stringify(data) + "\n"),
              );
            } catch {}
          };
          try {
            await chat(user.id, input.data, (step) => emit({ step }));
            emit({ done: true });
          } catch (e) {
            emit({
              error:
                e instanceof Stale
                  ? "This conversation has changed or expired. Review the latest message."
                  : "Unable to complete your request. Check your appointments before retrying.",
            });
          } finally {
            try {
              controller.close();
            } catch {}
          }
        },
      }),
      {
        headers: {
          "Content-Type": "application/x-ndjson",
          "Cache-Control": "no-store, no-transform",
          "X-Accel-Buffering": "no",
        },
      },
    );
  } catch (e) {
    return e instanceof SyntaxError ? error("Invalid request.") : unavailable();
  }
}
