"use client";

import { IconArrowRight, IconCalendar, IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { LessonSettings, SectionKey, Settings } from "@/lib/types";
import { Spinner } from "./Loading";
import Modal from "./Modal";
import Switch from "./Switch";

interface Props {
  settings: Settings;
  lessonSettings: LessonSettings;
  onClose: () => void;
  onSaved: (settings: Settings) => void;
}

const SECTIONS: { key: SectionKey; name: string; desc: string }[] = [
  { key: "dances", name: "Dances", desc: "Competition dances, dancers, choreographers and solo payments" },
  { key: "combos", name: "Combos", desc: "Quick class combos with a date, song and notes, grouped by class" },
  { key: "lessons", name: "Lessons", desc: "Private Zoom lessons, students, availability and a booking page" },
];

type Calendar = { status: "loading" } | { status: "off" } | { status: "on"; name: string };


export default function SettingsModal({ settings, lessonSettings, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState(settings);
  const [zoom, setZoom] = useState(lessonSettings.defaultZoomUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [calendar, setCalendar] = useState<Calendar>({ status: "loading" });
  const [link, setLink] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [calendarError, setCalendarError] = useState("");

  useEffect(() => {
    api
      .get<{ connected: boolean; name?: string }>("/api/calendar")
      .then((r) => setCalendar(r.connected ? { status: "on", name: r.name ?? "Your calendar" } : { status: "off" }))
      .catch(() => setCalendar({ status: "off" }));
  }, []);

  const flip = (key: SectionKey) => setDraft((d) => ({ ...d, [key]: !d[key] }));

  /** Moves a section up or down; the top bar and Home follow this order. */
  const move = (key: SectionKey, by: -1 | 1) =>
    setDraft((d) => {
      const order = [...d.order];
      const i = order.indexOf(key);
      const j = i + by;
      if (i < 0 || j < 0 || j >= order.length) return d;
      [order[i], order[j]] = [order[j], order[i]];
      return { ...d, order };
    });
  const ordered = draft.order.map((k) => SECTIONS.find((s) => s.key === k)!).filter(Boolean);

  const connect = async () => {
    if (!link.trim()) return setCalendarError("Paste your calendar's secret address first");
    setConnecting(true);
    setCalendarError("");
    try {
      const r = await api.patch<{ name: string }>("/api/calendar", { url: link });
      setCalendar({ status: "on", name: r.name });
      setLink("");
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
    } catch (e) {
      setCalendarError((e as Error).message);
    } finally {
      setConnecting(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      // The default Zoom link lives with the lesson settings.
      if (draft.lessons && zoom.trim() !== (lessonSettings.defaultZoomUrl ?? "")) {
        await api.patch("/api/lesson-settings", { ...lessonSettings, defaultZoomUrl: zoom.trim() || null });
      }
      onSaved(await api.patch<Settings>("/api/settings", draft));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Settings"
      subtitle="Choose what tempoh tracks for you."
      onClose={onClose}
      headerAction={
        <a className="close help-btn" href="/guide" aria-label="How tempoh works" title="How tempoh works">
          ?
        </a>
      }
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving && <Spinner />}
            {saving ? "Saving" : "Save"}
          </button>
        </>
      }
    >
      <h3 className="settings-label">Sections</h3>
      <div className="switch-list">
        {ordered.map((s, i) => (
          <div key={s.key} className="switch-row">
            <span className="order-btns">
              <button
                type="button"
                className="icon-toggle"
                onClick={() => move(s.key, -1)}
                disabled={i === 0}
                aria-label={`Move ${s.name} up`}
              >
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
            <Switch on={draft[s.key]} label={s.name} onFlip={() => flip(s.key)} />
          </div>
        ))}
      </div>
      <p className="demo-note" style={{ padding: "8px 4px 0", margin: 0 }}>
        Turning a section off hides it, and nothing is deleted. Use the arrows to set the order in the top bar and on Home.
      </p>

      {draft.lessons && (
        <>
          <h3 className="settings-label">Lessons</h3>
          <div className="field" style={{ marginTop: 0 }}>
            <label className="label" htmlFor="settings-zoom">Default Zoom link</label>
            <input
              id="settings-zoom"
              className="input"
              type="url"
              inputMode="url"
              value={zoom}
              onChange={(e) => setZoom(e.target.value)}
            />
            <p className="field-note">Fills in on new lessons and booking requests. Each lesson can change it.</p>
          </div>
        </>
      )}

      <h3 className="settings-label">Calendar</h3>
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
          <span className="switch-desc">
            This link works like a password, so tempoh keeps it encrypted. You can reset it in Google any time.
          </span>
        </form>
      )}
      {calendar.status === "on" && (
        <div className="calendar-on">
          <div className="calendar-on-head">
            <span className="calendar-icon">
              <IconCalendar size={18} />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="switch-name">{calendar.name}</span>
              <span className="switch-desc">Shows on Home. View only.</span>
            </span>
            <button className="btn danger" onClick={disconnect} disabled={connecting}>
              {connecting && <Spinner />}
              Disconnect
            </button>
          </div>
          <div className="switch-row inner">
            <span style={{ flex: 1 }}>
              <span className="switch-name">Add tempoh due dates</span>
              <span className="switch-desc">Dance due dates show next to your calendar events</span>
            </span>
            <Switch
              on={draft.calendarDue}
              label="Add tempoh due dates"
              onFlip={() => setDraft({ ...draft, calendarDue: !draft.calendarDue })}
            />
          </div>
        </div>
      )}
      {calendarError && <p className="error">{calendarError}</p>}

      <a className="help-row" href="/guide">
        <span className="help-mark">?</span>
        <span style={{ flex: 1 }}>
          <span className="switch-name">Need a hand?</span>
          <span className="switch-desc">See how tempoh works, step by step.</span>
        </span>
        <IconArrowRight size={16} />
      </a>

      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
