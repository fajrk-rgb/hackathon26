import { addDays, format, parseISO } from "date-fns";
export type Doctor = {
  id: string;
  name: string;
  specialty: string;
  days: number[];
  opens: number;
  closes: number;
};
export const staff: Doctor[] = [
  {
    id: "nadia",
    name: "Dr. Nadia Rehman",
    specialty: "General Physician",
    days: [1, 2, 3, 4, 5],
    opens: 600,
    closes: 780,
  },
  {
    id: "kashif",
    name: "Dr. Kashif Mir",
    specialty: "Dentist",
    days: [1, 3, 5],
    opens: 900,
    closes: 1080,
  },
  {
    id: "amna",
    name: "Dr. Amna Farooq",
    specialty: "Paediatrician",
    days: [2, 4],
    opens: 660,
    closes: 840,
  },
];
export const accounts = {
  bilal: "Bilal Hassan",
  usama: "Usama Tariq",
  rabia: "Rabia Anwar",
  hira: "Hira Siddiqui",
  reception: "Reception",
};
export type Slot = { doctor: string; start: string };
export type Visit = Slot & {
  id: string;
  patient: string;
  status: "BOOKED" | "CANCELLED";
  version: number;
  updated: string;
  reason: string | null;
};
export type Action = "BOOK" | "RESCHEDULE" | "CANCEL";
export type Proposal = {
  id: string;
  action: Action;
  original?: Visit;
  target?: Slot;
};
export type Reply = {
  text: string;
  slots?: (Slot & { label: string })[];
  doctors?: boolean;
  choices?: Visit[];
  proposal?: Proposal;
  kind?: "success" | "alert" | "conflict";
  more?: boolean;
  urdu?: boolean;
  days?: boolean;
};
export type Message = Reply & { id: string; role: "assistant" | "user" };
export type User = { id: string; name: string; role: "PATIENT" | "RECEPTION" };
export type Change = {
  id: string;
  patient: string;
  doctor: string;
  action: Action;
  before: string | null;
  after: string | null;
  created: string;
};
export type Snapshot = {
  user: User;
  clock: string;
  zone: string;
  visits: Visit[];
  doctors: Doctor[];
  messages: Message[];
  pending: string | null;
  changes: Change[];
  available: number;
  refreshed: string;
  ai: boolean;
};
export type RequestData = {
  message: string;
  proposal?: string;
  visit?: string;
  option?: number;
  revision?: string;
};
export function day(date: string, pattern = "EEEE, d MMMM yyyy") {
  return format(parseISO(date.slice(0, 10)), pattern);
}
export function plus(date: string, n: number) {
  return format(addDays(parseISO(date.slice(0, 10)), n), "yyyy-MM-dd");
}
export function minute(start: string) {
  return Number(start.slice(11, 13)) * 60 + Number(start.slice(14, 16));
}
export function hm(min: number) {
  return [Math.floor(min / 60), min % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function time(min: number) {
  return (
    (Math.floor(min / 60) % 12 || 12) +
    ":" +
    hm(min).slice(-2) +
    (min >= 720 ? " PM" : " AM")
  );
}
export function range(start: string) {
  return time(minute(start)) + " – " + time(minute(start) + 30);
}
export function when(start: string) {
  return day(start) + " · " + range(start);
}
export function hours(d: Doctor) {
  return (
    (d.days.length === 5
      ? "Monday to Friday"
      : d.days.length === 3
        ? "Monday, Wednesday and Friday"
        : "Tuesday and Thursday") +
    " · " +
    time(d.opens) +
    " – " +
    time(d.closes)
  );
}
