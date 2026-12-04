import { dayIn, sameClock, timeIn, zoneName } from "./tz";
import type { Dancer, Lesson, LessonInput, LessonStatus } from "./types";

export const STATUS_LABEL: Record<LessonStatus, string> = {
  requested: "Requested",
  scheduled: "Scheduled",
  done: "Done",
  cancelled: "Cancelled",
  no_show: "No-show",
};

/** Lesson status colors. Color in tempoh is only for stages, dance types and these. */
export const STATUS_COLORS: Record<LessonStatus, { bg: string; fg: string }> = {
  requested: { bg: "#F7E3A8", fg: "#6E5410" },
  scheduled: { bg: "#E3E5EA", fg: "#3F444F" },
  done: { bg: "#BFE6DE", fg: "#1F5E52" },
  cancelled: { bg: "#F8CBBE", fg: "#8A3A25" },
  no_show: { bg: "#CBC3C8", fg: "#463B42" },
};

export const endOf = (l: Pick<Lesson, "startsAt" | "lengthMin">) => Date.parse(l.startsAt) + l.lengthMin * 60000;

/** Lessons still to come: requested or scheduled, not yet over. */
export const isUpcoming = (l: Lesson, now = Date.now()) =>
  (l.status === "scheduled" || l.status === "requested") && endOf(l) > now;

/** A lesson that happened and counts toward payment. */
export const isBillable = (l: Lesson) => l.status === "done" || l.status === "no_show";

/** What a lesson's form or quick action sends back to the server. */
export const lessonInput = (l: Lesson): LessonInput => ({
  dancerId: l.dancerId,
  startsAt: l.startsAt,
  lengthMin: l.lengthMin,
  zoomUrl: l.zoomUrl,
  status: l.status,
  notes: l.notes,
  homePlan: l.homePlan,
  videoUrl: l.videoUrl,
  paid: l.paid,
  paymentMethod: l.paymentMethod,
});

/** "4:00 pm" in the teacher's zone and the student's own time, when it differs. */
export function lessonTimes(l: Pick<Lesson, "startsAt">, myZone: string, student: Pick<Dancer, "timeZone"> | undefined) {
  const mine = timeIn(l.startsAt, myZone);
  const theirZone = student?.timeZone;
  const theirs =
    !theirZone || sameClock(myZone, theirZone, Date.parse(l.startsAt))
      ? "Same time zone"
      : `${timeIn(l.startsAt, theirZone)} ${zoneName(theirZone)}`;
  return { mine, theirs, day: dayIn(l.startsAt, myZone) };
}

/** "Today", "Tomorrow" or "Thu Dec 10", in the teacher's time zone. */
export function dayLabel(iso: string, zone: string, now = Date.now()) {
  const day = dayIn(iso, zone);
  if (day === dayIn(now, zone)) return "Today";
  if (day === dayIn(now + 86400000, zone)) return "Tomorrow";
  return day;
}

/** A ready-to-send confirmation, with the time in the student's own zone and the Zoom link. */
export function confirmationText(l: Lesson, student: Dancer | undefined, myZone: string, teacher: string | null) {
  const zone = student?.timeZone ?? myZone;
  const first = student?.name.split(/\s+/)[0] ?? "there";
  const lines = [
    `Hi ${first}, you're booked for a ${l.lengthMin} minute private stretch lesson on ${dayIn(l.startsAt, zone)} at ${timeIn(l.startsAt, zone)} ${zoneName(zone)} time.`,
    l.zoomUrl ? `Zoom link: ${l.zoomUrl}` : "",
    teacher ? `See you then, ${teacher}` : "See you then",
  ];
  return lines.filter(Boolean).join("\n\n");
}

/** The booking page's title and description when the teacher hasn't written their own. */
export const bookingTitle = (name: string | null) => `Private stretch lesson${name ? ` with ${name}` : ""}`;
export const DEFAULT_BOOKING_DESCRIPTION = "One on one over Zoom. Flexibility and stretch technique for dancers.";
