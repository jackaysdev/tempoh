"use client";

import { IconArrowLeft, IconCheck } from "@tabler/icons-react";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import LogoMark from "@/components/LogoMark";
import { Spinner } from "@/components/Loading";
import { dayIn, localTimeZone, timeIn, zoneName, zoneOptions, zoneParts } from "@/lib/tz";
import { DEFAULT_BOOKING_DESCRIPTION, bookingTitle } from "@/lib/lessons";
import { LEVELS } from "@/lib/types";

type Page =
  | { state: "loading" }
  | { state: "missing"; message: string }
  | { state: "closed"; name: string | null }
  | { state: "open"; name: string | null; title: string | null; description: string | null; demo: boolean; lengths: number[]; slots: Record<string, string[]> };

type Step = "pick" | "details" | "sent";

export default function BookingPage() {
  const slug = String(useParams<{ slug: string }>().slug ?? "").toLowerCase();
  const [page, setPage] = useState<Page>({ state: "loading" });
  // The visitor's own time zone; the page shows "Finding open times" until it's in the browser.
  const [zone, setZone] = useState(localTimeZone);
  const [length, setLength] = useState<number | null>(null);
  const [pickedDay, setDay] = useState<string | null>(null);
  const [pickedSlot, setSlot] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [form, setForm] = useState({ name: "", email: "", age: "", level: "", goal: "", website: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = () =>
    fetch(`/api/book/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) return setPage({ state: "missing", message: body.error ?? "This booking page doesn't exist." });
        if (!body.open) return setPage({ state: "closed", name: body.name ?? null });
        setPage({ state: "open", name: body.name ?? null, title: body.title ?? null, description: body.description ?? null, demo: !!body.demo, lengths: body.lengths, slots: body.slots });
        setLength((l) => (l && body.lengths.includes(l) ? l : body.lengths.includes(45) ? 45 : body.lengths[0]));
      })
      .catch(() => setPage({ state: "missing", message: "Can't reach tempoh. Check your connection and try again." }));

  useEffect(() => {
    load();
    // Loads once for this booking link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Open times grouped by day, in the visitor's own time zone.
  const days = useMemo(() => {
    if (page.state !== "open" || !length) return [];
    const map = new Map<string, string[]>();
    for (const iso of page.slots[length] ?? []) {
      const date = zoneParts(Date.parse(iso), zone).date;
      map.set(date, [...(map.get(date) ?? []), iso]);
    }
    return [...map.entries()].map(([date, times]) => ({ date, times }));
  }, [page, length, zone]);

  // The picked day and time fall back when the length or time zone changes them away.
  const activeDay = days.some((d) => d.date === pickedDay) ? pickedDay : (days[0]?.date ?? null);
  const times = days.find((d) => d.date === activeDay)?.times ?? [];
  const slot = pickedSlot && times.includes(pickedSlot) ? pickedSlot : null;

  const teacher = page.state === "open" || page.state === "closed" ? page.name : null;
  const who = teacher ?? "your teacher";
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const when = slot ? `${dayIn(slot, zone)}, ${timeIn(slot, zone)} ${zoneName(zone)}` : "";

  const send = async () => {
    if (!slot || !length) return;
    if (!form.name.trim()) return setError("Add the dancer's name.");
    if (!form.email.trim()) return setError("Add an email so your lesson can be confirmed.");
    setSending(true);
    setError("");
    try {
      const r = await fetch(`/api/book/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, age: form.age ? Number(form.age) : null, startsAt: slot, lengthMin: length, timeZone: zone }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(body.error ?? "Something went wrong. Try again in a minute.");
        if (r.status === 409) {
          // The time was taken; show fresh times.
          setStep("pick");
          setSlot(null);
          load();
        }
        return;
      }
      setStep("sent");
    } catch {
      setError("Can't reach tempoh. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="book">
      <div className="book-brand">
        <LogoMark size={32} />
        <span className="wordmark">
          temp<b>oh</b>
        </span>
      </div>

      {page.state === "loading" && (
        <section className="tile book-card book-center">
          <Spinner />
          <span className="faint">Finding open times</span>
        </section>
      )}

      {page.state === "missing" && (
        <section className="tile book-card book-center">
          <h1>Booking page not found</h1>
          <p className="faint">{page.message}</p>
        </section>
      )}

      {page.state === "closed" && (
        <section className="tile book-card book-center">
          <h1>Booking is paused</h1>
          <p className="faint">{teacher ? `${teacher} isn't taking new lesson requests right now.` : "New lesson requests aren't open right now."} Check back soon.</p>
        </section>
      )}

      {page.state === "open" && step === "pick" && (
        <>
          <section className="tile book-card">
            <div>
              <h1>{page.title ?? bookingTitle(teacher)}</h1>
              <p className="book-sub">{page.description ?? DEFAULT_BOOKING_DESCRIPTION}</p>
              {page.demo && <p className="book-demo">This is a sample page. Requests here aren&apos;t saved.</p>}
            </div>

            {page.lengths.length > 1 && (
              <div className="book-lengths" role="group" aria-label="Lesson length">
                {page.lengths.map((m) => (
                  <button key={m} aria-pressed={length === m} onClick={() => setLength(m)}>
                    {m} min
                  </button>
                ))}
              </div>
            )}

            <div className="book-row-head">
              <span>Pick a day</span>
              <label>
                Times in{" "}
                <select value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Your time zone">
                  {zoneOptions([zone]).map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {days.length === 0 ? (
              <p className="faint">No open times in the next few weeks. Check back soon.</p>
            ) : (
              <div className="book-days">
                {days.map((d) => {
                  const [y, m, n] = d.date.split("-").map(Number);
                  const date = new Date(Date.UTC(y, m - 1, n));
                  return (
                    <button key={d.date} aria-pressed={activeDay === d.date} onClick={() => setDay(d.date)}>
                      <span>{date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</span>
                      <b>{n}</b>
                      <span>{date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {times.length > 0 && (
              <>
                <span className="book-label">Open times</span>
                <div className="book-times">
                  {times.map((iso) => (
                    <button key={iso} aria-pressed={slot === iso} onClick={() => setSlot(iso)}>
                      {timeIn(iso, zone)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="tile book-card book-bar">
            <div>
              <b>{slot ? when : "Pick a time"}</b>
              <span className="faint">{length} min. {who === "your teacher" ? "Each request is confirmed by hand." : `${teacher} confirms each request.`}</span>
            </div>
            <button className="btn-primary" disabled={!slot} onClick={() => setStep("details")}>
              Continue
            </button>
          </section>
        </>
      )}

      {page.state === "open" && step === "details" && (
        <form
          className="tile book-card"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <button type="button" className="text-btn back-link" onClick={() => setStep("pick")}>
            <IconArrowLeft size={15} aria-hidden />
            Change the time
          </button>
          <div className="book-summary">
            <b>{when}</b>
            <span className="faint">{length} min private stretch lesson over Zoom</span>
          </div>
          <h1>About the dancer</h1>
          <div className="field">
            <label className="label" htmlFor="bk-name">Dancer&apos;s name</label>
            <input id="bk-name" className="input" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="bk-email">Email</label>
            <input id="bk-email" className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            <p className="field-note">A parent&apos;s email is fine. The confirmation and Zoom link go here.</p>
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="bk-age">Age</label>
              <input id="bk-age" className="input" type="number" inputMode="numeric" min={3} max={99} value={form.age} onChange={(e) => set("age", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="bk-level">Level</label>
              <select id="bk-level" className="input" value={form.level} onChange={(e) => set("level", e.target.value)}>
                <option value="">Pick one</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="bk-goal">What do you want to work on?</label>
            <textarea id="bk-goal" className="input" rows={3} value={form.goal} onChange={(e) => set("goal", e.target.value)} />
          </div>
          {/* Hidden from people; only bots fill it in. */}
          <div className="book-trap" aria-hidden="true">
            <label htmlFor="bk-website">Website</label>
            <input id="bk-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn-primary book-send" type="submit" disabled={sending}>
            {sending && <Spinner />}
            {sending ? "Sending" : "Send request"}
          </button>
          <p className="faint book-fine">Nothing is booked until {who} approves it.</p>
        </form>
      )}

      {page.state === "open" && step === "sent" && (
        <section className="tile book-card book-center">
          <span className="book-check" aria-hidden="true">
            <IconCheck size={28} />
          </span>
          <h1>Request sent</h1>
          <p className="faint">
            {teacher ?? "Your teacher"} will look at it soon and email you to confirm, with the Zoom link.
          </p>
          <div className="book-summary">
            <b>{when}</b>
            <span className="faint">{length} min private stretch lesson over Zoom</span>
          </div>
          <button
            className="text-btn"
            onClick={() => {
              setStep("pick");
              setSlot(null);
              load();
            }}
          >
            Request another time
          </button>
        </section>
      )}

      {error && step === "pick" && <p className="error book-error">{error}</p>}
    </main>
  );
}
