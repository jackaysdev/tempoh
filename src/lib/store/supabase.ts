import { playableUrl, removeBlob } from "../blob";
import type { RichText } from "../richtext";
import type { SignedInUser } from "../supabase";
import {
  DEFAULT_SETTINGS,
  type Choreographer,
  type ClassItem,
  type Combo,
  type ComboInput,
  type Dance,
  type DanceInput,
  type Dancer,
  type DancerInput,
  type Lesson,
  type LessonInput,
  type LessonSettings,
  type Settings,
  DEFAULT_LESSON_SETTINGS,
  sectionOrder,
} from "../types";
import type { Store } from "./types";

// Rows as Supabase returns them (see supabase/schema.sql).
interface DanceRow {
  id: string;
  name: string;
  choreographer_id: string | null;
  progress: Dance["progress"];
  due_date: string | null;
  notes: RichText | null;
  costume: RichText | null;
  song_title: string;
  contract: Dance["contract"];
  contract_date: string | null;
  payment: Dance["payment"];
  amount_paid: number | string | null;
  payment_method: Dance["paymentMethod"];
  song_name: string | null;
  dropbox_url: string | null;
}
export interface DancerRow {
  id: string;
  name: string;
  birthdate: string | null;
  age: number | null;
  is_student: boolean;
  email: string | null;
  parent_name: string | null;
  contact_pref: Dancer["contactPref"];
  phone: string | null;
  time_zone: string | null;
  level: Dancer["level"];
  wants_to_work_on: string;
  health_notes: string;
  student_status: Dancer["studentStatus"];
  student_notes: string;
}
export interface LessonRow {
  id: string;
  dancer_id: string;
  starts_at: string;
  length_min: number;
  zoom_url: string | null;
  status: Lesson["status"];
  notes: string;
  home_plan: string;
  video_url: string | null;
  paid: boolean;
  payment_method: Lesson["paymentMethod"];
  source: Lesson["source"];
  request_note: string;
}
interface LessonSettingsRow {
  time_zone: string;
  default_zoom_url: string | null;
  booking_slug: string | null;
  booking_open: boolean;
  weekly_hours: LessonSettings["weeklyHours"];
  lengths: number[];
  buffer_min: number;
  book_ahead_days: number;
  min_notice_hours: number;
  booking_title: string | null;
  booking_description: string | null;
  photo: string | null;
  prices: Record<string, number> | null;
  venmo: string | null;
  payment_note: string | null;
  confirm_within: LessonSettings["confirmWithin"];
}
interface ComboRow {
  id: string;
  name: string;
  date: string | null;
  class_id: string | null;
  song_title: string;
  notes: string;
  song_name: string | null;
  song_marks: number[] | null;
}
interface NameRow {
  id: string;
  name: string;
}
interface LinkRow {
  dance_id: string;
  dancer_id: string;
}

const DANCE_COLUMNS =
  "id, name, choreographer_id, progress, due_date, notes, costume, song_title, contract, contract_date, payment, amount_paid, payment_method, song_name, dropbox_url";
const COMBO_COLUMNS = "id, name, date, class_id, song_title, notes, song_name, song_marks";

/** Database rules, in words. */
function explain(message: string) {
  if (message.includes("dancers_email_idx")) return "Another student already has that email.";
  if (message.includes("lessons_no_overlap")) return "That time overlaps another lesson.";
  if (message.includes("lesson_settings_booking_slug_key")) return "Someone else already uses that booking link. Try another name.";
  return message;
}

/** Supabase returns errors instead of throwing, so each call goes through this. */
function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`Couldn't ${what}: ${explain(result.error.message)}`);
  if (result.data === null) throw new Error(`Couldn't ${what}`);
  return result.data;
}

/** Like must, for a lookup that may find nothing. */
function maybe<T>(result: { data: unknown; error: { message: string } | null }, what: string): T | null {
  if (result.error) throw new Error(`Couldn't ${what}: ${result.error.message}`);
  return result.data as T | null;
}

function toDance(row: DanceRow, dancerIds: string[]): Dance {
  return {
    id: row.id,
    name: row.name,
    choreographerId: row.choreographer_id,
    dancerIds,
    progress: row.progress,
    dueDate: row.due_date,
    notes: row.notes ?? [],
    songTitle: row.song_title,
    costume: row.costume ?? [],
    contract: row.contract,
    contractDate: row.contract_date,
    payment: row.payment,
    // Postgres numeric comes back as text.
    amountPaid: row.amount_paid === null ? null : Number(row.amount_paid),
    paymentMethod: row.payment_method,
    songName: row.song_name,
    dropboxUrl: row.dropbox_url,
  };
}

