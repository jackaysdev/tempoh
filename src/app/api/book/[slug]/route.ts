import { NextResponse } from "next/server";
import { openSlots, type Busy } from "@/lib/booking";
import { calendarEvents } from "@/lib/calendar";
import { decrypt } from "@/lib/secrets";
import { DEMO_LESSON_SETTINGS } from "@/lib/store/demo";
import { LESSON_COLUMNS, LESSON_SETTINGS_COLUMNS, lessonColumns, toLessonSettings } from "@/lib/store/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isTimeZone } from "@/lib/tz";
import { CONTACT_PREFS, type LessonSettings } from "@/lib/types";
import { currentUser } from "@/lib/supabase";
import { emailOrNull } from "@/lib/validate";

// The public booking page. Nobody is signed in here, so these routes read one teacher's
// settings by their booking link with the server-only secret key, and only ever send back
// the teacher's first name, their offered lengths and open start times.

type Ctx = { params: Promise<{ slug: string }> };
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** A teacher found by booking link, with what's needed to work out open times. */
async function teacher(slug: string) {
  const db = supabaseAdmin();
  if (!db || !SLUG.test(slug) || slug === "demo") return null;
  const { data } = await db
    .from("lesson_settings")
    .select(`user_id, ${LESSON_SETTINGS_COLUMNS}`)
    .eq("booking_slug", slug)
    .maybeSingle();
  if (!data) return null;
  const { data: profile } = await db.from("profiles").select("first_name, calendar_url").eq("id", data.user_id).maybeSingle();
  return {
    db,
    userId: data.user_id as string,
    settings: toLessonSettings(data),
    firstName: ((profile?.first_name as string | null) ?? "").trim().split(/\s+/)[0] || null,
    calendarUrl: (profile?.calendar_url as string | null) ?? null,
  };
}

type Teacher = NonNullable<Awaited<ReturnType<typeof teacher>>>;

/** Requested and scheduled lessons, plus timed events on the teacher's connected calendar. */
async function busyTimes(t: Teacher): Promise<Busy[]> {
  const now = Date.now();
  const until = new Date(now + (t.settings.bookAheadDays + 2) * 86400000);
  const { data } = await t.db
    .from("lessons")
    .select("starts_at, ends_at")
    .eq("user_id", t.userId)
    .in("status", ["requested", "scheduled"])
    .gte("ends_at", new Date(now - 86400000).toISOString())
    .lte("starts_at", until.toISOString());
  const busy: Busy[] = (data ?? []).map((l) => ({ start: Date.parse(l.starts_at), end: Date.parse(l.ends_at) }));
  if (t.calendarUrl) {
    try {
      const { events } = await calendarEvents(decrypt(t.calendarUrl), new Date(now), until);
      // All-day events, like birthdays or holidays, don't block lesson times.
      for (const e of events) if (!e.allDay && e.end) busy.push({ start: Date.parse(e.start), end: Date.parse(e.end) });
    } catch (err) {
      console.error("Booking page couldn't read the calendar", (err as Error).message);
    }
  }
  return busy;
}

function slotsFor(settings: LessonSettings, busy: Busy[]) {
  return Object.fromEntries(settings.lengths.map((len) => [len, openSlots(settings, busy, len)]));
}

/** What the public page shows. Nothing private: no email, Zoom link or calendar. */
function pageInfo(settings: LessonSettings, name: string | null) {
  return {
    name,
    photo: settings.photo,
    title: settings.bookingTitle,
    description: settings.bookingDescription,
    confirmWithin: settings.confirmWithin,
    lengths: settings.lengths,
    prices: settings.prices,
    venmo: settings.venmo,
    paymentNote: settings.paymentNote,
    timeZone: settings.timeZone,
  };
}

export async function GET(_req: Request, { params }: Ctx) {
  const slug = (await params).slug.toLowerCase();
  if (slug === "demo") {
    return NextResponse.json({ ...pageInfo(DEMO_LESSON_SETTINGS, "Jackie"), demo: true, open: true, slots: slotsFor(DEMO_LESSON_SETTINGS, []) });
  }
  const t = await teacher(slug);
  if (!t) return fail("This booking page doesn't exist.", 404);
  // The teacher looking at their own page gets a way back to tempoh.
  const owner = (await currentUser())?.id === t.userId;
  if (!t.settings.bookingOpen) return NextResponse.json({ name: t.firstName, open: false, owner });
  return NextResponse.json({ ...pageInfo(t.settings, t.firstName), open: true, owner, slots: slotsFor(t.settings, await busyTimes(t)) });
}

