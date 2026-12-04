"use client";

import { IconArrowLeft, IconCalendarPlus, IconCheck, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import LogoMark from "@/components/LogoMark";
import { Spinner } from "@/components/Loading";
import { DEFAULT_BOOKING_DESCRIPTION, bookingTitle } from "@/lib/lessons";
import { addDays, dayIn, localTimeZone, timeIn, zoneName, zoneOptions, zoneParts } from "@/lib/tz";
import { CONFIRM_LABEL, CONTACT_LABEL, CONTACT_PREFS, type ConfirmWithin, type ContactPref } from "@/lib/types";

interface Info {
  name: string | null;
  photo: string | null;
  title: string | null;
  description: string | null;
  confirmWithin: ConfirmWithin | null;
  lengths: number[];
  prices: Record<string, number>;
  venmo: string | null;
  paymentNote: string | null;
  slots: Record<string, string[]>;
  demo: boolean;
  owner: boolean;
}

type Page =
  | { state: "loading" }
  | { state: "missing"; message: string }
  | { state: "closed"; name: string | null; owner: boolean }
  | ({ state: "open" } & Info);

type Step = "pick" | "details" | "sent";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GROUPS: { name: string; test: (hour: number) => boolean }[] = [
  { name: "Morning", test: (h) => h < 12 },
  { name: "Afternoon", test: (h) => h >= 12 && h < 17 },
  { name: "Evening", test: (h) => h >= 17 },
];

const money = (n: number | undefined) => (n === undefined ? "" : `$${n}`);
const shortDate = (date: string, opts: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
};
/** Monday of the week a date falls in. */
const mondayOf = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(date, -((dow + 6) % 7));
};

