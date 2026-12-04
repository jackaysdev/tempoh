"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { STATUS_COLORS, STATUS_LABEL } from "@/lib/lessons";
import { dayIn, sameClock, timeIn, zoneName, zoneParts, zonedToUtc } from "@/lib/tz";
import {
  MAX_LESSON,
  MIN_LESSON,
  isLessonLength,
  LESSON_PAYMENT,
  LESSON_STATUS,
  type Dancer,
  type Lesson,
  type LessonInput,
  type LessonSettings,
} from "@/lib/types";
import DeleteButton from "./DeleteButton";
import { Spinner } from "./Loading";
import Modal from "./Modal";
import Switch from "./Switch";

interface Props {
  lesson: Lesson | null;
  students: Dancer[];
  settings: LessonSettings;
  /** Starts a new lesson with this student picked. */
  studentId?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The next half hour from now, for a new lesson's default time. */
function nextHalfHour(zone: string) {
  const ms = Math.ceil((Date.now() + 15 * 60000) / 1800000) * 1800000;
  const p = zoneParts(ms, zone);
  return { date: p.date, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

export default function LessonForm({ lesson, students, settings, studentId, onClose, onSaved }: Props) {
  const zone = settings.timeZone;
  const startParts = lesson ? zoneParts(Date.parse(lesson.startsAt), zone) : null;
  const fallback = nextHalfHour(zone);
  const [dancerId, setDancerId] = useState(lesson?.dancerId ?? studentId ?? students[0]?.id ?? "");
  const [date, setDate] = useState(startParts?.date ?? fallback.date);
  const [time, setTime] = useState(startParts ? `${pad(startParts.hour)}:${pad(startParts.minute)}` : fallback.time);
  const [form, setForm] = useState({
    lengthMin: lesson?.lengthMin ?? settings.lengths[0] ?? 45,
    zoomUrl: lesson ? (lesson.zoomUrl ?? "") : (settings.defaultZoomUrl ?? ""),
    status: lesson?.status ?? "scheduled",
    notes: lesson?.notes ?? "",
    homePlan: lesson?.homePlan ?? "",
    videoUrl: lesson?.videoUrl ?? "",
    paid: lesson?.paid ?? false,
    paymentMethod: lesson?.paymentMethod ?? null,
  } as Omit<LessonInput, "dancerId" | "startsAt" | "zoomUrl" | "videoUrl"> & { zoomUrl: string; videoUrl: string });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const student = students.find((s) => s.id === dancerId);
  const startMs = date && time ? zonedToUtc(date, time, zone) : NaN;
  const theirZone = student?.timeZone;
  const theirTime =
    Number.isFinite(startMs) && theirZone && !sameClock(zone, theirZone, startMs)
      ? `${dayIn(startMs, theirZone)}, ${timeIn(startMs, theirZone)} for ${student!.name.split(/\s+/)[0]} (${zoneName(theirZone)})`
      : null;

  const save = async () => {
    if (!dancerId) return setError("Pick a student");
    if (!Number.isFinite(startMs)) return setError("Pick a date and time");
    setSaving(true);
    setError("");
    const body = { ...form, dancerId, startsAt: new Date(startMs).toISOString() };
    try {
      if (lesson) await api.patch(`/api/lessons/${lesson.id}`, body);
      else await api.post("/api/lessons", body);
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const title = lesson && student ? `${student.name}, ${dayIn(lesson.startsAt, zone)}` : "New lesson";

  return (
    <Modal
      title={title}
      subtitle={`Times are yours (${zoneName(zone)})`}
      onClose={onClose}
      wide
      footer={
        <>
          {lesson && (
            <DeleteButton
              label={`the lesson on ${dayIn(lesson.startsAt, zone)}`}
              onDelete={async () => {
                await api.del(`/api/lessons/${lesson.id}`);
                onSaved();
                onClose();
              }}
            />
          )}
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving && <Spinner />}
            {saving ? "Saving" : "Save lesson"}
          </button>
        </>
      }
    >
      <section className="form-section">
        <h3>Lesson</h3>
        {students.length === 0 ? (
          <p className="demo-note">Add a private student first, in Lessons, Students.</p>
        ) : (
          <div className="form-grid three">
            <div className="field">
              <label className="label" htmlFor="lesson-student">Student</label>
              <select id="lesson-student" className="input" value={dancerId} onChange={(e) => setDancerId(e.target.value)}>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="lesson-date">Date</label>
              <input id="lesson-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="lesson-time">Time, yours</label>
              <input id="lesson-time" className="input" type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
        )}
        {theirTime && <p className="field-note">{theirTime}</p>}
        <div className="field">
          <div className="label">Length</div>
          <div className="choices" role="group" aria-label="Length">
            {[...new Set([...settings.lengths, ...(lesson ? [lesson.lengthMin] : []), form.lengthMin])]
              .filter(isLessonLength)
              .sort((x, y) => x - y)
              .map((m) => (
                <button key={m} type="button" className="choice" aria-pressed={form.lengthMin === m} onClick={() => set("lengthMin", m)}>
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
              value={form.lengthMin || ""}
              aria-label="Length in minutes"
              onChange={(e) => set("lengthMin", Number(e.target.value))}
            />
            <span className="faint">min</span>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="lesson-zoom">Zoom link</label>
          <input id="lesson-zoom" className="input" type="url" inputMode="url" value={form.zoomUrl} onChange={(e) => set("zoomUrl", e.target.value)} />
          <p className="field-note">Starts as your default link from Settings. Change it here for just this lesson.</p>
        </div>
      </section>

      <section className="form-section">
        <h3>Status</h3>
        <div className="choices" role="group" aria-label="Status">
          {LESSON_STATUS.map((s) => (
            <button
              key={s}
              type="button"
              className="choice status-choice"
              aria-pressed={form.status === s}
              style={{ background: STATUS_COLORS[s].bg, color: STATUS_COLORS[s].fg }}
              onClick={() => set("status", s)}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        {lesson?.requestNote && (
          <p className="field-note">
            From their request: {lesson.requestNote}
          </p>
        )}
      </section>

      <section className="form-section">
        <h3>Notes</h3>
        <div className="field">
          <label className="label" htmlFor="lesson-notes">What we worked on</label>
          <textarea id="lesson-notes" className="input" rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="lesson-home">At home stretch plan</label>
          <textarea id="lesson-home" className="input" rows={3} value={form.homePlan} onChange={(e) => set("homePlan", e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="lesson-video">Recording or video link</label>
          <input id="lesson-video" className="input" type="url" inputMode="url" value={form.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} />
        </div>
      </section>

      <section className="form-section">
        <h3>Payment</h3>
        <div className="switch-row">
          <span style={{ flex: 1 }}>
            <span className="switch-name">Paid</span>
            <span className="switch-desc">Each lesson is paid or unpaid.</span>
          </span>
          <Switch on={form.paid} label="Paid" onFlip={() => set("paid", !form.paid)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="lesson-method">Payment method</label>
          <select
            id="lesson-method"
            className="input"
            value={form.paymentMethod ?? ""}
            onChange={(e) => set("paymentMethod", (e.target.value || null) as LessonInput["paymentMethod"])}
          >
            <option value="">Not set</option>
            {LESSON_PAYMENT.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </section>

      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