export async function POST(req: Request, { params }: Ctx) {
  const slug = (await params).slug.toLowerCase();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (k: string, max: number) => (typeof body[k] === "string" ? (body[k] as string).trim().slice(0, max) : "");

  // A hidden field people never see. Bots fill it in; pretend it worked.
  if (text("website", 200)) return NextResponse.json({ ok: true });

  const name = text("name", 120);
  if (!name) return fail("Add the dancer's name.");
  let email: string | null;
  try {
    email = emailOrNull(body.email);
  } catch (e) {
    return fail((e as Error).message);
  }
  if (!email) return fail("Add an email so your lesson can be confirmed.");
  const ageNum = Math.round(Number(body.age));
  const age = Number.isFinite(ageNum) && ageNum >= 3 && ageNum <= 99 ? ageNum : null;
  const parentName = text("parentName", 120) || null;
  const phone = text("phone", 40) || null;
  if (phone && !/^[0-9+()\-.\s]{7,40}$/.test(phone)) return fail("Check the phone number.");
  const contactPref = (CONTACT_PREFS as readonly string[]).includes(String(body.contactPref)) ? (body.contactPref as string) : "email";
  if (contactPref !== "email" && !phone) return fail("Add a phone number so the link can be texted.");
  const goal = text("goal", 1000);
  const zone = text("timeZone", 64);
  const lengthMin = Number(body.lengthMin);
  const start = new Date(text("startsAt", 40));
  if (Number.isNaN(start.getTime())) return fail("Pick a time.");
  const startsAt = start.toISOString();

  if (slug === "demo") {
    if (!slotsFor(DEMO_LESSON_SETTINGS, [])[lengthMin]?.includes(startsAt)) return fail("That time isn't open. Pick another.");
    return NextResponse.json({ ok: true, demo: true });
  }

  const t = await teacher(slug);
  if (!t) return fail("This booking page doesn't exist.", 404);
  if (!t.settings.bookingOpen) return fail("Booking is paused right now.", 409);
  // Check the time again on the server, so only a truly open time can be requested.
  if (!openSlots(t.settings, await busyTimes(t), lengthMin).includes(startsAt)) {
    return fail("Sorry, that time was just taken. Pick another.", 409);
  }

  // Limits that keep the page from being flooded.
  const nowIso = new Date().toISOString();
  const { count: pending } = await t.db
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("user_id", t.userId)
    .eq("status", "requested")
    .gte("starts_at", nowIso);
  if ((pending ?? 0) >= 30) return fail("There are a lot of requests right now. Try again in a few days.", 429);

  // The same email links to the student already on file; a new email makes a new private student.
  const { data: existing } = await t.db
    .from("dancers")
    .select("id, parent_name, phone, age, time_zone")
    .eq("user_id", t.userId)
    .eq("email", email)
    .maybeSingle();
  let dancerId = existing?.id as string | undefined;
  if (dancerId) {
    const { count: theirs } = await t.db
      .from("lessons")
      .select("id", { count: "exact", head: true })
      .eq("dancer_id", dancerId)
      .eq("status", "requested")
      .gte("starts_at", nowIso);
    if ((theirs ?? 0) >= 3) return fail("You already have 3 requests waiting. You'll hear back soon.", 429);
    // New details fill in what's missing without overwriting what the teacher saved.
    await t.db
      .from("dancers")
      .update({
        is_student: true,
        contact_pref: contactPref,
        parent_name: existing?.parent_name ?? parentName,
        phone: existing?.phone ?? phone,
        age: existing?.age ?? age,
        time_zone: existing?.time_zone ?? (zone && isTimeZone(zone) ? zone : null),
      })
      .eq("id", dancerId)
      .eq("user_id", t.userId);
  } else {
    const { data: made, error } = await t.db
      .from("dancers")
      .insert({
        user_id: t.userId,
        name,
        age,
        email,
        parent_name: parentName,
        phone,
        contact_pref: contactPref,
        wants_to_work_on: goal,
        time_zone: zone && isTimeZone(zone) ? zone : null,
        is_student: true,
      })
      .select("id")
      .single();
    if (error || !made) {
      console.error("Booking couldn't add the student", error?.message);
      return fail("Something went wrong. Try again in a minute.", 500);
    }
    dancerId = made.id as string;
  }

  const { error } = await t.db
    .from("lessons")
    .insert({
      ...lessonColumns({
        dancerId,
        startsAt,
        lengthMin,
        zoomUrl: t.settings.defaultZoomUrl,
        status: "requested",
        notes: "",
        homePlan: "",
        videoUrl: null,
        paid: false,
        paymentMethod: null,
      }),
      user_id: t.userId,
      source: "booking",
      request_note: goal,
    })
    .select(LESSON_COLUMNS)
    .single();
  if (error) {
    if (error.message.includes("lessons_no_overlap")) return fail("Sorry, that time was just taken. Pick another.", 409);
    console.error("Booking couldn't add the lesson", error.message);
    return fail("Something went wrong. Try again in a minute.", 500);
  }
  return NextResponse.json({ ok: true });
}