/** A calendar file that saves the request as tentative until it's confirmed. */
function calendarFile(startIso: string, minutes: number, title: string, teacher: string) {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = Date.parse(startIso);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//tempoh//booking//EN",
    "BEGIN:VEVENT",
    `UID:${start}-${Math.random().toString(36).slice(2)}@tempoh`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + minutes * 60000)}`,
    `SUMMARY:Requested: ${title.replace(/[,;\\]/g, " ")}`,
    `DESCRIPTION:Waiting for ${teacher.replace(/[,;\\]/g, " ")} to confirm. The Zoom link comes with the confirmation.`,
    "STATUS:TENTATIVE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
}

export default function BookingPage() {
  const slug = String(useParams<{ slug: string }>().slug ?? "").toLowerCase();
  const [page, setPage] = useState<Page>({ state: "loading" });
  // The visitor's own time zone; the page shows "Finding open times" until it's in the browser.
  const [zone, setZone] = useState(localTimeZone);
  const [length, setLength] = useState<number | null>(null);
  // -1 means the first week with an open time.
  const [week, setWeek] = useState(-1);
  const [pickedDay, setDay] = useState<string | null>(null);
  const [pickedSlot, setSlot] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [form, setForm] = useState({ name: "", age: "", parentName: "", email: "", phone: "", contactPref: "email" as ContactPref, goal: "", website: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [today] = useState(() => Date.now());

  const load = () =>
    fetch(`/api/book/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) return setPage({ state: "missing", message: body.error ?? "This booking page doesn't exist." });
        if (!body.open) return setPage({ state: "closed", name: body.name ?? null, owner: !!body.owner });
        setPage({
          state: "open",
          name: body.name ?? null,
          photo: body.photo ?? null,
          title: body.title ?? null,
          description: body.description ?? null,
          confirmWithin: body.confirmWithin ?? null,
          lengths: body.lengths,
          prices: body.prices ?? {},
          venmo: body.venmo ?? null,
          paymentNote: body.paymentNote ?? null,
          slots: body.slots,
          demo: !!body.demo,
          owner: !!body.owner,
        });
        setLength((l) => (l && body.lengths.includes(l) ? l : body.lengths.includes(45) ? 45 : body.lengths[0]));
      })
      .catch(() => setPage({ state: "missing", message: "Can't reach tempoh. Check your connection and try again." }));

  useEffect(() => {
    load();
    // Loads once for this booking link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Open times by day, in the visitor's own time zone.
  const byDay = useMemo(() => {
    const map = new Map<string, string[]>();
    if (page.state !== "open" || !length) return map;
    for (const iso of page.slots[length] ?? []) {
      const date = zoneParts(Date.parse(iso), zone).date;
      map.set(date, [...(map.get(date) ?? []), iso]);
    }
    return map;
  }, [page, length, zone]);

  // Whole weeks, Monday to Sunday, from this week to the last open time.
  const weeks = useMemo(() => {
    const first = mondayOf(zoneParts(today, zone).date);
    const dates = [...byDay.keys()].sort();
    const last = dates.at(-1) ?? first;
    const out: string[][] = [];
    for (let mon = first; mon <= last && out.length < 20; mon = addDays(mon, 7)) {
      out.push(Array.from({ length: 7 }, (_, i) => addDays(mon, i)));
    }
    return out.length ? out : [Array.from({ length: 7 }, (_, i) => addDays(first, i))];
  }, [byDay, zone, today]);

  // The first week with an open time, unless the visitor moved to another one.
  const firstOpenWeek = Math.max(0, weeks.findIndex((w) => w.some((d) => byDay.has(d))));
  const weekIndex = Math.min(week === -1 ? firstOpenWeek : week, weeks.length - 1);
  const shown = weeks[weekIndex];
  const activeDay = pickedDay && shown.includes(pickedDay) && byDay.has(pickedDay) ? pickedDay : (shown.find((d) => byDay.has(d)) ?? null);
  const times = (activeDay && byDay.get(activeDay)) || [];
  const slot = pickedSlot && times.includes(pickedSlot) ? pickedSlot : null;
  const groups = GROUPS.map((g) => ({ name: g.name, times: times.filter((iso) => g.test(zoneParts(Date.parse(iso), zone).hour)) })).filter((g) => g.times.length);

  const info = page.state === "open" ? page : null;
  const teacher = page.state === "open" || page.state === "closed" ? page.name : null;
  const who = teacher ?? "your teacher";
  const title = info?.title ?? bookingTitle(teacher);
  const price = info && length ? info.prices[String(length)] : undefined;
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const endOf = (iso: string, m: number) => timeIn(Date.parse(iso) + m * 60000, zone);
  const when = slot ? `${dayIn(slot, zone)}, ${timeIn(slot, zone)} to ${endOf(slot, length ?? 0)} ${zoneName(zone)}` : "";
  const texting = form.contactPref !== "email";
  // One calendar file per sent request.
  const calHref = useMemo(
    () => (step === "sent" && slot && length ? calendarFile(slot, length, title, who) : ""),
    [step, slot, length, title, who],
  );

  const send = async () => {
    if (!slot || !length) return;
    if (!form.name.trim()) return setError("Add the dancer's name.");
    if (!form.email.trim()) return setError("Add an email so your lesson can be confirmed.");
    if (texting && !form.phone.trim()) return setError("Add a phone number so the link can be texted.");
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

  const ownerBar = (page.state === "open" || page.state === "closed") && page.owner && (
    <div className="book-owner" role="region" aria-label="Your booking page">
      <Link className="book-owner-back" href="/?go=availability">
        <IconArrowLeft size={15} aria-hidden />
        Back to tempoh
      </Link>
      <span className="book-owner-note">This is your booking page. Students see it without this bar, and requests you send here are real.</span>
      <Link className="book-owner-edit" href="/?go=availability">
        Edit page
      </Link>
    </div>
  );

  const payLine = info && (info.venmo || info.paymentNote) && (
    <p className="book-pay">
      {info.venmo && (
        <>
          Pay by Venmo to <b>@{info.venmo}</b>.{" "}
        </>
      )}
      {info.paymentNote}
    </p>
  );

  return (
    <>
      {ownerBar}
      <main className={`book${page.state === "open" && step === "pick" ? " book-wide" : ""}`}>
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

        {info && step === "pick" && (
          <div className="book-layout">
            <section className="tile book-card book-about">
              {page.state === "open" && page.demo && <p className="book-demo">This is a sample page. Requests here aren&apos;t saved.</p>}
              {(info.photo || teacher) && (
                <div className="book-who">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small data: photo */}
                  {info.photo && <img src={info.photo} alt="" className="book-photo" />}
                  <div>
                    {teacher && <b>{teacher}</b>}
                    {info.confirmWithin && <span className="faint">{CONFIRM_LABEL[info.confirmWithin]}</span>}
                  </div>
                </div>
              )}
              <div>
                <h1>{title}</h1>
                <p className="book-sub">{info.description ?? DEFAULT_BOOKING_DESCRIPTION}</p>
              </div>
              {Object.keys(info.prices).length > 0 && (
                <div className="book-prices">
                  <span className="book-label">Prices</span>
                  {info.lengths
                    .filter((m) => info.prices[String(m)] !== undefined)
                    .map((m) => (
                      <div key={m}>
                        <span>{m} min</span>
                        <b>{money(info.prices[String(m)])}</b>
                      </div>
                    ))}
                </div>
              )}
              {payLine}
            </section>

            <div className="book-pick">
              <section className="tile book-card">
                {info.lengths.length > 1 && (
                  <div className="book-lengths" role="group" aria-label="Lesson length">
                    {info.lengths.map((m) => {
                      const sub = [money(info.prices[String(m)]), slot ? `until ${endOf(slot, m)}` : ""].filter(Boolean).join(", ");
                      return (
                        <button key={m} aria-pressed={length === m} onClick={() => setLength(m)}>
                          <span>{m} min</span>
                          {sub && <small>{sub}</small>}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="book-week-head">
                  <span className="book-week-label">
                    {shortDate(shown[0], { month: "short", day: "numeric" })} to {shortDate(shown[6], { month: "short", day: "numeric" })}
                  </span>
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
                  <button className="book-arrow" onClick={() => setWeek(weekIndex - 1)} disabled={weekIndex === 0} aria-label="Earlier week">
                    <IconChevronLeft size={16} />
                  </button>
                  <button className="book-arrow" onClick={() => setWeek(weekIndex + 1)} disabled={weekIndex >= weeks.length - 1} aria-label="Later week">
                    <IconChevronRight size={16} />
                  </button>
                </div>
                <div className="book-week">
                  {shown.map((d, i) => {
                    const open = byDay.has(d);
                    return (
                      <button
                        key={d}
                        aria-pressed={activeDay === d}
                        disabled={!open}
                        aria-label={`${shortDate(d, { weekday: "long", month: "long", day: "numeric" })}${open ? "" : ", no open times"}`}
                        onClick={() => setDay(d)}
                      >
                        <span>{DOW[i]}</span>
                        <b>{Number(d.slice(8))}</b>
                      </button>
                    );
                  })}
                </div>

                {byDay.size === 0 ? (
                  <p className="faint">No open times in the next few weeks. Check back soon.</p>
                ) : !activeDay ? (
                  <p className="faint">No open times this week. Try the next one.</p>
                ) : (
                  groups.map((g) => (
                    <div key={g.name} className="book-group">
                      <span className="book-group-name">{g.name}</span>
                      <div className="book-times">
                        {g.times.map((iso) => (
                          <button key={iso} aria-pressed={slot === iso} onClick={() => setSlot(iso)}>
                            {timeIn(iso, zone)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </section>

              <section className="tile book-card book-bar">
                <div>
                  <b>{slot ? when : "Pick a time"}</b>
                  <span className="faint">
                    {[`${length} min`, money(price)].filter(Boolean).join(", ")}. {teacher ? `${teacher} confirms each request.` : "Each request is confirmed by hand."}
                  </span>
                </div>
                <button
                  className="btn-primary"
                  disabled={!slot}
                  onClick={() => {
                    setError("");
                    setStep("details");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  Continue
                </button>
              </section>
            </div>
          </div>
        )}

        {info && step === "details" && (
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
              <div>
                <b>{when}</b>
                <span className="faint">
                  {title}, {length} min
                </span>
              </div>
              {price !== undefined && <b className="book-summary-price">{money(price)}</b>}
            </div>
            <h1>About the dancer</h1>
            <div className="book-name-row">
              <div className="field">
                <label className="label" htmlFor="bk-name">Dancer&apos;s name</label>
                <input id="bk-name" className="input" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="bk-age">Age</label>
                <input id="bk-age" className="input" type="number" inputMode="numeric" min={3} max={99} value={form.age} onChange={(e) => set("age", e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="bk-parent">
                Parent&apos;s name <span className="book-optional">(optional)</span>
              </label>
              <input id="bk-parent" className="input" value={form.parentName} onChange={(e) => set("parentName", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="bk-email">Email</label>
              <input id="bk-email" className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
              <p className="field-note">Booked before? Use the same email so your lessons stay together.</p>
            </div>
            <div className="field">
              <label className="label" htmlFor="bk-phone">
                Phone {!texting && <span className="book-optional">(optional)</span>}
              </label>
              <input id="bk-phone" className="input" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <div className="field">
              <span className="label" id="bk-contact">Send my confirmation and Zoom link by</span>
              <div className="book-lengths book-contact" role="radiogroup" aria-labelledby="bk-contact">
                {CONTACT_PREFS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={form.contactPref === c} onClick={() => set("contactPref", c)}>
                    <span>{CONTACT_LABEL[c]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="bk-goal">
                What do you want to work on? <span className="book-optional">(optional)</span>
              </label>
              <textarea id="bk-goal" className="input" rows={3} value={form.goal} onChange={(e) => set("goal", e.target.value)} />
            </div>
            {/* Hidden from people; only bots fill it in. */}
            <div className="book-trap" aria-hidden="true">
              <label htmlFor="bk-website">Website</label>
              <input id="bk-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} />
            </div>
            {error && <p className="error">{error}</p>}
            <p className="faint book-fine">Nothing is booked until {who} approves it.</p>
            <button className="btn-primary book-send" type="submit" disabled={sending}>
              {sending && <Spinner />}
              {sending ? "Sending" : "Send request"}
            </button>
          </form>
        )}

        {info && step === "sent" && slot && length && (
          <section className="tile book-card book-center">
            <span className="book-check" aria-hidden="true">
              <IconCheck size={28} />
            </span>
            <h1>Request sent</h1>
            <p className="book-sent-note">
              {info.confirmWithin ? `${teacher ?? "Your teacher"} ${CONFIRM_LABEL[info.confirmWithin].toLowerCase()}.` : `${teacher ?? "Your teacher"} will look at it soon.`}{" "}
              Watch for {texting ? "a text" : "an email"} at <b>{texting ? form.phone : form.email}</b>
              {form.contactPref === "both" && (
                <>
                  {" "}
                  and an email at <b>{form.email}</b>
                </>
              )}{" "}
              with the confirmation and Zoom link.
            </p>
            <div className="book-summary">
              <div>
                <b>{when}</b>
                <span className="faint">
                  {title}, {length} min
                </span>
              </div>
              {price !== undefined && <b className="book-summary-price">{money(price)}</b>}
            </div>
            {(info.venmo || info.paymentNote) && (
              <div className="book-paying">
                <b>Paying</b>
                <span>
                  {info.venmo && (
                    <>
                      Pay {price !== undefined ? `${money(price)} ` : ""}by Venmo to <b>@{info.venmo}</b>.{" "}
                    </>
                  )}
                  {info.paymentNote}
                </span>
              </div>
            )}
            <a className="btn-primary book-send book-cal" href={calHref} download="lesson-request.ics">
              <IconCalendarPlus size={17} aria-hidden />
              Add to my calendar
            </a>
            <span className="faint book-fine">Saved as requested until it&apos;s confirmed.</span>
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
    </>
  );
}
