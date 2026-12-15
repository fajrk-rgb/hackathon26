import { pool, transaction, doctors, visits } from "./db";
import {
  availability,
  clear,
  confirm,
  propose,
  say,
  type Context,
  type Step,
  type Turn,
} from "./booking";
import { decision, interpret, localIntent, type Intent } from "./intent";
import { type RequestData, type Proposal, type Reply, minute } from "./model";
import { readTime, resolveDate, validDate } from "./schedule";
export class Stale extends Error {}
async function route(t: Turn, input: RequestData, r: Intent): Promise<Reply> {
  const { message, visit } = input;
  t.ctx.urdu = r.urdu;
  const tr = (en: string, ur: string) => say(t, en, ur);
  if (
    ["EMERGENCY", "PRIVACY", "MEDICAL", "VIEW", "DOCTORS", "GREETING"].includes(
      r.intent,
    )
  )
    clear(t);
  if (r.intent === "EMERGENCY")
    return {
      kind: "alert",
      text:
        "This may be a medical emergency. Please call 1122 or go to the nearest emergency department now." +
        (r.urdu
          ? " Abhi 1122 par call karein ya qareebi emergency department jayein."
          : ""),
    };
  if (r.intent === "PRIVACY")
    return {
      text: tr(
        "I can only show appointments for your signed-in account.",
        "Main sirf aap ki apni appointments dikha sakta hoon.",
      ),
    };
  if (r.intent === "MEDICAL")
    return {
      text: tr(
        "I can help with appointments only. Please ask a clinician about medical advice.",
        "Main sirf appointments mein madad kar sakta hoon. Ilaaj ke liye doctor se baat karein.",
      ),
    };
  if (r.intent === "GREETING")
    return {
      text: tr(
        "Hello! Which appointment can I help with?",
        "Assalam o alaikum! Appointment ke liye kya madad chahiye?",
      ),
    };
  if (r.intent === "DOCTORS")
    return {
      text: tr("Choose a doctor to check their schedule.", "Doctor chunein."),
      doctors: true,
    };
  if (r.intent === "UNKNOWN")
    return {
      text: tr(
        "Would you like to book, move or cancel an appointment?",
        "Appointment book, change ya cancel karni hai?",
      ),
    };
  if (input.option || r.option) {
    r.time = null;
    r.date = null;
    r.intent = "FOLLOW";
  }
  const previous = t.ctx;
  const changing = r.intent === "RESCHEDULE" || r.intent === "CANCEL";
  const newRequest =
    /^(?:book an appointment|move my appointment|check availability(?: for .+)?)$/i.test(
      message,
    );
  if (
    newRequest ||
    (changing && (previous.action !== r.intent || r.sourceDate)) ||
    (visit && !previous.choices) ||
    (r.intent === "BOOK" &&
      ((r.doctor && previous.doctor) || previous.action !== "BOOK") &&
      !r.option) ||
    (r.intent === "AVAILABILITY" && (!previous.action || (r.doctor && r.date)))
  )
    clear(t);
  const ctx = t.ctx;
  if (ctx.deferred) {
    const held = ctx.deferred;
    r = {
      ...r,
      time: r.time ?? held.time ?? null,
      same: r.same || !!held.same,
      direction: r.direction ?? held.direction ?? null,
      period: r.period ?? held.period ?? null,
      earliest: r.earliest ?? held.earliest ?? null,
      latest: r.latest ?? held.latest ?? null,
      finish: r.finish ?? held.finish ?? null,
    };
    delete ctx.deferred;
  }
  const retain = () => {
    const { time, same, direction, period, earliest, latest, finish } = r;
    ctx.deferred = { time, same, direction, period, earliest, latest, finish };
  };
  if (
    r.intent === "VIEW" ||
    changing ||
    ctx.action === "RESCHEDULE" ||
    ctx.action === "CANCEL"
  )
    t.step("Finding your booked appointments…");
  const mine = await visits(t.db, t.user);
  if (r.intent === "VIEW")
    return {
      text: mine.length
        ? tr("Your upcoming appointments", "Aap ki appointments")
        : tr(
            "You have no booked appointments. Pick a doctor to get started.",
            "Abhi koi appointment nahi hai. Doctor chunein.",
          ),
      choices: mine,
      doctors: !mine.length,
    };
  if (changing) ctx.action = r.intent as "RESCHEDULE" | "CANCEL";
  else if (!ctx.action || r.intent === "BOOK")
    ctx.action = r.intent === "AVAILABILITY" ? "AVAILABILITY" : "BOOK";
  if (r.sourceDate) ctx.source = resolveDate(r.sourceDate);
  if (r.date) {
    if (ctx.choices && !r.sourceDate) ctx.source = resolveDate(r.date);
    else ctx.date = resolveDate(r.date);
    ctx.offset = 0;
  }
  if (r.doctor) ctx.doctor = r.doctor;
  const index = input.option ?? r.option;
  if (index != null && (!Number.isInteger(index) || index < 1))
    return { text: "Please choose a listed option." };
  if (index && ctx.choices) {
    if (!ctx.choices[index - 1])
      return { text: "Please choose a listed appointment." };
    ctx.visit = ctx.choices[index - 1];
  } else if (index) {
    const slot = ctx.options?.[index - 1];
    if (!slot)
      return {
        text: tr(
          "Please select a current time option.",
          "Koi maujooda waqt chunein.",
        ),
      };
    ctx.doctor = slot.doctor;
    ctx.date = slot.start.slice(0, 10);
    ctx.prefs = { ...ctx.prefs, at: minute(slot.start) };
    if (ctx.action === "AVAILABILITY") ctx.action = "BOOK";
  }
  if (visit) {
    ctx.visit = visit;
    if (!ctx.choices && !changing) ctx.action = "RESCHEDULE";
  }
  const editing = ctx.action === "CANCEL" || ctx.action === "RESCHEDULE";
  let old;
  if (editing) {
    const candidates = mine.filter(
      (v) =>
        (!ctx.visit || ctx.visit === v.id) &&
        (!ctx.source || v.start.startsWith(ctx.source)) &&
        (!ctx.doctor || v.doctor === ctx.doctor),
    );
    if (!candidates.length) {
      clear(t);
      return {
        text: tr(
          "I couldn’t find a matching appointment.",
          "Is din ki appointment nahi mili.",
        ),
        choices: mine,
        doctors: !mine.length,
      };
    }
    if (candidates.length > 1) {
      retain();
      ctx.choices = candidates.map((v) => v.id);
      return {
        text: tr("Which appointment do you mean?", "Kaunsi appointment?"),
        choices: candidates,
      };
    }
    old = candidates[0];
    ctx.visit = old.id;
    ctx.doctor = old.doctor;
    delete ctx.choices;
    if (ctx.action === "CANCEL") return propose(t, "CANCEL", old);
  }
  const d = t.docs.find((d) => d.id === ctx.doctor);
  if (!d) {
    retain();
    return {
      text: tr(
        "Which doctor would you like to see?",
        "Kis doctor se milna hai?",
      ),
      doctors: true,
    };
  }
  const p = (ctx.prefs ??= {});
  if (!index && !r.date && r.time && ctx.options) {
    const matches = ctx.options.filter(
      (s) => minute(s.start) === readTime(r.time!, d),
    );
    if (matches.length === 1) ctx.date = matches[0].start.slice(0, 10);
    if (matches.length > 1)
      return {
        text: tr("Which date would you prefer?", "Kaunsi tareekh?"),
        slots: ctx.options.map((s) => ({ ...s, label: "Available" })),
      };
  }
  if (/more|aur time|other times/i.test(message) && ctx.options?.length)
    ctx.offset = (ctx.offset ?? 0) + 3;
  else ctx.offset = 0;
  if (
    r.time ||
    r.same ||
    r.direction ||
    r.earliest ||
    r.latest ||
    r.finish ||
    r.period
  ) {
    if (ctx.action === "AVAILABILITY" && r.time && r.intent !== "AVAILABILITY")
      ctx.action = "BOOK";
    if (r.same && old) p.at = minute(old.start);
    for (const [key, raw] of [
      ["at", r.time],
      ["min", r.earliest],
      ["max", r.latest],
      ["finish", r.finish],
    ] as const) {
      if (!raw) continue;
      const value = readTime(raw, d);
      if (value < 0)
        return {
          text: tr(
            "Please enter a valid time with AM or PM.",
            "Sahi waqt AM ya PM ke saath likhein.",
          ),
        };
      p[key] = value;
    }
    if (r.period) p.period = r.period;
    if (r.direction) {
      const pivot =
        p.at ??
        (old
          ? minute(old.start)
          : ctx.options?.length
            ? minute(ctx.options[0].start)
            : undefined);
      if (pivot != null) {
        if (r.direction === "later") {
          p.after = pivot;
          delete p.before;
        } else {
          p.before = pivot;
          delete p.after;
        }
        p.at = pivot;
      }
    }
  }
  if (!ctx.date && old && (r.time || r.direction))
    ctx.date = old.start.slice(0, 10);
  if (!ctx.date || !validDate(ctx.date)) {
    const invalid = !!ctx.date;
    delete ctx.date;
    return {
      text:
        (invalid
          ? tr("That date is invalid. ", "Yeh tareekh sahi nahi hai. ")
          : "") +
        d.name +
        " · " +
        tr("Which day works for you?", "Kis din ka waqt chahiye?"),
      days: true,
    };
  }
  if (old && p.at === undefined && !r.period && !r.earliest && !r.latest)
    p.at = minute(old.start);
  if (r.direction && !r.time) delete p.at;
  return availability(t, d, old);
}
export async function chat(user: string, input: RequestData, step: Step) {
  const answer = decision(input.message);
  step(
    answer ? "Checking your pending request…" : "Understanding your request…",
  );
  const before: Context = (
    await pool().query("SELECT context FROM users WHERE id=$1", [user])
  ).rows[0].context;
  const parsed =
    answer || input.visit || input.option
      ? { intent: localIntent(input.message, before), failed: false }
      : await interpret(input.message, before);
  return transaction(async (db) => {
    const row = await db.query(
      "SELECT context FROM users WHERE id=$1 FOR UPDATE",
      [user],
    );
    const revision = (
      await db.query(
        "SELECT id FROM messages WHERE user_id=$1 ORDER BY id DESC LIMIT 1",
        [user],
      )
    ).rows[0]?.id;
    if (
      parsed.intent.intent !== "EMERGENCY" &&
      (revision ?? "") !== (input.revision ?? "")
    )
      throw new Stale();
    const t: Turn = {
      user,
      db,
      step,
      ctx: row.rows[0].context,
      docs: await doctors(db),
    };
    const pending: Proposal | undefined = (
      await db.query(
        "SELECT proposal FROM pending_actions WHERE user_id=$1 AND status='pending' AND expires_at>clock_timestamp() FOR UPDATE",
        [user],
      )
    ).rows[0]?.proposal;
    if (answer && input.proposal && input.proposal !== pending?.id)
      throw new Stale();
    await db.query(
      "UPDATE pending_actions SET status='closed' WHERE user_id=$1 AND status='pending'",
      [user],
    );
    let reply: Reply;
    if (answer === "yes") {
      if (pending && input.proposal === pending.id)
        reply = await confirm(t, pending);
      else
        reply = {
          text: say(
            t,
            "There’s no current proposal. What would you like to confirm?",
            "Koi tajweez baqi nahi. Kya confirm karna hai?",
          ),
        };
    } else if (answer === "no") {
      t.ctx.urdu = parsed.intent.urdu || t.ctx.urdu;
      clear(t);
      reply = {
        text: say(
          t,
          "No changes made. Your appointments are unchanged.",
          "Theek hai. Aap ki appointment mein koi tabdeeli nahi hui.",
        ),
      };
    } else reply = await route(t, input, parsed.intent);
    reply.urdu = t.ctx.urdu;
    if (parsed.failed)
      reply.text =
        say(
          t,
          "AI unavailable. Using local scheduling. ",
          "AI filhaal band hai. Local scheduling istemal ho rahi hai. ",
        ) + reply.text;
    await db.query(
      "INSERT INTO messages(user_id,role,body) VALUES ($1,'user',$2),($1,'assistant',$3)",
      [user, { text: input.message }, reply],
    );
    await db.query("UPDATE users SET context=$2 WHERE id=$1", [user, t.ctx]);
  });
}
