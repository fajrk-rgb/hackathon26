import { isValid, parseISO, format } from "date-fns";
import { day, hm, minute, plus, type Doctor, type Slot } from "./model";
export const clock = () =>
  (process.env.CLINIC_TODAY || "2026-12-15") +
  "T" +
  (process.env.CLINIC_TIME || "09:00");
export const today = () => clock().slice(0, 10);
export function validDate(date: string) {
  return /^\d{4}-\d\d-\d\d$/.test(date) && isValid(parseISO(date));
}
const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
export const datePattern =
  /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,? \d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?|(?:the )?day after tomorrow|today|aaj|aj|tomorrow|kal|parso[nm]?|yesterday|(?:next |this |aglay |agle )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|jumma|juma|peer|mangal|budh|jumerat|hafta|itwar)|in \d+ days?)\b/gi;
export function resolveDate(input: string, base = today()) {
  const s = input.toLowerCase().trim().replace(/^the /, "");
  if (/^(today|aaj|aj)$/.test(s)) return base;
  if (/^(tomorrow|kal)$/.test(s)) return plus(base, 1);
  if (/^(day after tomorrow|parso[nm]?)$/.test(s)) return plus(base, 2);
  if (s === "yesterday") return plus(base, -1);
  if (/^in \d+ days?/.test(s))
    return plus(base, Math.min(3650, Number(s.split(" ")[1])));
  const w = s.split(" ").at(-1)!;
  let index = weekdays.findIndex((x) => x === w || x.slice(0, 3) === w);
  if (index < 0)
    index = [
      "itwar",
      "peer",
      "mangal",
      "budh",
      "jumerat",
      "jumma",
      "hafta",
    ].indexOf(w);
  if (w === "juma") index = 5;
  if (index >= 0) {
    const current = parseISO(base).getDay();
    const delta = /^(next |agl)/.test(s)
      ? 7 + ((index + 6) % 7) - ((current + 6) % 7)
      : (index - current + 7) % 7;
    return plus(base, delta);
  }
  const nums = s.match(/\d+/g)?.map(Number) ?? [];
  const m = months.findIndex((x) => s.includes(x));
  const [year, month, date] = /^\d{4}-/.test(s)
    ? nums
    : [
        nums[m < 0 ? 2 : 1] ?? Number(base.slice(0, 4)),
        m < 0 ? nums[1] : m + 1,
        nums[0],
      ];
  const result = [year, month, date]
    .map((x) => String(x).padStart(2, "0"))
    .join("-");
  return validDate(result) ? result : "invalid";
}
export function issue(d: Doctor, start: string) {
  const date = start.slice(0, 10),
    min = minute(start);
  if (!validDate(date) || !/T([01]\d|2[0-3]):[0-5]\d$/.test(start))
    return "invalid";
  if (start <= clock()) return "past";
  const weekday = parseISO(date).getDay();
  if (!weekday || weekday === 6) return "weekend";
  if (!d.days.includes(weekday)) return "off";
  if (min % 30) return "interval";
  if (min < d.opens || min + 30 > d.closes) return "hours";
}
export function slots(d: Doctor, date: string) {
  return Array.from(
    { length: (d.closes - d.opens) / 30 },
    (_, i) => date + "T" + hm(d.opens + 30 * i),
  ).filter((s) => !issue(d, s));
}
export type Preferences = {
  after?: number;
  before?: number;
  min?: number;
  max?: number;
  finish?: number;
  at?: number;
  period?: "morning" | "afternoon" | "evening";
};
export function fits(t: number, p: Preferences) {
  return (
    t > (p.after ?? -1) &&
    t < (p.before ?? 1440) &&
    t >= (p.min ?? 0) &&
    t <= (p.max ?? 1439) &&
    t + 30 <= (p.finish ?? 1440)
  );
}
export function rank(
  d: Doctor,
  date: string,
  busy: Set<string>,
  p: Preferences,
  urdu = false,
) {
  const options: (Slot & { score: number; label: string })[] = [];
  const base = date < today() ? today() : date;
  for (let i = 0; i < 15; i++) {
    const current = plus(base, i);
    for (const start of slots(d, current)) {
      const t = minute(start);
      if (busy.has(start) || !fits(t, p)) continue;
      const delta = t - (p.at ?? p.before ?? p.after ?? d.opens);
      const soft =
        (p.period === "morning" && t >= 720) ||
        (p.period === "afternoon" && t < 720) ||
        (p.period === "evening" && t < 960);
      const label =
        current !== date
          ? urdu
            ? "Agla din"
            : "Next available day"
          : p.at == null
            ? urdu
              ? "Khaali waqt"
              : "Available"
            : delta === 0
              ? urdu
                ? "Aap ka waqt"
                : "Requested time"
              : Math.abs(delta) +
                (urdu
                  ? delta > 0
                    ? " min baad"
                    : " min pehle"
                  : delta > 0
                    ? " min later"
                    : " min earlier");
      options.push({
        doctor: d.id,
        start,
        label,
        score:
          i * 1440 + Math.abs(delta) + (delta < 0 ? 1 : 0) + (soft ? 240 : 0),
      });
    }
  }
  return options
    .sort((a, b) => a.score - b.score)
    .map(({ doctor, start, label }) => ({ doctor, start, label }));
}
export function readTime(value: string, d: Doctor) {
  const m = value
    .toLowerCase()
    .trim()
    .match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);
  if (
    !m ||
    +m[1] > 23 ||
    +(m[2] || 0) > 59 ||
    (m[3] && (+m[1] > 12 || +m[1] < 1))
  )
    return -1;
  let h = +m[1];
  if (m[3]) h = (h % 12) + (m[3] === "pm" ? 12 : 0);
  else if (
    h > 0 &&
    h < 12 &&
    Math.abs(h * 60 + 720 - d.opens) < Math.abs(h * 60 - d.opens)
  )
    h += 12;
  return h * 60 + Number(m[2] || 0);
}
export const dateName = (date: string) =>
  validDate(date) ? day(date) : "that date";
export const weekday = (date: string) => format(parseISO(date), "EEEE");
