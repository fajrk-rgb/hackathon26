import { useEffect, useRef, useState } from "react";
import {
  CalendarCheck2,
  CalendarPlus2,
  CalendarDays,
  ArrowUp,
  ArrowRight,
  Clock3,
  MessageCircle,
  Stethoscope,
  RefreshCcw,
  ShieldCheck,
  TriangleAlert,
  CheckCircle2,
  ArrowDown,
  ChevronRight,
  Plus,
} from "lucide-react";
import { Button } from "./ui/button";
import {
  Drawer,
  ReplyText,
  Progress,
  DoctorIcon,
  useListMotion,
  usePointerGlow,
} from "./motion";
import { Hills, Frond } from "./hills";
import { Avatar, Brand } from "./brand";
import { Clock, Logout, post, type Props } from "./workspace";
import {
  day,
  hours,
  minute,
  plus,
  range,
  type Message,
  type RequestData,
  type Slot,
} from "@/lib/model";
const actions = [
  ["Book an appointment", CalendarPlus2],
  ["Move my appointment", RefreshCcw],
  ["Check availability", Clock3],
  ["Show my appointments", CalendarDays],
] as const;
export function Patient({ data, refresh }: Props) {
  const { user, visits, messages, doctors, clock } = data;
  const [tab, select] = useState("Assistant"),
    [draft, type] = useState(""),
    [progress, update] = useState<string[]>([]),
    [error, warn] = useState(""),
    [sending, send] = useState("");
  const locked = useRef(false),
    input = useRef<HTMLTextAreaElement>(null);
  const last = messages.at(-1);
  const list = useListMotion<HTMLDivElement>(
    visits.map((v) => v.id + v.version).join(),
  );
  const glow = usePointerGlow<HTMLElement>();
  const [detailId, showDetail] = useState("");
  const selected = visits.find((v) => v.id === detailId);
  const history = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  useEffect(() => {
    const el = history.current;
    if (!el) return;
    const instant =
      firstScroll.current ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    firstScroll.current = false;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: instant ? "instant" : "smooth",
    });
  }, [last?.id, sending, progress.length, error]);
  const doc = (id: string) => doctors.find((d) => d.id === id)!;
  const busy = !!sending;
  async function submit(message: string, extra: Partial<RequestData> = {}) {
    if (locked.current || !message.trim()) return;
    locked.current = true;
    const welcome = history.current?.querySelector<HTMLElement>(".welcome");
    if (
      welcome &&
      welcome.offsetWidth &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const { left, top, width, height } = welcome.getBoundingClientRect();
      const outgoing = welcome.cloneNode(true) as HTMLElement;
      outgoing.setAttribute("aria-hidden", "true");
      outgoing.inert = true;
      Object.assign(outgoing.style, {
        position: "fixed",
        pointerEvents: "none",
        zIndex: "2",
        left: left + "px",
        top: top + "px",
        width: width + "px",
        height: height + "px",
        animation: "none",
      });
      document.body.append(outgoing);
      const exit = outgoing.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "translateY(-18px) scale(.97)" },
        ],
        { duration: 205, easing: "ease-out" },
      );
      exit.onfinish = exit.oncancel = () => outgoing.remove();
    }
    send(message);
    type("");
    select("Assistant");
    showDetail("");
    warn("");
    update([]);
    try {
      const res = await post("chat", {
        message,
        revision: last?.id ?? "",
        proposal: data.pending ?? undefined,
        ...extra,
      });
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "",
        complete = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const item = JSON.parse(line);
          if (item.error) throw Error(item.error);
          if (item.step) update((prev) => [...prev, item.step]);
          if (item.done) complete = true;
        }
      }
      if (!complete)
        throw Error(
          "The connection closed. Check your appointments before retrying.",
        );
    } catch (e) {
      warn((e as Error).message);
    } finally {
      await refresh().catch(() =>
        warn("Unable to refresh appointments. Please reload."),
      );
      locked.current = false;
      send("");
      update([]);
    }
  }
  function detail(slot: Slot, title: string) {
    return (
      <div className="detail">
        <span className="eyebrow">{title}</span>
        <strong>{doc(slot.doctor).name}</strong>
        {day(slot.start)}
        <br />
        {range(slot.start)}
      </div>
    );
  }
  function response(m: Message) {
    const active = last?.id === m.id && !busy;
    const p = m.proposal;
    return (
      <div key={m.id} className={"line " + m.role}>
        {m.role === "assistant" && <Avatar size={32} />}
        <div className={"bubble " + (m.kind ?? "")}>
          <div className="message">
            {m.kind === "alert" && <TriangleAlert />}
            {m.kind === "success" && (
              <span className="seal">
                <CheckCircle2 />
              </span>
            )}
            {m.role === "assistant" && m.kind !== "alert" ? (
              <ReplyText text={m.text} />
            ) : (
              <span className="replyCopy">{m.text}</span>
            )}
          </div>
          {m.doctors && active && (
            <div className="choices">
              {doctors.map((d) => (
                <button key={d.id} onClick={() => submit(d.name)}>
                  <DoctorIcon id={d.id} />
                  <span>
                    {d.name}
                    <small>{d.specialty}</small>
                  </span>
                  <ArrowRight />
                </button>
              ))}
            </div>
          )}
          {m.days && active && (
            <div className="chips">
              {Array.from({ length: 7 }, (_, i) => plus(clock, i)).map(
                (date) => (
                  <button key={date} onClick={() => submit(date)}>
                    {day(date, "EEE d MMM")}
                  </button>
                ),
              )}
              <input
                type="date"
                aria-label="Choose date"
                min={clock.slice(0, 10)}
                onChange={(e) => e.target.value && submit(e.target.value)}
              />
            </div>
          )}
          {!!m.choices?.length && (
            <div className="choices">
              {m.choices.map((v, i) => (
                <button
                  disabled={!active}
                  key={v.id}
                  onClick={() =>
                    submit("Option " + (i + 1), { option: i + 1, visit: v.id })
                  }
                >
                  {detail(v, "Appointment " + (i + 1))}
                  {active && <ArrowRight />}
                </button>
              ))}
            </div>
          )}
          {!!m.slots?.length && (
            <div className="choices">
              {m.slots.map((s, i) => (
                <button
                  key={s.start}
                  disabled={!active}
                  onClick={() => submit("Option " + (i + 1), { option: i + 1 })}
                >
                  <CalendarDays />
                  <span>
                    {day(s.start)}
                    <strong>{range(s.start)}</strong>
                    <small>{s.label}</small>
                  </span>
                  {active && <ArrowRight />}
                </button>
              ))}
              {active && m.more && (
                <button onClick={() => submit("More times")}>
                  More times <ArrowRight />
                </button>
              )}
            </div>
          )}
          {p && (
            <div className="review" data-paired={!!p.original && !!p.target}>
              {p.original && detail(p.original, "Current appointment")}
              {p.target && p.original && (
                <span className="switchTime">
                  <ArrowDown />
                </span>
              )}
              {p.target &&
                detail(
                  p.target,
                  p.original ? "Proposed appointment" : "New appointment",
                )}
              {active && data.pending === p.id ? (
                <>
                  {p.original && (
                    <small>
                      <ShieldCheck />
                      Your original appointment stays booked until you confirm.
                    </small>
                  )}
                  <div className="row">
                    <Button
                      variant={p.action === "CANCEL" ? "danger" : "default"}
                      onClick={() =>
                        submit(m.urdu ? "Haan confirm kar do" : "Confirm", {
                          proposal: p.id,
                        })
                      }
                    >
                      {m.urdu
                        ? "Haan, confirm karein"
                        : p.action === "CANCEL"
                          ? "Confirm cancellation"
                          : p.action === "BOOK"
                            ? "Confirm booking"
                            : "Confirm change"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        submit(m.urdu ? "Nahi rehne dein" : "No, leave it.", {
                          proposal: p.id,
                        })
                      }
                    >
                      {m.urdu
                        ? "Nahi, rehne dein"
                        : p.original
                          ? "Keep original"
                          : "No thanks"}
                    </Button>
                  </div>
                </>
              ) : (
                <small>Review closed</small>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
  const panel = (
    <section className="panel">
      <h2 className="panelTitle">
        My appointments <b>{visits.length}</b>
      </h2>
      <p className="eyebrow">Upcoming visits</p>
      <div ref={list}>
        {visits.map((v) => (
          <article
            key={v.id}
            data-record={v.id}
            data-stamp={v.version}
            className="visit"
          >
            <div className="row">
              <span className="badge">Booked</span>
              <span className="muted">30 min</span>
            </div>
            <button
              className="doctorLink"
              onClick={() => showDetail(v.id)}
              aria-label={"Visit details with " + doc(v.doctor).name}
            >
              <DoctorIcon id={v.doctor} />
              <span>
                <strong>{doc(v.doctor).name}</strong>
                <small>{doc(v.doctor).specialty}</small>
              </span>
              <ChevronRight />
            </button>
            <div className="visitDate">
              <CalendarDays />
              {day(v.start)}
            </div>
            <div className="visitDate">
              <Clock3 />
              {range(v.start)}
            </div>
            {v.reason && <small>{v.reason}</small>}
            <div className="visitBtns">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  submit("Reschedule my appointment", { visit: v.id })
                }
              >
                <RefreshCcw />
                Reschedule
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => submit("Cancel my appointment", { visit: v.id })}
              >
                Cancel
              </Button>
            </div>
          </article>
        ))}
      </div>
      {!visits.length && (
        <article className="empty">
          <CalendarPlus2 />
          <h3>No upcoming visits</h3>
          <p>Book a time with a clinic doctor to see it here.</p>
        </article>
      )}
      <Button
        className="w-full"
        disabled={busy}
        onClick={() => submit("Book an appointment")}
      >
        <Plus />
        Book a visit
      </Button>
    </section>
  );
  return (
    <main ref={glow} className="patient" data-tab={tab}>
      <aside>
        <Brand />
        <nav>
          {(
            [
              ["Assistant", MessageCircle],
              ["My appointments", CalendarCheck2],
              ["Doctors", Stethoscope],
            ] as const
          ).map(([name, Icon]) => (
            <button
              key={String(name)}
              aria-pressed={tab === name}
              onClick={() => {
                select(name);
                if (name === "My appointments" && window.innerWidth > 900)
                  submit("Show my appointments");
                if (name === "Assistant") input.current?.focus();
              }}
            >
              <Icon />
              {String(name)}
            </button>
          ))}
        </nav>
        <Frond />
        <div className="profile">
          <span className="initial">{user.name[0]}</span>
          <div>
            {user.name}
            <small>Patient</small>
          </div>
        </div>
        <Logout />
      </aside>
      <section className="chat">
        <header>
          <Avatar />
          <div>
            <h2>Saathi AI</h2>
            <small>
              <i />
              {data.ai ? "Clinic assistant" : "Local scheduling mode"}
            </small>
          </div>
          <Clock data={data} />
        </header>
        <div className="history" ref={history}>
          <div className="conversation">
            <div className="greeting">
              <div className="welcome">
                <Hills />
                <h1>
                  Good {minute(clock) < 720 ? "morning" : "afternoon"},{" "}
                  <em>{user.name.split(" ")[0]}.</em>
                </h1>
                <p>
                  I’m Saathi, your clinic assistant.
                  <br />
                  How can I help with your appointments today?
                </p>
              </div>
              <div className="actions">
                {actions.map(([label, Icon]) => (
                  <button
                    key={label}
                    disabled={busy}
                    onClick={() => submit(label)}
                  >
                    <span className="actionIcon">
                      <Icon />
                    </span>
                    {label}
                    <ArrowRight className="actionArrow" />
                  </button>
                ))}
              </div>
            </div>
            {messages.map(response)}
            {busy && (
              <>
                <div className="line user">
                  <div className="bubble">{sending}</div>
                </div>
                <Progress steps={progress} />
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
        <footer>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(draft);
            }}
          >
            <textarea
              ref={input}
              value={draft}
              maxLength={800}
              rows={1}
              placeholder="Message Saathi in English or Roman Urdu…"
              aria-label="Message Saathi"
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  submit(draft);
                }
              }}
            />
            <Button disabled={busy || !draft.trim()} aria-label="Send">
              <ArrowUp />
            </Button>
          </form>
          <small>Scheduling only · For emergencies call 1122</small>
        </footer>
      </section>

      {tab === "My appointments" ? (
        <Drawer title="My appointments" onClose={() => select("Assistant")}>
          {panel}
        </Drawer>
      ) : (
        panel
      )}
      {selected && (
        <Drawer title="Visit details" onClose={() => showDetail("")}>
          <article className="visit">
            <DoctorIcon id={selected.doctor} />
            <h3>{doc(selected.doctor).name}</h3>
            <p>{doc(selected.doctor).specialty}</p>
            <div className="visitDate">
              <CalendarDays />
              {day(selected.start)}
            </div>
            <div className="visitDate">
              <Clock3 />
              {range(selected.start)}
            </div>
            <p>ShifaCare Family Clinic · Islamabad</p>
            {selected.reason && <p>{selected.reason}</p>}
            <div className="visitBtns">
              <Button
                onClick={() =>
                  submit("Reschedule my appointment", { visit: selected.id })
                }
                disabled={busy}
              >
                Reschedule
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  submit("Cancel my appointment", { visit: selected.id })
                }
                disabled={busy}
              >
                Cancel
              </Button>
            </div>
          </article>
        </Drawer>
      )}
      {tab === "Doctors" && (
        <Drawer title="Clinic doctors" onClose={() => select("Assistant")}>
          {doctors.map((d) => (
            <article key={d.id}>
              <DoctorIcon id={d.id} />
              <h3>{d.name}</h3>
              <p>{d.specialty}</p>
              <p>{hours(d)}</p>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => submit("Check availability for " + d.name)}
              >
                Check availability <ArrowRight />
              </Button>
            </article>
          ))}
        </Drawer>
      )}
    </main>
  );
}
