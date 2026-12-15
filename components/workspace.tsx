"use client";
import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  LogOut,
  MapPin,
  CalendarDays,
  Check,
  Building2,
} from "lucide-react";
import useSWR from "swr";
import {
  accounts,
  day,
  minute,
  time,
  type Snapshot,
  type User,
} from "@/lib/model";
import { Hills } from "./hills";
import { Progress, usePointerGlow } from "./motion";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { Patient } from "./patient";
import { Reception } from "./reception";
export async function post(op: string, data: object = {}) {
  const res = await fetch("/api/" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (res.status === 401 && op !== "login") location.replace("/login");
  if (!res.ok) throw Error((await res.json()).error);
  return res;
}
export function Login() {
  const glow = usePointerGlow<HTMLElement>();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [visible, toggle] = useState(false),
    [error, setError] = useState(""),
    [loading, busy] = useState(false);
  return (
    <main ref={glow} className="login" data-leaving={loading}>
      <section className="intro">
        <Brand />
        <div className="introText">
          <div className="eyebrow">
            Saathi AI &nbsp; / &nbsp; Clinic assistant
          </div>
          <h1>
            Your appointment,
            <br />
            <em>on your terms.</em>
          </h1>
          <p>
            Book, move or cancel a visit with Saathi in English or Roman Urdu.
          </p>
        </div>
        <Hills />
        <small>
          <MapPin /> ShifaCare Family Clinic · Islamabad
        </small>
      </section>
      <section className="signin">
        <div>
          <Brand />
          <h1>
            Welcome back<em>.</em>
          </h1>
          <p>Sign in to ShifaCare Family Clinic.</p>
          <form
            aria-busy={loading}
            onSubmit={async (e) => {
              e.preventDefault();
              busy(true);
              setError("");
              try {
                const r = await post("login", { email, password });
                location.assign((await r.json()).path);
              } catch (e) {
                setError((e as Error).message);
                busy(false);
              }
            }}
          >
            <label htmlFor="email">Email address</label>
            <div className="field">
              <Mail />
              <input
                id="email"
                required
                type="email"
                autoComplete="username"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <label htmlFor="password">Password</label>
            <div className="field">
              <LockKeyhole />
              <input
                id="password"
                required
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                aria-label={visible ? "Hide password" : "Show password"}
                type="button"
                onClick={() => toggle(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <Button disabled={loading} className="w-full">
              {loading ? (
                <Progress steps={["Signing in…"]} />
              ) : (
                <>
                  Sign in <ArrowRight />
                </>
              )}
            </Button>
          </form>
          <div className="divider">Demo accounts</div>
          <div className="accounts">
            {Object.entries(accounts).map(([id, name]) => (
              <button
                key={id}
                aria-pressed={email.startsWith(id + "@")}
                onClick={() => {
                  setEmail(id + "@shifacare.example");
                  setPassword("Demo123!");
                  setError("");
                }}
              >
                <span className={"initial " + id}>
                  {email.startsWith(id + "@") ? (
                    <Check />
                  ) : id === "reception" ? (
                    <Building2 />
                  ) : (
                    name.split(" ").map((s) => s[0])
                  )}
                </span>
                {name}
                <ArrowRight className="accountArrow" />
              </button>
            ))}
          </div>
          <p className="hint">Choose a demo account to fill both fields.</p>
        </div>
      </section>
    </main>
  );
}
export function Logout() {
  return (
    <button
      className="logout"
      onClick={async () => {
        await post("logout");
        location.replace("/login");
      }}
    >
      <LogOut />
      Sign out
    </button>
  );
}
export function Clock({ data }: { data: Snapshot }) {
  return (
    <div className="clock" title={data.zone}>
      <CalendarDays />
      Clinic date · {day(data.clock, "EEE d MMM yyyy")} ·{" "}
      {time(minute(data.clock))}
    </div>
  );
}
export type Props = {
  data: Snapshot;
  refresh: () => Promise<unknown>;
  syncing: boolean;
};
export function Workspace({ account }: { account: User }) {
  const { data, error, isValidating, mutate } = useSWR<Snapshot>(
    "/api/state",
    async (path) => {
      const res = await fetch(path, { cache: "no-store" });
      if (res.status === 401) location.replace("/login");
      if (!res.ok) throw Error("Connection lost");
      const s = await res.json();
      if (s.user.id !== account.id) {
        location.reload();
        throw Error("Session changed");
      }
      return s;
    },
    {
      refreshInterval: account.role === "RECEPTION" ? 2000 : 4000,
      dedupingInterval: 700,
    },
  );
  const props = data && {
    data,
    refresh: () => mutate(),
    syncing: isValidating,
  };
  return (
    <>
      {error && (
        <button className="errorBar" onClick={() => mutate()}>
          Connection lost · Retry
        </button>
      )}
      {!props ? (
        <div className="loading">
          <Brand />
          <Progress steps={["Opening your workspace…"]} />
        </div>
      ) : account.role === "RECEPTION" ? (
        <Reception {...props} />
      ) : (
        <Patient {...props} />
      )}
    </>
  );
}
