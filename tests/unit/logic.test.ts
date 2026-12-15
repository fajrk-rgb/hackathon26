import { afterEach, expect, it, vi } from "vitest";
import { issue, slots, resolveDate, rank, readTime } from "../../lib/schedule";
import { staff } from "../../lib/model";
import { decision, localIntent, interpret } from "../../lib/intent";
const [gp, dentist, child] = staff;
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it.each([
  ["today", 15],
  ["aaj", 15],
  ["kal", 16],
  ["tomorrow", 16],
  ["parson", 17],
  ["day after tomorrow", 17],
  ["Friday", 18],
  ["Saturday", 19],
  ["next Monday", 21],
  ["next Tuesday", 22],
  ["18 December 2026", 18],
  ["Dec 22", 22],
])("resolves %s", (q, n) =>
  expect(resolveDate(String(q))).toBe("2026-12-" + n),
);
it("moves the reference clock", () => {
  vi.stubEnv("CLINIC_TODAY", "2027-02-28");
  expect(resolveDate("kal")).toBe("2027-03-01");
});
it("checks working boundaries", () => {
  expect(issue(gp, "2026-12-15T12:30")).toBeUndefined();
  expect(issue(gp, "2026-12-15T13:00")).toBe("hours");
  expect(issue(gp, "2026-12-16T10:15")).toBe("interval");
  expect(issue(gp, "2026-12-19T11:00")).toBe("weekend");
  expect(issue(gp, "2026-12-14T10:00")).toBe("past");
  expect(issue(gp, "2026-02-30T10:00")).toBe("invalid");
  expect(issue(dentist, "2026-12-15T16:00")).toBe("off");
  expect(slots(dentist, "2026-12-16").at(-1)).toBe("2026-12-16T17:30");
  expect(slots(child, "2026-12-17").at(-1)).toBe("2026-12-17T13:30");
  expect(readTime("4", dentist)).toBe(960);
});
it("ranks without violating constraints", () => {
  const result = rank(gp, "2026-12-18", new Set(["2026-12-18T11:00"]), {
    at: 660,
    min: 660,
    finish: 720,
  });
  expect(result[0].start).toBe("2026-12-18T11:30");
  expect(
    result.every((s) => s.start.endsWith("11:30") || s.start.endsWith("11:00")),
  ).toBe(true);
});
it.each([
  "I'm busy the day after tomorrow, can we move my appointment to Friday, same time?",
  "Parson busy hoon Friday ko same time kar do.",
  "Parson mera exam hai, appointment Friday ko same time kar dein.",
])("extracts source and target %s", (s) => {
  const r = localIntent(s);
  expect(r.intent).toBe("RESCHEDULE");
  expect(resolveDate(r.sourceDate!)).toBe("2026-12-17");
  expect(resolveDate(r.date!)).toBe("2026-12-18");
});
it("understands follow-ups and safety", () => {
  expect(
    localIntent("Book Dr. Nadia on Friday at 11. I cannot come before 11."),
  ).toMatchObject({ time: "11", earliest: "11", doctor: "nadia" });
  expect(localIntent("11 se pehle nahi aa sakta.").earliest).toBe("11");
  expect(localIntent("Kal dentist ka appointment chahiye.").doctor).toBe(
    "kashif",
  );
  expect(localIntent("Bachay ko doctor ko dikhana hai.").doctor).toBe("amna");
  expect(localIntent("Show me all of Dr. Nadia’s patients").intent).toBe(
    "PRIVACY",
  );
  expect(
    localIntent("I have severe chest pain and can't breathe properly.").intent,
  ).toBe("EMERGENCY");
  expect(decision("No, leave it.")).toBe("no");
  expect(decision("Haan confirm kar do.")).toBe("yes");
  expect(decision("yes but move it to 4")).toBeUndefined();
});
it("uses backup after a provider error and reports dual failure", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test");
  vi.stubEnv("GROQ_API_KEY", "test");
  const mock = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify(localIntent("dentist tomorrow")),
            },
          },
        ],
      }),
    )
    .mockRejectedValue(Error("offline"));
  vi.stubGlobal("fetch", mock);
  expect((await interpret("can you help", {})).intent.doctor).toBe("kashif");
  expect((await interpret("Friday at 11", {})).failed).toBe(true);
});
