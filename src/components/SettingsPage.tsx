"use client";

import {
  IconArrowLeft,
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconCopy,
} from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { zoneName, zoneOptions } from "@/lib/tz";
import type { AppData, LessonSettings, SectionKey, Settings } from "@/lib/types";
import { bookingUrl } from "./AvailabilityView";
import { Spinner } from "./Loading";
import Switch from "./Switch";

export type SettingsGroup = "you" | "sections" | "calendar" | "lessons" | "account" | "help";
type Group = SettingsGroup;
type Calendar = { status: "loading" } | { status: "off" } | { status: "on"; name: string };
type Status = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

interface Props {
  data: AppData;
  /** Opens on a group, such as "calendar" from Home's Connect a calendar. */
  start?: Group;
  onClose: () => void;
  onSettings: (settings: Settings) => void;
  onLessonSettings: (settings: LessonSettings) => void;
  onName: (name: string | null) => void;
  onAvailability: () => void;
}

const SECTIONS: Record<SectionKey, { name: string; desc: string }> = {
  dances: { name: "Dances", desc: "Competition dances, dancers, choreographers and solo payments" },
  combos: { name: "Combos", desc: "Quick class combos with a date, song and notes, grouped by class" },
  lessons: { name: "Lessons", desc: "Private Zoom lessons, students, availability and a booking page" },
};

