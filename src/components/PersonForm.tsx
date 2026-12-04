"use client";

import { Spinner } from "./Loading";
import { useState } from "react";
import { api } from "@/lib/client";
import { localTimeZone, zoneOptions } from "@/lib/tz";
import { CONTACT_LABEL, CONTACT_PREFS, LEVELS, STUDENT_STATUS, type ContactPref, type Dancer, type Level, type StudentStatus } from "@/lib/types";
import Modal from "./Modal";
import Switch from "./Switch";

interface Props {
  kind: "dancer" | "choreographer";
  person: (Partial<Dancer> & { id: string; name: string }) | null;
  /** New dancers start as private students, from the Lessons section. */
  asStudent?: boolean;
  /** Whether the student fields can be shown, when Lessons is on. */
  lessons?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const STATUS_NAME: Record<StudentStatus, string> = { active: "Active", waitlist: "Waitlist", paused: "Paused", past: "Past" };

export default function PersonForm({ kind, person, asStudent, lessons, onClose, onSaved }: Props) {
  const [name, setName] = useState(person?.name ?? "");
  const [birthdate, setBirthdate] = useState(person?.birthdate ?? "");
  const [age, setAge] = useState(person?.age != null ? String(person.age) : "");
  // Use the age field when there's an age but no birthdate.
  const [useAge, setUseAge] = useState(!person?.birthdate && person?.age != null);
  const [student, setStudent] = useState({
    isStudent: person?.isStudent ?? asStudent ?? false,
    email: person?.email ?? "",
    parentName: person?.parentName ?? "",
    phone: person?.phone ?? "",
    contactPref: (person?.contactPref ?? null) as ContactPref | null,
    timeZone: person?.timeZone ?? (asStudent ? localTimeZone() : ""),
    level: person?.level ?? null,
    wantsToWorkOn: person?.wantsToWorkOn ?? "",
    healthNotes: person?.healthNotes ?? "",
    studentStatus: person?.studentStatus ?? "active",
    studentNotes: person?.studentNotes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const label = kind === "dancer" ? (student.isStudent && (asStudent || person?.isStudent) ? "student" : "dancer") : "choreographer";
  const base = kind === "dancer" ? "/api/dancers" : "/api/choreographers";
  const setS = <K extends keyof typeof student>(key: K, value: (typeof student)[K]) => setStudent((s) => ({ ...s, [key]: value }));
  // Student details are kept even when the switch is off, so turning it back on loses nothing.
  const showStudent = kind === "dancer" && (lessons || student.isStudent);

  const save = async () => {
    if (!name.trim()) return setError("Add a name");
    setSaving(true);
    setError("");
    const body =
      kind === "dancer"
        ? { name, birthdate: useAge ? null : birthdate || null, age: useAge && age ? Number(age) : null, ...student }
        : { name };
    try {
      if (person) await api.patch(`${base}/${person.id}`, body);
      else await api.post(base, body);
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={person ? `Edit ${label}` : `New ${label}`}
      onClose={onClose}
      wide={showStudent && student.isStudent}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving && <Spinner />}
            {saving ? "Saving" : `Save ${label}`}
          </button>
        </>
      }
    >
      <div className="field">
        <label className="label" htmlFor="person-name">Full name</label>
        <input
          id="person-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          autoFocus
        />
      </div>
      {kind === "dancer" && (
        <div className="field">
          <div className="label">
            <span>{useAge ? "Age" : "Birthdate"}</span>
            <button type="button" className="text-btn" onClick={() => setUseAge(!useAge)}>
              {useAge ? "Use birthdate instead" : "Don't know it? Set an age"}
            </button>
          </div>
          {useAge ? (
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              aria-label="Age"
            />
          ) : (
            <input
              className="input"
              type="date"
              value={birthdate}
              onChange={(e) => setBirthdate(e.target.value)}
              aria-label="Birthdate"
            />
          )}
        </div>
      )}

      {showStudent && (
        <div className="switch-row student-switch">
          <span style={{ flex: 1 }}>
            <span className="switch-name">Private student</span>
            <span className="switch-desc">Takes one on one lessons with you. Shows in Lessons, Students.</span>
          </span>
          <Switch on={student.isStudent} label="Private student" onFlip={() => setS("isStudent", !student.isStudent)} />
        </div>
      )}

      {showStudent && student.isStudent && (
        <>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="student-email">Email</label>
              <input id="student-email" className="input" type="email" autoComplete="off" value={student.email} onChange={(e) => setS("email", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="student-parent">Parent name</label>
              <input id="student-parent" className="input" value={student.parentName} onChange={(e) => setS("parentName", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="student-phone">Phone</label>
              <input id="student-phone" className="input" type="tel" value={student.phone} onChange={(e) => setS("phone", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="student-zone">Time zone</label>
              <select id="student-zone" className="input" value={student.timeZone} onChange={(e) => setS("timeZone", e.target.value)}>
                <option value="">Not set</option>
                {zoneOptions([student.timeZone]).map((z) => (
                  <option key={z.value} value={z.value}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="student-contact">Send links by</label>
              <select
                id="student-contact"
                className="input"
                value={student.contactPref ?? ""}
                onChange={(e) => setS("contactPref", (e.target.value || null) as ContactPref | null)}
              >
                <option value="">Not set</option>
                {CONTACT_PREFS.map((c) => (
                  <option key={c} value={c}>
                    {CONTACT_LABEL[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="student-level">Level</label>
              <select id="student-level" className="input" value={student.level ?? ""} onChange={(e) => setS("level", (e.target.value || null) as Level | null)}>
                <option value="">Not set</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="student-status">Status</label>
              <select id="student-status" className="input" value={student.studentStatus} onChange={(e) => setS("studentStatus", e.target.value as StudentStatus)}>
                {STUDENT_STATUS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_NAME[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="student-goal">Wants to work on</label>
            <textarea id="student-goal" className="input" rows={2} value={student.wantsToWorkOn} onChange={(e) => setS("wantsToWorkOn", e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="student-health">Health notes</label>
            <textarea id="student-health" className="input" rows={2} value={student.healthNotes} onChange={(e) => setS("healthNotes", e.target.value)} />
            <p className="field-note">For example an old injury to ease in around. Only you can see this.</p>
          </div>
          <div className="field">
            <label className="label" htmlFor="student-notes">Notes</label>
            <textarea id="student-notes" className="input" rows={2} value={student.studentNotes} onChange={(e) => setS("studentNotes", e.target.value)} />
            <p className="field-note">Just for you, like where they asked about lessons and when you reached out.</p>
          </div>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