function danceColumns(input: DanceInput) {
  return {
    name: input.name,
    choreographer_id: input.choreographerId,
    progress: input.progress,
    due_date: input.dueDate,
    notes: input.notes,
    costume: input.costume,
    song_title: input.songTitle,
    contract: input.contract,
    contract_date: input.contractDate,
    payment: input.payment,
    amount_paid: input.amountPaid,
    payment_method: input.paymentMethod,
    dropbox_url: input.dropboxUrl,
  };
}

export const DANCER_COLUMNS =
  "id, name, birthdate, age, is_student, email, parent_name, phone, contact_pref, time_zone, level, wants_to_work_on, health_notes, student_status, student_notes";

export const toDancer = (row: DancerRow): Dancer => ({
  id: row.id,
  name: row.name,
  birthdate: row.birthdate,
  age: row.age,
  isStudent: row.is_student,
  email: row.email,
  parentName: row.parent_name,
  contactPref: row.contact_pref ?? null,
  phone: row.phone,
  timeZone: row.time_zone,
  level: row.level,
  wantsToWorkOn: row.wants_to_work_on ?? "",
  healthNotes: row.health_notes ?? "",
  studentStatus: row.student_status ?? "active",
  studentNotes: row.student_notes ?? "",
});

export const dancerColumns = (input: DancerInput) => ({
  name: input.name,
  birthdate: input.birthdate,
  // A set age only counts when there's no birthdate.
  age: input.birthdate ? null : input.age,
  is_student: input.isStudent,
  email: input.email,
  parent_name: input.parentName,
  contact_pref: input.contactPref,
  phone: input.phone,
  time_zone: input.timeZone,
  level: input.level,
  wants_to_work_on: input.wantsToWorkOn,
  health_notes: input.healthNotes,
  student_status: input.studentStatus,
  student_notes: input.studentNotes,
});

export const LESSON_COLUMNS =
  "id, dancer_id, starts_at, length_min, zoom_url, status, notes, home_plan, video_url, paid, payment_method, source, request_note";

export const toLesson = (row: LessonRow): Lesson => ({
  id: row.id,
  dancerId: row.dancer_id,
  startsAt: new Date(row.starts_at).toISOString(),
  lengthMin: row.length_min,
  zoomUrl: row.zoom_url,
  status: row.status,
  notes: row.notes ?? "",
  homePlan: row.home_plan ?? "",
  videoUrl: row.video_url,
  paid: row.paid,
  paymentMethod: row.payment_method,
  source: row.source,
  requestNote: row.request_note ?? "",
});

/** The end time is saved too, so the database can refuse overlapping lessons. */
export const lessonColumns = (input: LessonInput) => ({
  dancer_id: input.dancerId,
  starts_at: input.startsAt,
  length_min: input.lengthMin,
  ends_at: new Date(Date.parse(input.startsAt) + input.lengthMin * 60000).toISOString(),
  zoom_url: input.zoomUrl,
  status: input.status,
  notes: input.notes,
  home_plan: input.homePlan,
  video_url: input.videoUrl,
  paid: input.paid,
  payment_method: input.paymentMethod,
});

export const LESSON_SETTINGS_COLUMNS =
  "time_zone, default_zoom_url, booking_slug, booking_open, weekly_hours, lengths, buffer_min, book_ahead_days, min_notice_hours, booking_title, booking_description, photo, prices, venmo, payment_note, confirm_within";

export const toLessonSettings = (row: LessonSettingsRow | null): LessonSettings =>
  row
    ? {
        timeZone: row.time_zone,
        defaultZoomUrl: row.default_zoom_url,
        bookingSlug: row.booking_slug,
        bookingOpen: row.booking_open,
        weeklyHours: Array.isArray(row.weekly_hours) ? row.weekly_hours : [],
        lengths: row.lengths ?? [30, 45, 60],
        bufferMin: row.buffer_min,
        bookAheadDays: row.book_ahead_days,
        minNoticeHours: row.min_notice_hours,
        bookingTitle: row.booking_title ?? null,
        bookingDescription: row.booking_description ?? null,
        photo: row.photo ?? null,
        prices: row.prices && typeof row.prices === "object" ? row.prices : {},
        venmo: row.venmo ?? null,
        paymentNote: row.payment_note ?? null,
        confirmWithin: row.confirm_within ?? null,
      }
    : { ...DEFAULT_LESSON_SETTINGS };

