import { Drawer, DoctorIcon, useListMotion, usePointerGlow } from "./motion";
import { Frond } from "./hills";
import { useState, useRef } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  Clock3,
  History,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { day, range, when } from "@/lib/model";
import { Clock, Logout, post, type Props } from "./workspace";
import { Brand } from "./brand";
import { Button } from "./ui/button";
export function Reception({ data, refresh, syncing }: Props) {
  const { doctors, visits, changes, zone } = data;
  const [doctor, setDoctor] = useState(""),
    [date, setDate] = useState(""),
    [status, setStatus] = useState(""),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const doctorById = (id: string) => doctors.find((d) => d.id === id)!;
  const active = visits.filter((v) => v.status === "BOOKED");
  const filtered = visits.filter(
    (v) =>
      (!doctor || doctor === v.doctor) &&
      v.start.startsWith(date) &&
      (!status || status === v.status) &&
      v.patient.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const [open, show] = useState(false);
  const glow = usePointerGlow<HTMLElement>();
  const table = useListMotion<HTMLTableSectionElement>(
    filtered.map((v) => v.id + v.version).join(),
  );
  function clear() {
    setDoctor("");
    setDate("");
    setStatus("");
    setSearch("");
  }
  const stamp = (date: string) =>
    formatInTimeZone(date, zone, "d MMM yyyy · h:mm:ss a");
  const stats = [
    ["Active appointments", active.length, CalendarCheck2],
    [
      "Visits today",
      active.filter((v) => v.start.startsWith(data.clock.slice(0, 10))).length,
      CalendarDays,
    ],
    ["Free slots today", data.available, Clock3],
    ["Completed changes", changes.length, History],
  ] as const;
  const activity = (
    <>
      {" "}
      {!changes.length && (
        <p>Confirmed bookings, moves and cancellations will appear here.</p>
      )}
      {changes.map((c) => (
        <div key={c.id}>
          <strong>
            {c.patient} ·{" "}
            {
              {
                BOOK: "Booked",
                CANCEL: "Cancelled",
                RESCHEDULE: "Rescheduled",
              }[c.action]
            }{" "}
            · {doctorById(c.doctor).name}
          </strong>
          {c.before && <p>Previous · {when(c.before)}</p>}
          {c.after && <p>New · {when(c.after)}</p>}
          <small>By patient · {stamp(c.created)} PKT</small>
        </div>
      ))}
    </>
  );
  return (
    <main ref={glow} className="reception">
      <header>
        <Brand />
        <Clock data={data} />
        <div className="profile">
          <span className="initial">R</span>Reception
        </div>
        <Logout />
      </header>
      <section>
        <div className="row heading">
          <div>
            <h1>
              Reception <em>dashboard</em>
            </h1>
            <button className="sync" onClick={() => refresh()}>
              <RefreshCw className={syncing ? "animate-spin" : ""} />
              Updated {stamp(data.refreshed)} · PKT
            </button>
          </div>
          <div className="row">
            <Button variant="outline" onClick={() => show(true)}>
              <History />
              Change history
            </Button>
            <Button
              variant="outline"
              onClick={() => dialog.current?.showModal()}
            >
              <RotateCcw />
              Reset demo data
            </Button>
          </div>
        </div>
        <div className="stats">
          <Frond />
          {stats.map(([label, count, Icon]) => (
            <article key={label}>
              <Icon />
              <div>
                <p>{label}</p>
                <h2 key={count}>{count}</h2>
              </div>
            </article>
          ))}
        </div>
        <article className="table">
          <h2>
            Appointments <b>{filtered.length}</b>
          </h2>
          <div className="filters">
            <div className="field">
              <Search />
              <input
                aria-label="Patient name"
                placeholder="Find a patient"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Doctor"
              value={doctor}
              onChange={(e) => setDoctor(e.target.value)}
            >
              <option value="">All doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Appointment date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <select
              aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option>BOOKED</option>
              <option>CANCELLED</option>
            </select>
            <Button variant="ghost" onClick={clear}>
              Clear filters
            </Button>
          </div>
          <table>
            <thead>
              <tr>
                {[
                  "Patient",
                  "Doctor & specialty",
                  "Date",
                  "Time",
                  "Status",
                  "Last update (PKT)",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody ref={table}>
              {filtered.map((v) => (
                <tr key={v.id} data-record={v.id} data-stamp={v.version}>
                  <td>
                    <strong>{v.patient}</strong>
                    {v.reason && <small>{v.reason}</small>}
                  </td>
                  <td>
                    <div className="practitioner">
                      <DoctorIcon id={v.doctor} />
                      <div>
                        {doctorById(v.doctor).name}
                        <small>{doctorById(v.doctor).specialty}</small>
                      </div>
                    </div>
                  </td>
                  <td>{day(v.start, "EEE d MMM yyyy")}</td>
                  <td>{range(v.start)}</td>
                  <td>
                    <span className={"badge " + v.status}>{v.status}</span>
                  </td>
                  <td>{stamp(v.updated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="empty">No matching appointments</p>
          )}
        </article>
        <article className="timeline">
          <h2>
            <History />
            Change history
          </h2>
          {activity}
        </article>
      </section>
      {open && (
        <Drawer title="Change history" onClose={() => show(false)}>
          <div className="timeline">{activity}</div>
        </Drawer>
      )}
      <dialog ref={dialog} className="modal">
        <h2>Reset demo data?</h2>
        <p>
          This clears all chats, proposals, changes and visits and restores the
          three original bookings for everyone.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Go back
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              warn("");
              try {
                await post("reset", { confirm: true });
                clear();
                await refresh();
                dialog.current?.close();
              } catch {
                warn("Reset could not be verified. Please refresh.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Confirm reset
          </Button>
        </div>
      </dialog>
    </main>
  );
}
