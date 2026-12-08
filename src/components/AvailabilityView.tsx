"use client";

import { IconCopy, IconPlus, IconX } from "@tabler/icons-react";
import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { sameClock, zoneName } from "@/lib/tz";
import { DEFAULT_BOOKING_DESCRIPTION, bookingTitle } from "@/lib/lessons";
import { CONFIRM_LABEL, CONFIRM_WITHIN, LESSON_LENGTHS, MAX_LENGTHS, MAX_LESSON, MIN_LESSON, isLessonLength, type LessonSettings, type OpenHours } from "@/lib/types";
import { Spinner } from "./Loading";
import Switch from "./Switch";

interface Props {
  settings: LessonSettings;
  demo: boolean;
  /** The teacher's first name, for the default booking page title. */
  name: string;
  onSaved: (settings: LessonSettings) => void;
  /** Opens Settings, You, where the time zone is set. */
  onTimeZone: () => void;
}

// Monday first, the way a teaching week reads.
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAME = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BUFFERS = [0, 10, 15, 30];
const AHEAD = [7, 14, 28, 56];
const NOTICE = [2, 12, 24, 48];

export const bookingUrl = (slug: string) =>
  `${typeof window === "undefined" ? "https://hellotempoh.vercel.app" : window.location.origin}/book/${slug}`;

// The device's own time zone; null on the server so the first render matches.
const noSubscribe = () => () => {};
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const noZone = () => null;

