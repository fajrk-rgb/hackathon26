import { type DB, stamp, visits } from "./db";
import {
  type Doctor,
  type Proposal,
  type Reply,
  type Slot,
  type Visit,
  type Action,
  day,
  hm,
  minute,
  when,
  hours,
} from "./model";
import {
  fits,
  issue,
  rank,
  type Preferences,
  weekday,
  today,
  validDate,
} from "./schedule";
export type Context = {
  action?: Action | "AVAILABILITY";
  doctor?: string;
  date?: string;
  source?: string;
  visit?: string;
  choices?: string[];
  options?: Slot[];
  deferred?: Partial<import("./intent").Intent>;
  prefs?: Preferences;
  urdu?: boolean;
  offset?: number;
};
export type Step = (s: string) => void;
export type Turn = {
  db: DB;
  user: string;
  ctx: Context;
  docs: Doctor[];
  step: Step;
};
export function clear(t: Turn) {
  t.ctx = { urdu: t.ctx.urdu };
}
export function say(t: Turn, en: string, ur: string) {
  return t.ctx.urdu ? ur : en;
}
export async function propose(
  t: Turn,
  action: Action,
  original?: Visit,
  target?: Slot,
): Promise<Reply> {
  const proposal: Proposal = {
    id: crypto.randomUUID(),
    action,
    original,
    target,
  };
  await t.db.query(
    "INSERT INTO pending_actions(id,user_id,appointment_id,proposal) VALUES ($1,$2,$3,$4)",
    [proposal.id, t.user, original?.id, proposal],
  );
  t.ctx.options = undefined;
  return {
    proposal,
    text:
      action === "CANCEL"
        ? say(
            t,
            "Cancel this appointment?",
            "Kya yeh appointment cancel kar doon?",
          )
        : action === "RESCHEDULE"
          ? say(
              t,
              "This time is free. Move your appointment?",
              "Yeh waqt khaali hai. Appointment badal doon?",
            )
          : say(
              t,
              "This time is free. Shall I book it?",
              "Yeh waqt khaali hai. Book kar doon?",
            ),
  };
}
export async function availability(
  t: Turn,
  d: Doctor,
  original?: Visit,
  justTaken = false,
): Promise<Reply> {
  const { ctx, db, step } = t;
  const date = ctx.date!,
    p = ctx.prefs ?? {};
  if (!validDate(date)) {
    delete ctx.date;
    return {
      text: say(
        t,
        "That date is invalid. Which date would you like?",
        "Yeh tareekh sahi nahi hai. Kis din aana hai?",
      ),
      days: true,
    };
  }
  const dateLabel = day(date);
  step("Checking " + d.name + "’s availability for " + dateLabel + "…");
  const from = date < today() ? today() : date;
  const busy = new Set<string>(
    (
      await db.query(
        `SELECT ${stamp("start_at")} as start FROM appointments WHERE doctor_id=$1 AND status='BOOKED' AND start_at >= $2::date AND start_at < $2::date + 15`,
        [d.id, from],
      )
    ).rows.map((r) => r.start),
  );
  const requested = date + "T" + hm(p.at ?? 0);
  const problem = issue(
    d,
    p.at === undefined ? date + "T" + hm(d.closes - 30) : requested,
  );
  const label = p.at === undefined ? dateLabel : when(requested);
  let why = "";
  if (justTaken)
    why = say(
      t,
      "That time was just taken.",
      "Yeh waqt abhi book ho gaya hai.",
    );
  else if (problem === "weekend")
    why = say(
      t,
      "The clinic is closed on weekends.",
      "Clinic Saturday aur Sunday ko band hota hai.",
    );
  else if (problem === "off")
    why =
      say(
        t,
        d.name + " does not work on " + weekday(date) + "s. ",
        d.name + " " + weekday(date) + " ko nahi aate. ",
      ) +
      hours(d) +
      ".";
  else if (problem === "past")
    why = say(t, "That time has passed.", "Yeh waqt guzar chuka hai.");
  else if (problem === "interval")
    why = say(
      t,
      "Visits start on the hour or half hour.",
      "Appointment har 30 minute par shuru hoti hai.",
    );
  else if (problem)
    why =
      say(t, "Outside working hours. ", "Clinic ke auqaat se bahar hai. ") +
      hours(d) +
      ".";
  else if (p.at !== undefined) {
    if (original?.start === requested && original.doctor === d.id)
      why = say(
        t,
        "You already have this appointment.",
        "Yeh appointment pehle se aap ki hai.",
      );
    else if (busy.has(requested))
      why = say(
        t,
        "This slot is already booked.",
        "Yeh waqt pehle se booked hai.",
      );
    else if (!fits(p.at, p))
      why = say(
        t,
        "This falls outside your time preferences.",
        "Yeh waqt aap ki pasand se bahar hai.",
      );
    else if (ctx.action !== "AVAILABILITY" && !ctx.offset)
      return propose(t, original ? "RESCHEDULE" : "BOOK", original, {
        doctor: d.id,
        start: requested,
      });
  }
  step("Finding the nearest free times…");
  const ranked = rank(d, date, busy, p, ctx.urdu);
  const offset = (ctx.offset ?? 0) < ranked.length ? (ctx.offset ?? 0) : 0;
  ctx.offset = offset;
  const options = ranked.slice(offset, offset + 3);
  ctx.options = options;
  if (!why && !ranked.some((s) => s.start.startsWith(date)))
    why = say(
      t,
      "No matching slots on this date.",
      "Is din koi munasib waqt nahi hai.",
    );
  const note = original
    ? say(
        t,
        " Your original appointment is still booked.",
        " Aap ki purani appointment abhi bhi booked hai.",
      )
    : "";
  const prompt = options.length
    ? say(t, "Choose a free time to review.", "Khaali waqt chunein.")
    : say(
        t,
        "No times fit in the next 15 days. Can you change your time range?",
        "Agle 15 din mein yeh waqt nahi hai. Koi aur waqt batayein.",
      );
  return {
    text: d.name + " · " + label + "\n" + (why || "") + note + " " + prompt,
    kind: why ? "conflict" : undefined,
    slots: options,
    more: ranked.length > offset + 3,
  };
}
export async function confirm(t: Turn, proposal: Proposal): Promise<Reply> {
  const { db, user, step } = t;
  const { action, original, target } = proposal;
  step("Rechecking your appointment and selected time…");
  const old = original
    ? (await visits(db, user, true)).find((v) => v.id === original.id)
    : undefined;
  if (
    original &&
    (!old || old.version !== original.version || old.start !== original.start)
  ) {
    clear(t);
    return {
      text: say(
        t,
        "The original has changed. Please review your appointments again.",
        "Appointment badal gayi hai. Dobara check karein.",
      ),
    };
  }
  const d = t.docs.find((d) => d.id === (target ?? old)?.doctor)!;
  if (target) {
    if (
      issue(d, target.start) ||
      !fits(minute(target.start), t.ctx.prefs ?? {})
    )
      return availability(t, d, old);
    const taken = await db.query(
      "SELECT 1 FROM appointments WHERE doctor_id=$1 AND start_at=$2 AND status='BOOKED'",
      [d.id, target.start],
    );
    if (taken.rowCount) return availability(t, d, old, true);
  }
  step(
    action === "CANCEL"
      ? "Recording your cancellation…"
      : "Saving your appointment and change history…",
  );
  await db.query("SAVEPOINT write_visit");
  try {
    const result = old
      ? await db.query(
          `UPDATE appointments SET doctor_id=$1,start_at=$2,status=$3,version=version+1,updated_at=clock_timestamp() WHERE id=$4 AND patient_id=$5 AND version=$6 RETURNING id`,
          [
            d.id,
            target?.start ?? old.start,
            target ? "BOOKED" : "CANCELLED",
            old.id,
            user,
            old.version,
          ],
        )
      : await db.query(
          "INSERT INTO appointments(patient_id,doctor_id,start_at) VALUES($1,$2,$3) RETURNING id",
          [user, d.id, target!.start],
        );
    await db.query(
      "INSERT INTO change_logs(appointment_id,patient_id,doctor_id,action,old_start,new_start,performed_by) VALUES ($1,$2,$3,$4,$5,$6,$2)",
      [result.rows[0].id, user, d.id, action, old?.start, target?.start],
    );
    await db.query(
      "UPDATE pending_actions SET status='confirmed' WHERE id=$1 AND user_id=$2",
      [proposal.id, user],
    );
  } catch (error) {
    await db.query("ROLLBACK TO SAVEPOINT write_visit");
    if ((error as { code?: string }).code === "23505" && target)
      return availability(t, d, old, true);
    throw error;
  }
  clear(t);
  const status = {
    BOOK: "booked",
    RESCHEDULE: "rescheduled",
    CANCEL: "cancelled",
  }[action];
  return {
    kind: "success",
    text:
      say(
        t,
        "Appointment " + status + ".",
        "Appointment " + status + " ho gayi hai.",
      ) +
      "\n" +
      d.name +
      " · " +
      when((target ?? old)!.start),
  };
}
