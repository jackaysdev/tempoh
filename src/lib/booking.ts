import { addDays, zoneParts, zonedToUtc } from "./tz";
import type { LessonSettings } from "./types";

export interface Busy {
  start: number;
  end: number;
}

/** Booking start times are offered on the hour and half hour. */
const STEP_MIN = 30;
const MAX_SLOTS = 400;

/**
 * Open start times for one lesson length, as ISO strings, earliest first.
 * They fall inside the weekly hours (in the teacher's time zone), respect the shortest notice and
 * how far ahead people can book, and keep the buffer clear around every busy time.
 */
export function openSlots(settings: LessonSettings, busy: Busy[], lengthMin: number, now = Date.now()): string[] {
  if (!settings.lengths.includes(lengthMin)) return [];
  const zone = settings.timeZone;
  const earliest = now + settings.minNoticeHours * 3600000;
  const latest = now + settings.bookAheadDays * 86400000;
  const buffer = settings.bufferMin * 60000;
  const length = lengthMin * 60000;
  const today = zoneParts(now, zone).date;
  const out: string[] = [];

  for (let i = 0; i <= settings.bookAheadDays + 1 && out.length < MAX_SLOTS; i++) {
    const date = addDays(today, i);
    const [y, m, d] = date.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    for (const block of settings.weeklyHours) {
      if (block.day !== weekday) continue;
      const open = zonedToUtc(date, block.start, zone);
      const close = zonedToUtc(date, block.end, zone);
      for (let start = open; start + length <= close; start += STEP_MIN * 60000) {
        const end = start + length;
        if (start < earliest || start > latest) continue;
        if (busy.some((b) => start < b.end + buffer && b.start - buffer < end)) continue;
        out.push(new Date(start).toISOString());
      }
    }
  }
  return [...new Set(out)].sort();
}
