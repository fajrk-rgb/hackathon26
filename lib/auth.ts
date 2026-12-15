import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import type { User } from "./model";
import { pool } from "./db";
const key = () => {
  if ((process.env.SESSION_SECRET?.length ?? 0) < 32)
    throw Error("Set SESSION_SECRET");
  return new TextEncoder().encode(process.env.SESSION_SECRET);
};
export async function sign(id: string) {
  const token = await new SignJWT({})
    .setSubject(id)
    .setIssuedAt()
    .setExpirationTime("8h")
    .setProtectedHeader({ alg: "HS256" })
    .sign(key());
  (await cookies()).set("saathi", token, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 28800,
  });
}
export async function session(): Promise<User | null> {
  const token = (await cookies()).get("saathi")?.value;
  if (!token) return null;
  const data = await jwtVerify(token, key(), { algorithms: ["HS256"] }).catch(
    () => null,
  );
  if (!data?.payload.sub) return null;
  return (
    (
      await pool().query<User>("SELECT id,name,role FROM users WHERE id=$1", [
        data.payload.sub,
      ])
    ).rows[0] ?? null
  );
}
