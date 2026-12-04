import type { RichText } from "./richtext";

export const PROGRESS = ["Scheduled", "In choreography", "Cleaning", "Done", "Waiting"] as const;
export type Progress = (typeof PROGRESS)[number];

export const CONTRACT = ["Sent", "Signed"] as const;
export type Contract = (typeof CONTRACT)[number];

export const PAYMENT = ["Unpaid", "Partial paid", "Paid"] as const;
export type Payment = (typeof PAYMENT)[number];

export const PAYMENT_METHOD = ["Venmo", "Cash", "Check", "Zelle", "Card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHOD)[number];

export type DanceType = "Solo" | "Duo" | "Trio" | "Group";

export interface Dance {
  id: string;
  name: string;
  choreographerId: string | null;
  dancerIds: string[];
  progress: Progress;
  dueDate: string | null;
  notes: RichText;
  songTitle: string;
  costume: RichText;
  contract: Contract | null;
  contractDate: string | null;
  payment: Payment | null;
  amountPaid: number | null;
  paymentMethod: PaymentMethod | null;
  songName: string | null;
  /** A shared Dropbox link for the dance, such as a folder of videos or music edits. */
  dropboxUrl: string | null;
}

export type DanceInput = Omit<Dance, "id" | "songName">;

export const LEVELS = ["Beginner", "Intermediate", "Advanced", "Pre-professional"] as const;
export type Level = (typeof LEVELS)[number];

export const STUDENT_STATUS = ["active", "waitlist", "paused", "past"] as const;
/** How a student wants their confirmation and Zoom link sent. */
export const CONTACT_PREFS = ["email", "text", "both"] as const;
export type ContactPref = (typeof CONTACT_PREFS)[number];
export const CONTACT_LABEL: Record<ContactPref, string> = { email: "Email", text: "Text", both: "Both" };
/** How fast you usually confirm, shown on the booking page. */
export const CONFIRM_WITHIN = ["hours", "day", "2days"] as const;
export type ConfirmWithin = (typeof CONFIRM_WITHIN)[number];
export const CONFIRM_LABEL: Record<ConfirmWithin, string> = {
  hours: "Usually confirms within a few hours",
  day: "Usually confirms within a day",
  "2days": "Usually confirms within 2 days",
};
export type StudentStatus = (typeof STUDENT_STATUS)[number];

export interface Dancer {
  id: string;
  name: string;
  birthdate: string | null;
  /** Set by hand when the birthdate isn't known. Ignored when there is a birthdate. */
  age: number | null;
  /** A private lesson student. The fields below only matter for students. */
  isStudent: boolean;
  email: string | null;
  parentName: string | null;
  phone: string | null;
  /** How they want the confirmation and Zoom link sent. */
  contactPref: ContactPref | null;
  /** An IANA time zone, such as America/Los_Angeles. */
  timeZone: string | null;
  level: Level | null;
  wantsToWorkOn: string;
  healthNotes: string;
  studentStatus: StudentStatus;
  /** Your own notes, such as where they asked about lessons and when you reached out. */
  studentNotes: string;
}

export type DancerInput = Omit<Dancer, "id">;

export interface Choreographer {
  id: string;
  name: string;
}

export type ChoreographerInput = Omit<Choreographer, "id">;

/** A short combo taught in a class: a name, a date, an optional song and notes. */
export interface Combo {
  id: string;
  name: string;
  date: string | null;
  classId: string | null;
  songTitle: string;
  notes: string;
  songName: string | null;
  /** Spots in the song to jump to, in seconds, earliest first. */
  songMarks: number[];
}

export type ComboInput = Omit<Combo, "id" | "songName">;

export interface ClassItem {
  id: string;
  name: string;
}

export type ClassInput = Omit<ClassItem, "id">;

export const LESSON_STATUS = ["requested", "scheduled", "done", "cancelled", "no_show"] as const;
export type LessonStatus = (typeof LESSON_STATUS)[number];

/** Quick picks for lesson lengths. Any length from 10 minutes to 4 hours works. */
export const LESSON_LENGTHS = [30, 45, 60] as const;
export const MIN_LESSON = 10;
export const MAX_LESSON = 240;
/** Up to this many lengths can be offered on the booking page. */
export const MAX_LENGTHS = 8;
export const isLessonLength = (n: number) => Number.isInteger(n) && n >= MIN_LESSON && n <= MAX_LESSON;

/** Private lessons are paid by these; solos also take checks. */
export const LESSON_PAYMENT = ["Venmo", "Zelle", "Cash", "Card"] as const;
export type LessonPayment = (typeof LESSON_PAYMENT)[number];

/** A one on one Zoom lesson with a private student. */
export interface Lesson {
  id: string;
  dancerId: string;
  /** ISO time with offset. */
  startsAt: string;
  lengthMin: number;
  zoomUrl: string | null;
  status: LessonStatus;
  /** What we worked on. */
  notes: string;
  /** The stretch plan for home. */
  homePlan: string;
  videoUrl: string | null;
  paid: boolean;
  paymentMethod: LessonPayment | null;
  /** Booked from the public page, or added by hand. */
  source: "manual" | "booking";
  /** What the student wrote when they asked for the lesson. */
  requestNote: string;
}

export type LessonInput = Omit<Lesson, "id" | "source" | "requestNote">;

/** One block of open hours, in the teacher's time zone. Day 0 is Sunday. */
export interface OpenHours {
  day: number;
  start: string;
  end: string;
}

export interface LessonSettings {
  timeZone: string;
  defaultZoomUrl: string | null;
  /** The public page is /book/<bookingSlug>. */
  bookingSlug: string | null;
  bookingOpen: boolean;
  weeklyHours: OpenHours[];
  lengths: number[];
  bufferMin: number;
  bookAheadDays: number;
  minNoticeHours: number;
  /** The booking page's title and description. Null shows the default text. */
  bookingTitle: string | null;
  bookingDescription: string | null;
  /** A small photo for the booking page, as a data: link. */
  photo: string | null;
  /** Whole-dollar price for each length, keyed by minutes. A missing length shows no price. */
  prices: Record<string, number>;
  /** Venmo username, without the @. */
  venmo: string | null;
  paymentNote: string | null;
  confirmWithin: ConfirmWithin | null;
}

export const DEFAULT_LESSON_SETTINGS: LessonSettings = {
  timeZone: "America/New_York",
  defaultZoomUrl: null,
  bookingSlug: null,
  bookingOpen: false,
  weeklyHours: [],
  lengths: [30, 45, 60],
  bufferMin: 15,
  bookAheadDays: 28,
  minNoticeHours: 24,
  bookingTitle: null,
  bookingDescription: null,
  photo: null,
  prices: {},
  venmo: null,
  paymentNote: null,
  confirmWithin: "day",
};

export const SECTION_KEYS = ["dances", "combos", "lessons"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

/** Which sections someone uses, and the order they show in. All can be off; Home always stays. */
export interface Settings {
  dances: boolean;
  combos: boolean;
  /** Private lessons, off until turned on in Settings. */
  lessons: boolean;
  /** Show tempoh due dates next to calendar events on Home. */
  calendarDue: boolean;
  /** The order of the sections in the top bar and on Home. */
  order: SectionKey[];
}

export const DEFAULT_SETTINGS: Settings = {
  dances: true,
  combos: true,
  lessons: false,
  calendarDue: true,
  order: ["dances", "combos", "lessons"],
};

/** A saved order with any missing sections added at the end, so new sections always show up. */
export function sectionOrder(order: readonly unknown[] | undefined): SectionKey[] {
  const known = (order ?? []).filter((k, i, all): k is SectionKey => (SECTION_KEYS as readonly unknown[]).includes(k) && all.indexOf(k) === i);
  return [...known, ...SECTION_KEYS.filter((k) => !known.includes(k))];
}

/** The signed-in person. Email and sign-in methods are empty in the demo. */
export interface Who {
  name: string | null;
  workspace: string | null;
  email: string | null;
  /** How they can sign in, such as ["google"] or ["email", "google"]. */
  signIn: string[];
}

export interface AppData {
  mode: "account" | "demo";
  who: Who;
  settings: Settings;
  dances: Dance[];
  dancers: Dancer[];
  choreographers: Choreographer[];
  combos: Combo[];
  classes: ClassItem[];
  lessons: Lesson[];
  lessonSettings: LessonSettings;
}