export default function AvailabilityView({ settings, demo, name, onSaved, onTimeZone }: Props) {
  const [draft, setDraft] = useState<LessonSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [other, setOther] = useState("");
  const [otherError, setOtherError] = useState("");
  const set = <K extends keyof LessonSettings>(key: K, value: LessonSettings[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  };
  const changed = JSON.stringify(draft) !== JSON.stringify(settings);
  const device = useSyncExternalStore(noSubscribe, deviceZone, noZone);
  const zoneOff = !!device && device !== draft.timeZone && !sameClock(device, draft.timeZone);

  const hoursFor = (day: number) => draft.weeklyHours.filter((h) => h.day === day);
  const setHours = (next: OpenHours[]) => set("weeklyHours", [...next].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)));
  const toggleDay = (day: number) =>
    setHours(
      hoursFor(day).length
        ? draft.weeklyHours.filter((h) => h.day !== day)
        : [...draft.weeklyHours, { day, start: "15:00", end: "20:00" }],
    );
  const editBlock = (block: OpenHours, patch: Partial<OpenHours>) =>
    setHours(draft.weeklyHours.map((h) => (h === block ? { ...h, ...patch } : h)));
  const removeBlock = (block: OpenHours) => setHours(draft.weeklyHours.filter((h) => h !== block));
  const addBlock = (day: number) => {
    const last = hoursFor(day).at(-1);
    const start = last ? last.end : "15:00";
    const [h, m] = start.split(":").map(Number);
    const end = `${String(Math.min(23, h + 2)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    setHours([...draft.weeklyHours, { day, start, end: end > start ? end : "23:59" }]);
  };
  const toggleLength = (m: number) => {
    setOtherError("");
    if (draft.lengths.includes(m)) return set("lengths", draft.lengths.filter((x) => x !== m));
    if (draft.lengths.length >= MAX_LENGTHS) return setOtherError(`You can offer up to ${MAX_LENGTHS} lengths.`);
    set("lengths", [...draft.lengths, m].sort((a, b) => a - b));
  };
  const addOther = () => {
    const m = Number(other);
    if (!isLessonLength(m)) return setOtherError(`Use whole minutes from ${MIN_LESSON} to ${MAX_LESSON}.`);
    setOther("");
    if (!draft.lengths.includes(m)) toggleLength(m);
  };
  // Quick picks plus any other length you've added.
  const lengthChoices = [...new Set([...LESSON_LENGTHS, ...draft.lengths])].sort((a, b) => a - b);

  /** Shrinks a photo in the browser so it stays small, then keeps it as a data: link. */
  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = 320;
      const scale = Math.min(1, side / Math.min(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      set("photo", canvas.toDataURL("image/jpeg", 0.85));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => setError("That photo didn't work. Try a JPEG or PNG.");
    img.src = url;
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const next = await api.patch<LessonSettings>("/api/lesson-settings", draft);
      setDraft(next);
      onSaved(next);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!settings.bookingSlug) return;
    try {
      await navigator.clipboard.writeText(bookingUrl(settings.bookingSlug));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy. Select the link and copy it yourself.");
    }
  };

  return (
    <div className="availability">
      <section className="tile avail-card avail-hours" aria-label="Weekly open hours">
        <h2>Weekly open hours</h2>
        <p className="avail-zone">In {zoneName(draft.timeZone)} time.</p>
        {zoneOff && device && (
          <div className="avail-zone-warn" role="note">
            <p>
              Your hours count as {zoneName(draft.timeZone)} time, but this device is on {zoneName(device)} time. If you teach from{" "}
              {zoneName(device)} time, change your time zone so your hours mean what you typed.
            </p>
            <button type="button" className="text-link" onClick={onTimeZone}>
              Change your time zone
            </button>
          </div>
        )}
        {DAYS.map((day) => {
          const blocks = hoursFor(day);
          return (
            <div key={day} className="avail-day">
              <span className="avail-day-name">{DAY_NAME[day]}</span>
              <Switch on={blocks.length > 0} label={`Open on ${DAY_NAME[day]}`} onFlip={() => toggleDay(day)} />
              <div className="avail-blocks">
                {blocks.length === 0 && <span className="faint">Closed</span>}
                {blocks.map((b, i) => (
                  <span key={`${b.start}-${i}`} className="avail-block">
                    <input
                      type="time"
                      step={900}
                      value={b.start}
                      aria-label={`${DAY_NAME[day]} opens`}
                      onChange={(e) => e.target.value && editBlock(b, { start: e.target.value })}
                    />
                    <span aria-hidden="true">to</span>
                    <input
                      type="time"
                      step={900}
                      value={b.end}
                      aria-label={`${DAY_NAME[day]} closes`}
                      onChange={(e) => e.target.value && editBlock(b, { end: e.target.value })}
                    />
                    <button className="icon-toggle" onClick={() => removeBlock(b)} aria-label={`Remove ${DAY_NAME[day]} ${b.start} to ${b.end}`}>
                      <IconX size={14} />
                    </button>
                  </span>
                ))}
                {blocks.length > 0 && (
                  <button className="text-btn" onClick={() => addBlock(day)}>
                    <IconPlus size={13} aria-hidden /> Add hours
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <p className="field-note">
          Open times also skip your lessons, pending requests, the buffer around them, and timed events on your connected calendar.
        </p>
      </section>

      <div className="avail-side">
        <section className="tile avail-card" aria-label="Booking page">
          <div className="avail-card-head">
            <h2>Booking page</h2>
            <Switch on={draft.bookingOpen} label="Booking page is open" onFlip={() => set("bookingOpen", !draft.bookingOpen)} />
          </div>
          <p className="field-note" style={{ marginTop: 0 }}>
            {draft.bookingOpen ? "Open. Anyone with the link can request a lesson." : "Closed. The link says booking is paused."}
          </p>
          <div className="field">
            <label className="label" htmlFor="avail-slug">Your link</label>
            <div className="slug-input">
              <span>/book/</span>
              <input
                id="avail-slug"
                value={draft.bookingSlug ?? ""}
                disabled={demo}
                onChange={(e) => set("bookingSlug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") || null)}
              />
            </div>
          </div>
          <div className="avail-photo">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small data: photo */}
            {draft.photo ? <img src={draft.photo} alt="Your photo" /> : <span className="avail-photo-empty" aria-hidden="true" />}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="switch-name">Your photo</span>
              <span className="switch-desc">Shows next to your name on the page.</span>
            </span>
            <label className="btn avail-photo-pick">
              {draft.photo ? "Change" : "Add"}
              <input type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            </label>
            {draft.photo && (
              <button type="button" className="text-btn" onClick={() => set("photo", null)}>
                Remove
              </button>
            )}
          </div>
          <div className="field">
            <label className="label" htmlFor="avail-title">Title</label>
            <input
              id="avail-title"
              className="input"
              maxLength={80}
              value={draft.bookingTitle ?? ""}
              placeholder={bookingTitle(name || null)}
              onChange={(e) => set("bookingTitle", e.target.value || null)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="avail-desc">Description</label>
            <textarea
              id="avail-desc"
              className="input"
              rows={3}
              maxLength={500}
              value={draft.bookingDescription ?? ""}
              placeholder={DEFAULT_BOOKING_DESCRIPTION}
              onChange={(e) => set("bookingDescription", e.target.value || null)}
            />
            <p className="field-note">Leave either one empty to use the text shown in gray.</p>
          </div>
          <div className="field">
            <label className="label" htmlFor="avail-confirm">How fast you usually confirm</label>
            <select
              id="avail-confirm"
              className="input"
              value={draft.confirmWithin ?? ""}
              onChange={(e) => set("confirmWithin", (e.target.value || null) as LessonSettings["confirmWithin"])}
            >
              {CONFIRM_WITHIN.map((c) => (
                <option key={c} value={c}>
                  {CONFIRM_LABEL[c].replace("Usually confirms w", "W")}
                </option>
              ))}
              <option value="">Don&apos;t show</option>
            </select>
          </div>
          <button className="btn-primary" onClick={copy} disabled={!settings.bookingSlug || changed}>
            <IconCopy size={15} />
            {copied ? "Link copied" : "Copy booking link"}
          </button>
          {settings.bookingSlug && (
            <a className="text-link" href={`/book/${settings.bookingSlug}`}>
              See your booking page
            </a>
          )}
        </section>

        <section className="tile avail-card" aria-label="Booking rules">
          <h2>Booking rules</h2>
          <div className="field">
            <div className="label">Lesson lengths you offer</div>
            <div className="choices" role="group" aria-label="Lesson lengths">
              {lengthChoices.map((m) => (
                <button key={m} type="button" className="choice" aria-pressed={draft.lengths.includes(m)} onClick={() => toggleLength(m)}>
                  {m} min
                </button>
              ))}
            </div>
            <div className="other-length">
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={MIN_LESSON}
                max={MAX_LESSON}
                step={5}
                value={other}
                placeholder="Other length"
                aria-label="Other length in minutes"
                onChange={(e) => {
                  setOther(e.target.value);
                  setOtherError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addOther();
                  }
                }}
              />
              <span className="faint">min</span>
              <button type="button" className="btn" onClick={addOther} disabled={!other}>
                Add
              </button>
            </div>
            {otherError ? <p className="error">{otherError}</p> : <p className="field-note">Tap a length to offer it or take it away. Any length from 10 minutes to 4 hours.</p>}
          </div>
          {draft.lengths.length > 0 && (
            <div className="field">
              <div className="label">Prices</div>
              <div className="price-list">
                {draft.lengths.map((m) => (
                  <label key={m} className="price-row">
                    <span>{m} min</span>
                    <span className="price-input">
                      <span aria-hidden="true">$</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={10000}
                        aria-label={`Price for ${m} minutes`}
                        value={draft.prices[String(m)] ?? ""}
                        onChange={(e) => {
                          const next = { ...draft.prices };
                          if (e.target.value === "") delete next[String(m)];
                          else next[String(m)] = Number(e.target.value);
                          set("prices", next);
                        }}
                      />
                    </span>
                  </label>
                ))}
              </div>
              <p className="field-note">Leave one empty to not show a price for it.</p>
            </div>
          )}
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="avail-buffer">Buffer between lessons</label>
              <select id="avail-buffer" className="input" value={draft.bufferMin} onChange={(e) => set("bufferMin", Number(e.target.value))}>
                {[...new Set([...BUFFERS, draft.bufferMin])].sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? "None" : `${m} min`}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="avail-ahead">Book up to</label>
              <select id="avail-ahead" className="input" value={draft.bookAheadDays} onChange={(e) => set("bookAheadDays", Number(e.target.value))}>
                {[...new Set([...AHEAD, draft.bookAheadDays])].sort((a, b) => a - b).map((d) => (
                  <option key={d} value={d}>
                    {d % 7 === 0 ? `${d / 7} ${d === 7 ? "week" : "weeks"} ahead` : `${d} days ahead`}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="avail-notice">Shortest notice</label>
              <select id="avail-notice" className="input" value={draft.minNoticeHours} onChange={(e) => set("minNoticeHours", Number(e.target.value))}>
                {[...new Set([...NOTICE, draft.minNoticeHours])].sort((a, b) => a - b).map((h) => (
                  <option key={h} value={h}>
                    {h === 0 ? "None" : `${h} hours`}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <span className="label">Your time zone</span>
              <p className="zone-note">
                {zoneName(draft.timeZone)}.{" "}
                <button type="button" className="text-link" onClick={onTimeZone}>
                  Change in Settings
                </button>
              </p>
            </div>
          </div>
        </section>

        <section className="tile avail-card" aria-label="How students pay">
          <h2>How students pay</h2>
          <div className="field">
            <label className="label" htmlFor="avail-venmo">Venmo username</label>
            <div className="slug-input">
              <span>@</span>
              <input
                id="avail-venmo"
                value={draft.venmo ?? ""}
                autoComplete="off"
                onChange={(e) => set("venmo", e.target.value.replace(/^@/, "").replace(/[^A-Za-z0-9_-]/g, "") || null)}
              />
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="avail-paynote">Payment note</label>
            <textarea
              id="avail-paynote"
              className="input"
              rows={2}
              maxLength={300}
              value={draft.paymentNote ?? ""}
              placeholder="Pay once your lesson is confirmed. Put the dancer's name in the note."
              onChange={(e) => set("paymentNote", e.target.value || null)}
            />
            <p className="field-note">Shows on the booking page and after a request is sent. tempoh doesn&apos;t take payments, it just tells students how.</p>
          </div>
        </section>

        <div className="avail-save">
          {error && <p className="error">{error}</p>}
          {saved && !changed && <span className="faint">Saved.</span>}
          <button className="btn-primary" onClick={save} disabled={saving || !changed}>
            {saving && <Spinner />}
            {saving ? "Saving" : "Save availability"}
          </button>
        </div>
      </div>
    </div>
  );
}
