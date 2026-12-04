import {
  CONTRACT,
  PAYMENT,
  PAYMENT_METHOD,
  PROGRESS,
  type ChoreographerInput,
  type ClassInput,
  type ComboInput,
  type Settings,
  type DanceInput,
  type DancerInput,
  CONFIRM_WITHIN,
  CONTACT_PREFS,
  MAX_LENGTHS,
  isLessonLength,
  LESSON_PAYMENT,
  LESSON_STATUS,
  LEVELS,
  STUDENT_STATUS,
  type LessonInput,
  type LessonSettings,
  type OpenHours,
  sectionOrder,
} from "./types";
import { isTimeZone } from "./tz";
import { sanitize } from "./richtext";

type Body = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const dateOrNull = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const moneyOrNull = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  (allowed as readonly unknown[]).includes(v) ? (v as T) : null;

function requireName(body: Body) {
  const name = str(body.name);
  if (!name) throw new Error("A name is required");
  return name;
}

export function parseDance(body: Body): DanceInput {
  const dancerIds = Array.isArray(body.dancerIds) ? body.dancerIds.filter((x): x is string => typeof x === "string") : [];
  const solo = dancerIds.length === 1;
  return {
    name: requireName(body),
    choreographerId: str(body.choreographerId) || null,
    dancerIds,
    progress: oneOf(body.progress, PROGRESS) ?? "Scheduled",
    dueDate: dateOrNull(body.dueDate),
    notes: sanitize(body.notes),
    songTitle: str(body.songTitle),
    costume: sanitize(body.costume),
    // Contract and payment details only apply to solos.
    contract: solo ? oneOf(body.contract, CONTRACT) : null,
    contractDate: solo ? dateOrNull(body.contractDate) : null,
    payment: solo ? oneOf(body.payment, PAYMENT) : null,
    amountPaid: solo ? moneyOrNull(body.amountPaid) : null,
    paymentMethod: solo ? oneOf(body.paymentMethod, PAYMENT_METHOD) : null,
    dropboxUrl: dropboxUrl(body.dropboxUrl),
  };
}

/** A Dropbox share link, or null when the box is empty. Anything else is turned away. */
function dropboxUrl(value: unknown): string | null {
  const raw = str(value);
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error("That Dropbox link doesn't look right. Copy it again from Dropbox's Share button.");
  }
  const host = url.hostname.toLowerCase();
  if (!(host === "dropbox.com" || host.endsWith(".dropbox.com") || host === "db.tt")) {
    throw new Error("Paste a Dropbox link, from Dropbox's Share button.");
  }
  url.protocol = "https:";
  return url.toString().slice(0, 2000);
}

const textOrNull = (v: unknown, max = 200) => str(v).slice(0, max) || null;
const longText = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function emailOrNull(v: unknown): string | null {
  const email = str(v).toLowerCase().slice(0, 320);
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email doesn't look right");
  return email;
}

/** A web link, or null when empty. Adds https:// when it's left off. */
export function linkOrNull(v: unknown, what = "link"): string | null {
  const raw = str(v);
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    return url.toString().slice(0, 2000);
  } catch {
    throw new Error(`That ${what} doesn't look right`);
  }
}

export function parseDancer(body: Body): DancerInput {
  const birthdate = dateOrNull(body.birthdate);
  const age = moneyOrNull(body.age);
  const zone = str(body.timeZone);
  // A birthdate wins; otherwise keep a whole-number age between 1 and 99.
  return {
    name: requireName(body),
    birthdate,
    age: birthdate || age === null ? null : Math.min(99, Math.max(1, Math.round(age))),
    isStudent: body.isStudent === true,
    email: emailOrNull(body.email),
    parentName: textOrNull(body.parentName),
    phone: textOrNull(body.phone, 40),
    contactPref: oneOf(body.contactPref, CONTACT_PREFS),
    timeZone: zone && isTimeZone(zone) ? zone : null,
    level: oneOf(body.level, LEVELS),
    wantsToWorkOn: longText(body.wantsToWorkOn, 2000),
    healthNotes: longText(body.healthNotes, 2000),
    studentStatus: oneOf(body.studentStatus, STUDENT_STATUS) ?? "active",
    studentNotes: longText(body.studentNotes, 4000),
  };
}