const toCombo = (row: ComboRow): Combo => ({
  id: row.id,
  name: row.name,
  date: row.date,
  classId: row.class_id,
  songTitle: row.song_title,
  notes: row.notes,
  songName: row.song_name,
  songMarks: Array.isArray(row.song_marks) ? row.song_marks.map(Number) : [],
});

const comboColumns = (input: ComboInput) => ({
  name: input.name,
  date: input.date,
  class_id: input.classId,
  song_title: input.songTitle,
  notes: input.notes,
  song_marks: input.songMarks,
});

const toNamed = (row: NameRow): Choreographer & ClassItem => ({ id: row.id, name: row.name });

/** One account's tempoh data in Supabase. Row level security keeps every query to this account's rows. */
export function createSupabaseStore({ sb, id: userId }: SignedInUser): Store {
  async function dancerIdsFor(danceId: string) {
    const links = must(
      await sb.from("dance_dancers").select("dancer_id").eq("dance_id", danceId).order("position"),
      "load the dancers",
    );
    return links.map((l) => l.dancer_id as string);
  }

  /** Replaces a dance's dancers, keeping the order they were picked in. */
  async function setDancers(danceId: string, dancerIds: string[]) {
    must(await sb.from("dance_dancers").delete().eq("dance_id", danceId).select("dance_id"), "update the dancers");
    const unique = [...new Set(dancerIds)];
    if (unique.length === 0) return;
    must(
      await sb
        .from("dance_dancers")
        .insert(unique.map((dancer_id, position) => ({ dance_id: danceId, dancer_id, position })))
        .select("dance_id"),
      "save the dancers",
    );
  }

  /** Songs belong to a dance or a combo; the song routes pass either id. */
  async function songRow(id: string) {
    for (const table of ["dances", "combos"] as const) {
      const row = maybe<{ song_url: string | null; song_name: string | null }>(await sb.from(table).select("song_url, song_name").eq("id", id).maybeSingle(), "find the song");
      if (row) return { table, url: row.song_url, name: row.song_name };
    }
    throw new Error("That dance or combo is gone");
  }

  async function setSong(id: string, url: string | null, name: string | null) {
    const old = await songRow(id);
    must(
      await sb.from(old.table).update({ song_url: url, song_name: name }).eq("id", id).select("id"),
      "save the song",
    );
    if (old.url !== url) await removeBlob(old);
  }

  async function removeWithSong(table: "dances" | "combos", id: string) {
    const gone = must(await sb.from(table).delete().eq("id", id).select("song_url"), "remove it");
    for (const row of gone) await removeBlob({ url: row.song_url as string | null });
  }

  async function removeRow(table: string, id: string) {
    must(await sb.from(table).delete().eq("id", id).select("id"), "remove it");
  }

  return {
    mode: "account",

    async load() {
      const profile = maybe<{ settings: Partial<Settings> | null }>(await sb.from("profiles").select("settings").maybeSingle(), "load your settings");
      const saved = profile?.settings ?? {};
      const settings: Settings = { ...DEFAULT_SETTINGS, ...saved, order: sectionOrder(saved.order) };
      const none = Promise.resolve({ data: [], error: null });
      const people = settings.dances || settings.lessons;
      const [dances, links, dancers, choreographers, combos, classes, lessons, lessonSettings] = await Promise.all([
        settings.dances ? sb.from("dances").select(DANCE_COLUMNS).order("created_at") : none,
        settings.dances ? sb.from("dance_dancers").select("dance_id, dancer_id").order("position") : none,
        people ? sb.from("dancers").select(DANCER_COLUMNS).order("created_at") : none,
        settings.dances ? sb.from("choreographers").select("id, name").order("created_at") : none,
        settings.combos ? sb.from("combos").select(COMBO_COLUMNS).order("created_at") : none,
        settings.combos ? sb.from("classes").select("id, name").order("created_at") : none,
        settings.lessons ? sb.from("lessons").select(LESSON_COLUMNS).order("starts_at") : none,
        sb.from("lesson_settings").select(LESSON_SETTINGS_COLUMNS).maybeSingle(),
      ]);
      const byDance = new Map<string, string[]>();
      for (const l of must(links, "load the dancers") as LinkRow[]) {
        byDance.set(l.dance_id, [...(byDance.get(l.dance_id) ?? []), l.dancer_id]);
      }
      return {
        settings,
        dances: (must(dances, "load your dances") as DanceRow[]).map((d) => toDance(d, byDance.get(d.id) ?? [])),
        dancers: (must(dancers, "load your dancers") as DancerRow[]).map(toDancer),
        choreographers: (must(choreographers, "load your choreographers") as NameRow[]).map(toNamed),
        combos: (must(combos, "load your combos") as ComboRow[]).map(toCombo),
        classes: (must(classes, "load your classes") as NameRow[]).map(toNamed),
        lessons: (must(lessons, "load your lessons") as LessonRow[]).map(toLesson),
        lessonSettings: toLessonSettings(maybe<LessonSettingsRow>(lessonSettings, "load your lesson settings")),
      };
    },

    async saveSettings(settings) {
      must(await sb.from("profiles").update({ settings }).eq("id", userId).select("id").single(), "save your settings");
      return settings;
    },

    async createCombo(input) {
      return toCombo(must(await sb.from("combos").insert(comboColumns(input)).select(COMBO_COLUMNS).single(), "add the combo"));
    },
    async updateCombo(id, input) {
      return toCombo(must(await sb.from("combos").update(comboColumns(input)).eq("id", id).select(COMBO_COLUMNS).single(), "save the combo"));
    },
    deleteCombo: (id) => removeWithSong("combos", id),

    async createClass(input) {
      return toNamed(must(await sb.from("classes").insert({ name: input.name }).select("id, name").single(), "add the class"));
    },
    async updateClass(id, input) {
      return toNamed(must(await sb.from("classes").update({ name: input.name }).eq("id", id).select("id, name").single(), "rename the class"));
    },
    deleteClass: (id) => removeRow("classes", id),

    async createDance(input) {
      const row = must(await sb.from("dances").insert(danceColumns(input)).select(DANCE_COLUMNS).single(), "add the dance") as DanceRow;
      await setDancers(row.id, input.dancerIds);
      return toDance(row, await dancerIdsFor(row.id));
    },
    async updateDance(id, input) {
      const row = must(await sb.from("dances").update(danceColumns(input)).eq("id", id).select(DANCE_COLUMNS).single(), "save the dance") as DanceRow;
      await setDancers(id, input.dancerIds);
      return toDance(row, await dancerIdsFor(id));
    },
    deleteDance: (id) => removeWithSong("dances", id),

    async createDancer(input) {
      return toDancer(must(await sb.from("dancers").insert(dancerColumns(input)).select(DANCER_COLUMNS).single(), "add the dancer"));
    },
    async updateDancer(id, input) {
      return toDancer(must(await sb.from("dancers").update(dancerColumns(input)).eq("id", id).select(DANCER_COLUMNS).single(), "save the dancer"));
    },

    async createLesson(input) {
      return toLesson(must(await sb.from("lessons").insert(lessonColumns(input)).select(LESSON_COLUMNS).single(), "add the lesson"));
    },
    async updateLesson(id, input) {
      return toLesson(must(await sb.from("lessons").update(lessonColumns(input)).eq("id", id).select(LESSON_COLUMNS).single(), "save the lesson"));
    },
    deleteLesson: (id) => removeRow("lessons", id),

    async saveLessonSettings(next) {
      const row = {
        user_id: userId,
        time_zone: next.timeZone,
        default_zoom_url: next.defaultZoomUrl,
        booking_slug: next.bookingSlug,
        booking_open: next.bookingOpen,
        weekly_hours: next.weeklyHours,
        lengths: next.lengths,
        buffer_min: next.bufferMin,
        book_ahead_days: next.bookAheadDays,
        min_notice_hours: next.minNoticeHours,
        booking_title: next.bookingTitle,
        booking_description: next.bookingDescription,
        photo: next.photo,
        prices: next.prices,
        venmo: next.venmo,
        payment_note: next.paymentNote,
        confirm_within: next.confirmWithin,
      };
      const saved = must(
        await sb.from("lesson_settings").upsert(row).select(LESSON_SETTINGS_COLUMNS).single(),
        "save your lesson settings",
      ) as LessonSettingsRow;
      return toLessonSettings(saved);
    },
    deleteDancer: (id) => removeRow("dancers", id),

    async createChoreographer(input) {
      return toNamed(must(await sb.from("choreographers").insert({ name: input.name }).select("id, name").single(), "add the choreographer"));
    },
    async updateChoreographer(id, input) {
      return toNamed(must(await sb.from("choreographers").update({ name: input.name }).eq("id", id).select("id, name").single(), "save the choreographer"));
    },
    deleteChoreographer: (id) => removeRow("choreographers", id),

    async songSource(id) {
      const song = await songRow(id);
      return song.url ? { url: await playableUrl(song.url), name: song.name ?? "Song" } : null;
    },

    async uploadSong() {
      throw new Error("Songs upload straight to storage");
    },

    linkSong: (id, song) => setSong(id, song.url, song.name.slice(0, 200)),
    removeSong: (id) => setSong(id, null, null),
  };
}