export default function SettingsPage({ data, start, onClose, onSettings, onLessonSettings, onName, onAvailability }: Props) {
  const router = useRouter();
  const demo = data.mode === "demo";
  const [group, setGroup] = useState<Group>(start ?? "you");
  // On a phone the list shows first, then one group at a time.
  const [opened, setOpened] = useState(Boolean(start));
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [name, setName] = useState(data.who.name ?? "");
  const [zoom, setZoom] = useState(data.lessonSettings.defaultZoomUrl ?? "");
  const [calendar, setCalendar] = useState<Calendar>({ status: "loading" });
  const [link, setLink] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [calendarError, setCalendarError] = useState("");
  const [copied, setCopied] = useState(false);
  const [password, setPassword] = useState({ open: false, value: "", again: "" });
  const [deleting, setDeleting] = useState({ open: false, email: "", busy: false });
  const settings = data.settings;
  const lessonSettings = data.lessonSettings;

  useEffect(() => {
    api
      .get<{ connected: boolean; name?: string }>("/api/calendar")
      .then((r) => setCalendar(r.connected ? { status: "on", name: r.name ?? "Your calendar" } : { status: "off" }))
      .catch(() => setCalendar({ status: "off" }));
  }, []);

  /** Runs one save, showing Saving, then Saved or the error. */
  const save = async (work: () => Promise<void>) => {
    setStatus({ kind: "saving" });
    try {
      await work();
      setStatus({ kind: "saved" });
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
    }
  };

  const saveSettings = (next: Settings) => {
    onSettings(next);
    return save(async () => onSettings(await api.patch<Settings>("/api/settings", next)));
  };
  const saveLessonSettings = (next: LessonSettings) =>
    save(async () => onLessonSettings(await api.patch<LessonSettings>("/api/lesson-settings", next)));

  const flip = (key: SectionKey) => saveSettings({ ...settings, [key]: !settings[key] });
  const move = (key: SectionKey, by: -1 | 1) => {
    const order = [...settings.order];
    const i = order.indexOf(key);
    const j = i + by;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    saveSettings({ ...settings, order });
  };

  const saveName = () => {
    const next = name.trim();
    if (next === (data.who.name ?? "")) return;
    save(async () => {
      const r = await api.patch<{ firstName: string | null }>("/api/profile", { firstName: next });
      onName(r.firstName);
    });
  };

  const saveZoom = () => {
    if (zoom.trim() === (lessonSettings.defaultZoomUrl ?? "")) return;
    saveLessonSettings({ ...lessonSettings, defaultZoomUrl: zoom.trim() || null });
  };

  const connect = async () => {
    if (!link.trim()) return setCalendarError("Paste your calendar's secret address first");
    setConnecting(true);
    setCalendarError("");
    try {
      const r = await api.patch<{ name: string }>("/api/calendar", { url: link });
      setCalendar({ status: "on", name: r.name });
      setLink("");
      setStatus({ kind: "saved" });
    } catch (e) {
      setCalendarError((e as Error).message);
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    setConnecting(true);
    setCalendarError("");
    try {
      await api.del("/api/calendar");
      setCalendar({ status: "off" });
      setStatus({ kind: "saved" });
    } catch (e) {
      setCalendarError((e as Error).message);
    } finally {
      setConnecting(false);
    }
  };

  const copyLink = async () => {
    if (!lessonSettings.bookingSlug) return;
    try {
      await navigator.clipboard.writeText(bookingUrl(lessonSettings.bookingSlug));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatus({ kind: "error", message: "Couldn't copy. Your link is " + bookingUrl(lessonSettings.bookingSlug) });
    }
  };

  const setNewPassword = () => {
    if (password.value.length < 8) return setStatus({ kind: "error", message: "Use at least 8 characters for your password." });
    if (password.value !== password.again) return setStatus({ kind: "error", message: "The two passwords don't match yet." });
    save(async () => {
      await api.post("/api/auth/password", { password: password.value });
      setPassword({ open: false, value: "", again: "" });
    });
  };

  const signOutEverywhere = async () => {
    setStatus({ kind: "saving" });
    try {
      await api.post("/api/auth/logout", { everywhere: true });
      router.replace("/welcome");
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
    }
  };

  const deleteAccount = async () => {
    setDeleting((d) => ({ ...d, busy: true }));
    try {
      await api.post("/api/account/delete", { email: deleting.email });
      router.replace("/welcome");
    } catch (e) {
      setStatus({ kind: "error", message: (e as Error).message });
      setDeleting((d) => ({ ...d, busy: false }));
    }
  };

  const onCount = settings.order.filter((k) => settings[k]).length;
  const providers = data.who.signIn;
  const usesGoogle = providers.includes("google");
  const hasPassword = providers.includes("email");
  const groups: { id: Group; name: string; hint: string }[] = [
    { id: "you", name: "You", hint: [data.who.name, zoneName(lessonSettings.timeZone)].filter(Boolean).join(", ") },
    { id: "sections", name: "Sections", hint: onCount === 0 ? "All off" : `${onCount} on` },
    { id: "calendar", name: "Calendar", hint: calendar.status === "on" ? "Connected" : calendar.status === "off" ? "Not connected" : "" },
    { id: "lessons", name: "Lessons", hint: !settings.lessons ? "Off" : lessonSettings.bookingOpen ? "Booking page open" : "Booking page closed" },
    { id: "account", name: "Account", hint: demo ? "Demo" : usesGoogle ? "Google" : "Email" },
    { id: "help", name: "Help", hint: "" },
  ];
  const pick = (g: Group) => {
    setGroup(g);
    setOpened(true);
    setStatus({ kind: "idle" });
  };
  const ordered = settings.order.map((k) => ({ key: k, ...SECTIONS[k] }));

  return (
    <div className={`settings-page${opened ? " opened" : ""}`}>
      <div className="settings-head">
        <div>
          <h1>Settings</h1>
          <p>Changes save as you go.</p>
        </div>
        <span className={`save-state${status.kind === "error" ? " error" : ""}`} role="status">
          {status.kind === "saving" && (
            <>
              <Spinner /> Saving
            </>
          )}
          {status.kind === "saved" && (
            <>
              <IconCheck size={14} stroke={2.4} /> Saved
            </>
          )}
          {status.kind === "idle" && "All changes saved"}
          {status.kind === "error" && status.message}
        </span>
        <button className="btn settings-done" onClick={onClose}>
          Done
        </button>
      </div>

      <div className="settings-body">
        <nav className="tile settings-nav" aria-label="Settings">
          {groups.map((g) => (
            <button key={g.id} aria-current={group === g.id ? "page" : undefined} onClick={() => pick(g.id)}>
              <span className="settings-nav-name">{g.name}</span>
              <span className="settings-nav-hint">{g.hint}</span>
              <IconChevronRight size={15} className="settings-nav-go" aria-hidden />
            </button>
          ))}
        </nav>

        <section className="tile settings-panel" aria-label={groups.find((g) => g.id === group)?.name}>
          <button className="text-btn back-link settings-back" onClick={() => setOpened(false)}>
            <IconArrowLeft size={15} aria-hidden />
            Settings
          </button>

          {group === "you" && (
            <div className="settings-group">
              <h2>You</h2>
              <p className="settings-sub">Used across tempoh.</p>
              <div className="field">
                <label className="label" htmlFor="set-name">First name</label>
                <input
                  id="set-name"
                  className="input"
                  value={name}
                  disabled={demo}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
                <p className="field-note">
                  {demo ? "Your name can't be changed in the demo." : "Shows in your greeting and on your booking page."}
                </p>
              </div>
              <div className="field">
                <label className="label" htmlFor="set-zone">Time zone</label>
                <select
                  id="set-zone"
                  className="input"
                  value={lessonSettings.timeZone}
                  onChange={(e) => saveLessonSettings({ ...lessonSettings, timeZone: e.target.value })}
                >
                  {zoneOptions([lessonSettings.timeZone]).map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
                  ))}
                </select>
                <p className="field-note">Lesson times and your open booking hours use this.</p>
              </div>
            </div>
          )}

          {group === "sections" && (
            <div className="settings-group">
              <h2>Sections</h2>
              <p className="settings-sub">Turn on what you use, and set the order in the top bar and on Home. Turning one off deletes nothing.</p>
              <div className="switch-list">
                {ordered.map((s, i) => (
                  <div key={s.key} className="switch-row">
                    <span className="order-btns">
                      <button type="button" className="icon-toggle" onClick={() => move(s.key, -1)} disabled={i === 0} aria-label={`Move ${s.name} up`}>
                        <IconChevronUp size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-toggle"
                        onClick={() => move(s.key, 1)}
                        disabled={i === ordered.length - 1}
                        aria-label={`Move ${s.name} down`}
                      >
                        <IconChevronDown size={16} />
                      </button>
                    </span>
                    <span style={{ flex: 1 }}>
                      <span className="switch-name">{s.name}</span>
                      <span className="switch-desc">{s.desc}</span>
                    </span>
                    <Switch on={settings[s.key]} label={s.name} onFlip={() => flip(s.key)} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {group === "calendar" && (
            <div className="settings-group">
              <h2>Calendar</h2>
              <p className="settings-sub">Your week on Home, and busy times your booking page skips.</p>
              {calendar.status === "loading" && (
                <div className="switch-row">
                  <Spinner />
                  <span className="switch-desc" style={{ margin: 0 }}>
                    Checking your calendar
                  </span>
                </div>
              )}
              {calendar.status === "off" && (
                <form
                  className="calendar-connect"
                  onSubmit={(e) => {
                    e.preventDefault();
                    connect();
                  }}
                >
                  <div className="calendar-connect-head">
                    <span className="switch-name">Show a calendar on Home</span>
                    <a href="/guide#calendar" className="text-link">
                      How to, with pictures
                    </a>
                  </div>
                  <ol>
                    <li>In Google Calendar, open the calendar&apos;s Settings and sharing.</li>
                    <li>Under Integrate calendar, copy the Secret address in iCal format.</li>
                    <li>Paste it here. Apple Calendar and Outlook links work too.</li>
                  </ol>
                  <div className="calendar-input">
                    <input
                      className="input"
                      value={link}
                      onChange={(e) => {
                        setLink(e.target.value);
                        setCalendarError("");
                      }}
                      placeholder="https://calendar.google.com/calendar/ical/..."
                      aria-label="Calendar link"
                    />
                    <button className="btn-primary" type="submit" disabled={connecting}>
                      {connecting && <Spinner />}
                      Connect
                    </button>
                  </div>
                  <span className="switch-desc">This link works like a password, so tempoh keeps it encrypted.</span>
                </form>
              )}
              {calendar.status === "on" && (
                <div className="switch-row">
                  <span className="calendar-icon">
                    <IconCalendar size={18} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="switch-name">{calendar.name}</span>
                    <span className="switch-desc">Connected. View only.</span>
                  </span>
                  <button className="btn danger" onClick={disconnect} disabled={connecting}>
                    {connecting && <Spinner />}
                    Disconnect
                  </button>
                </div>
              )}
              {calendarError && <p className="error">{calendarError}</p>}
              <div className="switch-row">
                <span style={{ flex: 1 }}>
                  <span className="switch-name">Add tempoh due dates</span>
                  <span className="switch-desc">Dance due dates show next to your calendar events.</span>
                </span>
                <Switch on={settings.calendarDue} label="Add tempoh due dates" onFlip={() => saveSettings({ ...settings, calendarDue: !settings.calendarDue })} />
              </div>
            </div>
          )}

          {group === "lessons" && (
            <div className="settings-group">
              <h2>Lessons</h2>
              {!settings.lessons ? (
                <>
                  <p className="settings-sub">Lessons is off. Turn it on to track private Zoom lessons and share a booking page.</p>
                  <button className="btn-primary settings-cta" onClick={() => saveSettings({ ...settings, lessons: true })}>
                    Turn on Lessons
                  </button>
                </>
              ) : (
                <>
                  <p className="settings-sub">Defaults for private lessons. Hours and booking rules live in Lessons, Availability.</p>
                  <div className="field">
                    <label className="label" htmlFor="set-zoom">Default Zoom link</label>
                    <input
                      id="set-zoom"
                      className="input"
                      type="url"
                      inputMode="url"
                      value={zoom}
                      onChange={(e) => setZoom(e.target.value)}
                      onBlur={saveZoom}
                      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                    />
                    <p className="field-note">Fills in on new lessons and booking requests. Each lesson can change it.</p>
                  </div>
                  <div className="switch-row">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="switch-name">Booking page</span>
                      <span className="switch-desc">
                        {lessonSettings.bookingSlug
                          ? `${lessonSettings.bookingOpen ? "Open" : "Closed"} at /book/${lessonSettings.bookingSlug}`
                          : "No link yet. Pick one in Availability."}
                      </span>
                    </span>
                    {lessonSettings.bookingSlug && (
                      <button className="btn" onClick={copyLink}>
                        <IconCopy size={14} />
                        {copied ? "Copied" : "Copy link"}
                      </button>
                    )}
                  </div>
                  <button className="help-row" onClick={onAvailability}>
                    <span style={{ flex: 1, textAlign: "left" }}>
                      <span className="switch-name">Hours and booking rules</span>
                      <span className="switch-desc">Open Lessons, Availability</span>
                    </span>
                    <IconArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          )}

          {group === "account" && (
            <div className="settings-group">
              <h2>Account</h2>
              {demo ? (
                <p className="settings-sub">
                  You&apos;re trying the demo, so there&apos;s no account here.{" "}
                  <a className="link" href="/signup">
                    Create an account
                  </a>{" "}
                  to keep your own.
                </p>
              ) : (
                <>
                  <p className="settings-sub">How you sign in to tempoh.</p>
                  <div className="switch-row">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="switch-desc" style={{ marginTop: 0 }}>Email</span>
                      <span className="switch-name account-email">{data.who.email}</span>
                      <span className="switch-desc">
                        Signs in with {[usesGoogle ? "Google" : null, hasPassword ? "email and password" : null].filter(Boolean).join(" or ") || "email"}
                      </span>
                    </span>
                  </div>

                  <div className="switch-row account-row">
                    <span style={{ flex: 1 }}>
                      <span className="switch-name">Password</span>
                      <span className="switch-desc">
                        {hasPassword ? "Change the password you sign in with." : "Add one so you can also sign in with your email."}
                      </span>
                    </span>
                    {!password.open && (
                      <button className="btn" onClick={() => setPassword({ open: true, value: "", again: "" })}>
                        {hasPassword ? "Change password" : "Set a password"}
                      </button>
                    )}
                  </div>
                  {password.open && (
                    <form
                      className="account-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setNewPassword();
                      }}
                    >
                      <div className="form-grid">
                        <div className="field">
                          <label className="label" htmlFor="set-pass">New password</label>
                          <input id="set-pass" className="input" type="password" autoComplete="new-password" value={password.value} onChange={(e) => setPassword((p) => ({ ...p, value: e.target.value }))} />
                        </div>
                        <div className="field">
                          <label className="label" htmlFor="set-pass2">Type it again</label>
                          <input id="set-pass2" className="input" type="password" autoComplete="new-password" value={password.again} onChange={(e) => setPassword((p) => ({ ...p, again: e.target.value }))} />
                        </div>
                      </div>
                      <div className="account-actions">
                        <button type="button" className="btn" onClick={() => setPassword({ open: false, value: "", again: "" })}>
                          Cancel
                        </button>
                        <button type="submit" className="btn-primary">
                          Save password
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="switch-row account-row">
                    <span style={{ flex: 1 }}>
                      <span className="switch-name">Sign out everywhere</span>
                      <span className="switch-desc">This browser, your phone, the Mac app and anywhere else you&apos;re signed in.</span>
                    </span>
                    <button className="btn" onClick={signOutEverywhere}>
                      Sign out everywhere
                    </button>
                  </div>

                  {!deleting.open ? (
                    <button className="text-btn delete-link" onClick={() => setDeleting({ open: true, email: "", busy: false })}>
                      Delete my account
                    </button>
                  ) : (
                    <div className="delete-box">
                      <span className="switch-name">Delete my account</span>
                      <p>
                        This deletes your account and everything in it for good: dances, dancers, choreographers, combos, classes,
                        lessons, students, settings and your uploaded songs. It can&apos;t be undone.
                      </p>
                      <div className="field">
                        <label className="label" htmlFor="set-delete">Type {data.who.email} to confirm</label>
                        <input
                          id="set-delete"
                          className="input"
                          type="email"
                          autoComplete="off"
                          value={deleting.email}
                          onChange={(e) => setDeleting((d) => ({ ...d, email: e.target.value }))}
                        />
                      </div>
                      <div className="account-actions">
                        <button className="btn" onClick={() => setDeleting({ open: false, email: "", busy: false })}>
                          Keep my account
                        </button>
                        <button
                          className="btn danger-solid"
                          disabled={deleting.busy || deleting.email.trim().toLowerCase() !== (data.who.email ?? "").toLowerCase()}
                          onClick={deleteAccount}
                        >
                          {deleting.busy && <Spinner />}
                          Delete everything
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {group === "help" && (
            <div className="settings-group">
              <h2>Help</h2>
              <p className="settings-sub">Step by step, with pictures.</p>
              <a className="help-row" href="/guide">
                <span className="help-mark">?</span>
                <span style={{ flex: 1 }}>
                  <span className="switch-name">How tempoh works</span>
                  <span className="switch-desc">Dances, combos, lessons, your booking page and more.</span>
                </span>
                <IconArrowRight size={16} />
              </a>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
