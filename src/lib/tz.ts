// Time zone helpers. Lessons are stored as exact moments and shown in the teacher's
// and the student's own time zones, using the browser's and server's built-in time zone data.

export function isTimeZone(zone: string) {
  if (!zone || zone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** The person's own time zone, from their browser or the server. */
export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";

/** The wall-clock parts of a moment in a time zone. */
export function zoneParts(ms: number, zone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: days.indexOf(get("weekday")),
  };
}

/** How far a time zone is ahead of UTC at a moment, in ms. */
function offsetAt(ms: number, zone: string) {
  const p = zoneParts(ms, zone);
  const [y, m, d] = p.date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** The moment a wall-clock time happens in a time zone, such as 2026-12-10 16:00 in New York. */
export function zonedToUtc(date: string, time: string, zone: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min);
  const first = guess - offsetAt(guess, zone);
  // A second pass settles the hour around daylight saving changes.
  return guess - offsetAt(first, zone);
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "4:00 pm" in a time zone. */
export function timeIn(iso: string | number, zone: string) {
  return new Date(iso)
    .toLocaleTimeString("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" })
    .replace(" AM", " am")
    .replace(" PM", " pm");
}

/** "Thu Dec 10" in a time zone. */
export function dayIn(iso: string | number, zone: string) {
  return new Date(iso)
    .toLocaleDateString("en-US", { timeZone: zone, weekday: "short", month: "short", day: "numeric" })
    .replace(",", "");
}

/** A short name for a time zone, such as "Pacific" or "London". */
export function zoneName(zone: string) {
  try {
    const name =
      new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longGeneric" })
        .formatToParts(new Date())
        .find((p) => p.type === "timeZoneName")?.value ?? "";
    const us = name.match(/^(Eastern|Central|Mountain|Pacific|Alaska|Hawaii-Aleutian) Time$/);
    if (us) return us[1] === "Hawaii-Aleutian" ? "Hawaii" : us[1];
    return zone.split("/").pop()!.replace(/_/g, " ");
  } catch {
    return zone;
  }
}

/** Whether two zones show the same clock time right now. */
export function sameClock(a: string, b: string, at = Date.now()) {
  const pa = zoneParts(at, a);
  const pb = zoneParts(at, b);
  return pa.date === pb.date && pa.hour === pb.hour && pa.minute === pb.minute;
}

/** Common time zones for pickers, with the person's own added if it's missing. */
export function zoneOptions(extra: (string | null | undefined)[] = []) {
  const common = [
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Phoenix",
    "America/Los_Angeles",
    "America/Anchorage",
    "Pacific/Honolulu",
    "Europe/London",
    "Europe/Paris",
    "Australia/Sydney",
  ];
  const all = [...common];
  for (const z of extra) if (z && isTimeZone(z) && !all.includes(z)) all.push(z);
  // Arizona and Phoenix share Mountain's name but skip daylight saving, so they get their own label.
  return all.map((z) => ({ value: z, label: z === "America/Phoenix" ? "Arizona" : zoneName(z) }));
}