export function parseLesson(body: Body): LessonInput {
  const dancerId = str(body.dancerId);
  if (!dancerId) throw new Error("Pick a student");
  const start = new Date(str(body.startsAt));
  if (Number.isNaN(start.getTime())) throw new Error("Pick a date and time");
  const lengthMin = Number(body.lengthMin);
  if (!isLessonLength(lengthMin)) throw new Error("Pick a length from 10 minutes to 4 hours");
  return {
    dancerId,
    startsAt: start.toISOString(),
    lengthMin,
    zoomUrl: linkOrNull(body.zoomUrl, "Zoom link"),
    status: oneOf(body.status, LESSON_STATUS) ?? "scheduled",
    notes: longText(body.notes),
    homePlan: longText(body.homePlan),
    videoUrl: linkOrNull(body.videoUrl, "recording link"),
    paid: body.paid === true,
    paymentMethod: oneOf(body.paymentMethod, LESSON_PAYMENT),
  };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseLessonSettings(body: Body): LessonSettings {
  const zone = str(body.timeZone);
  if (!isTimeZone(zone)) throw new Error("Pick your time zone");
  const slug = str(body.bookingSlug).toLowerCase();
  if (slug && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) {
    throw new Error("Your link can use 3 to 40 lowercase letters, numbers and dashes");
  }
  const hours: OpenHours[] = (Array.isArray(body.weeklyHours) ? body.weeklyHours : [])
    .filter((h): h is OpenHours => {
      const o = h as OpenHours;
      return Number.isInteger(o?.day) && o.day >= 0 && o.day <= 6 && TIME.test(o.start) && TIME.test(o.end) && o.start < o.end;
    })
    .map((h) => ({ day: h.day, start: h.start, end: h.end }))
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .slice(0, 50);
  const lengths = (Array.isArray(body.lengths) ? body.lengths : [])
    .map(Number)
    .filter(isLessonLength);
  if (lengths.length === 0) throw new Error("Offer at least one lesson length");
  if (new Set(lengths).size > MAX_LENGTHS) throw new Error(`Offer up to ${MAX_LENGTHS} lesson lengths`);
  const words = (v: unknown, max: number, what: string) => {
    const t = str(v).replace(/\s+/g, " ").trim();
    if (t.length > max) throw new Error(`Keep your ${what} to ${max} characters`);
    return t || null;
  };
  const int = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const open = body.bookingOpen === true;
  if (open && !slug) throw new Error("Pick a name for your booking link first");
  return {
    timeZone: zone,
    defaultZoomUrl: linkOrNull(body.defaultZoomUrl, "Zoom link"),
    bookingSlug: slug || null,
    bookingOpen: open,
    weeklyHours: hours,
    lengths: [...new Set(lengths)].sort((a, b) => a - b),
    bufferMin: int(body.bufferMin, 0, 120, 15),
    bookAheadDays: int(body.bookAheadDays, 1, 120, 28),
    minNoticeHours: int(body.minNoticeHours, 0, 168, 24),
    bookingTitle: words(body.bookingTitle, 80, "title"),
    bookingDescription: words(body.bookingDescription, 500, "description"),
    photo: photoOrNull(body.photo),
    prices: pricesFor(body.prices, lengths),
    venmo: venmoOrNull(body.venmo),
    paymentNote: words(body.paymentNote, 300, "payment note"),
    confirmWithin: oneOf(body.confirmWithin, CONFIRM_WITHIN),
  };
}

export function parseChoreographer(body: Body): ChoreographerInput {
  return { name: requireName(body) };
}

export function parseCombo(body: Body): ComboInput {
  return {
    name: requireName(body),
    date: dateOrNull(body.date),
    classId: str(body.classId) || null,
    songTitle: str(body.songTitle),
    notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 4000) : "",
    songMarks: songMarks(body.songMarks),
  };
}

/** Saved spots in a song: up to 30, in tenths of a second, earliest first, no repeats. */
function songMarks(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const times = value
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 3 * 60 * 60)
    .map((v) => Math.round(v * 10) / 10);
  return [...new Set(times)].sort((a, b) => a - b).slice(0, 30);
}

export function parseClass(body: Body): ClassInput {
  return { name: requireName(body) };
}

export function parseSettings(body: Body): Settings {
  const settings = {
    dances: body.dances !== false,
    combos: body.combos !== false,
    lessons: body.lessons === true,
    calendarDue: body.calendarDue !== false,
    order: sectionOrder(Array.isArray(body.order) ? body.order : []),
  };
  return settings;
}

/** A small photo saved as a data: link. The browser shrinks it before sending. */
function photoOrNull(v: unknown) {
  const p = str(v);
  if (!p) return null;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p)) throw new Error("That photo didn't work. Try a JPEG or PNG.");
  if (p.length > 200000) throw new Error("That photo is too big. Try a smaller one.");
  return p;
}

/** Whole-dollar prices for the lengths you offer. Empty means no price shown. */
function pricesFor(v: unknown, lengths: number[]) {
  const raw = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const out: Record<string, number> = {};
  for (const m of lengths) {
    const val = raw[String(m)];
    if (val === null || val === undefined || val === "") continue;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0 || n > 10000) throw new Error(`Check the price for ${m} min`);
    out[String(m)] = Math.round(n);
  }
  return out;
}

function venmoOrNull(v: unknown) {
  const u = str(v).replace(/^@/, "");
  if (!u) return null;
  if (!/^[A-Za-z0-9_-]{1,30}$/.test(u)) throw new Error("A Venmo username uses letters, numbers, dashes and underscores");
  return u;
}
