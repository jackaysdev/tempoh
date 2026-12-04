"use client";

import { IconArrowLeft, IconPencil } from "@tabler/icons-react";
import { useState } from "react";
import { dancerAge } from "@/lib/derive";
import { endOf, isBillable, lessonTimes, STATUS_COLORS, STATUS_LABEL } from "@/lib/lessons";
import { sameClock, zoneName } from "@/lib/tz";
import type { Dancer, Lesson, LessonSettings, StudentStatus } from "@/lib/types";

interface Props {
  students: Dancer[];
  lessons: Lesson[];
  settings: LessonSettings;
  open: Dancer | null;
  onOpen: (student: Dancer | null) => void;
  onEdit: (student: Dancer) => void;
  onLesson: (lesson: Lesson) => void;
  onNewLesson: (student: Dancer) => void;
}

const STATUS_NAME: Record<StudentStatus, string> = { active: "Active", paused: "Paused", past: "Past" };

/** Paid up, or how many lessons are still owed. */
function payment(lessons: Lesson[]) {
  const owed = lessons.filter((l) => isBillable(l) && !l.paid);
  const methods = lessons.map((l) => l.paymentMethod).filter(Boolean);
  const usual = methods.sort((a, b) => methods.filter((m) => m === b).length - methods.filter((m) => m === a).length)[0];
  const billed = lessons.filter(isBillable).length;
  return {
    paidUp: owed.length === 0,
    headline: owed.length === 0 ? "Paid up" : `${owed.length} unpaid`,
    detail:
      billed === 0
        ? "No finished lessons yet."
        : `${billed} ${billed === 1 ? "lesson" : "lessons"}${owed.length === 0 ? ", all paid" : `, ${owed.length} still to pay`}.${usual ? ` Usually pays by ${usual}.` : ""}`,
  };
}

function StudentPage({ student, lessons, settings, onBack, onEdit, onLesson, onNewLesson }: {
  student: Dancer;
  lessons: Lesson[];
  settings: LessonSettings;
  onBack: () => void;
  onEdit: () => void;
  onLesson: (l: Lesson) => void;
  onNewLesson: () => void;
}) {
  const mine = lessons.filter((l) => l.dancerId === student.id).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const age = dancerAge(student);
  const zone = student.timeZone;
  const pay = payment(mine);
  const [now] = useState(() => Date.now());
  const done = mine.filter((l) => l.status === "done").length;
  const upcoming = mine.filter((l) => (l.status === "scheduled" || l.status === "requested") && endOf(l) > now).length;
  const about = [
    age !== null ? `Age ${age}` : null,
    student.level?.toLowerCase(),
    zone ? (sameClock(zone, settings.timeZone) ? `${zoneName(zone)} time, same as you` : `${zoneName(zone)} time`) : null,
  ]
    .filter(Boolean)
    .join(", ");
  const details: [string, string | null][] = [
    ["Email", student.email],
    ["Parent", student.parentName],
    ["Phone", student.phone],
    ["Wants to work on", student.wantsToWorkOn || null],
    ["Health notes", student.healthNotes || null],
  ];

  return (
    <div className="student-page">
      <button className="text-btn back-link" onClick={onBack}>
        <IconArrowLeft size={15} aria-hidden />
        All students
      </button>
      <section className="tile student-head">
        <span className="student-initials" aria-hidden="true">
          {student.name
            .split(/\s+/)
            .map((p) => p[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </span>
        <div className="student-title">
          <h2>
            {student.name}
            <span className="soft-chip">{STATUS_NAME[student.studentStatus]}</span>
          </h2>
          <p>{about || "Add their age, level and time zone with Edit."}</p>
        </div>
        <button className="btn" onClick={onEdit}>
          <IconPencil size={14} />
          Edit
        </button>
        <button className="btn-primary" onClick={onNewLesson}>
          New lesson
        </button>
      </section>

      <div className="student-cols">
        <div className="student-side">
          <section className="tile student-card">
            <h3>Payments</h3>
            <span className={`student-pay${pay.paidUp ? "" : " owed"}`}>{pay.headline}</span>
            <span className="faint">{pay.detail}</span>
          </section>
          <section className="tile student-card">
            <h3>Details</h3>
            <dl className="student-details">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className={value ? "" : "faint"}>{value ?? "Not added"}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="tile student-card student-timeline">
          <div className="student-timeline-head">
            <h3>Lessons, newest first</h3>
            <span className="faint">
              {done} done{upcoming ? `, ${upcoming} upcoming` : ""}
            </span>
          </div>
          {mine.length === 0 && <p className="faint">No lessons yet.</p>}
          {mine.map((l) => {
            const t = lessonTimes(l, settings.timeZone, student);
            const color = STATUS_COLORS[l.status];
            return (
              <article key={l.id} className="timeline-item">
                <div className="timeline-when">
                  <b>{t.day}</b>
                  <span>
                    {t.mine}, {l.lengthMin} min
                  </span>
                </div>
                <div className="timeline-body">
                  <div className="timeline-chips">
                    <button className="text-btn" onClick={() => onLesson(l)}>
                      Open lesson
                    </button>
                    <span className="pay-chip">{l.paid ? "Paid" : isBillable(l) ? "Unpaid" : "Not paid yet"}</span>
                    <span className="status-chip" style={{ background: color.bg, color: color.fg }}>
                      {STATUS_LABEL[l.status]}
                    </span>
                  </div>
                  {(l.notes || l.requestNote) && <p className="timeline-notes">{l.notes || `Request: ${l.requestNote}`}</p>}
                  {l.homePlan && (
                    <p className="timeline-home">
                      <b>At home:</b> {l.homePlan}
                    </p>
                  )}
                  {l.videoUrl && (
                    <a className="text-link" href={l.videoUrl} target="_blank" rel="noopener noreferrer">
                      Watch recording
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}

export default function StudentsView({ students, lessons, settings, open, onOpen, onEdit, onLesson, onNewLesson }: Props) {
  const [search, setSearch] = useState("");
  const [now] = useState(() => Date.now());
  if (open) {
    const current = students.find((s) => s.id === open.id) ?? open;
    return (
      <StudentPage
        student={current}
        lessons={lessons}
        settings={settings}
        onBack={() => onOpen(null)}
        onEdit={() => onEdit(current)}
        onLesson={onLesson}
        onNewLesson={() => onNewLesson(current)}
      />
    );
  }

  const q = search.trim().toLowerCase();
  const order: Record<StudentStatus, number> = { active: 0, paused: 1, past: 2 };
  const shown = students
    .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.email ?? "").includes(q))
    .sort((a, b) => order[a.studentStatus] - order[b.studentStatus] || a.name.localeCompare(b.name));

  return (
    <>
      <div className="filters">
        <input
          className="input"
          style={{ maxWidth: 280, border: "none" }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search students"
          aria-label="Search students"
        />
      </div>
      {shown.length === 0 ? (
        <div className="tile empty-state">
          {students.length === 0
            ? "No private students yet. Add one with New student, or mark a dancer as a private student."
            : "Nobody matches that search."}
        </div>
      ) : (
        <div className="list">
          {shown.map((s) => {
            const mine = lessons.filter((l) => l.dancerId === s.id);
            const next = mine
              .filter((l) => (l.status === "scheduled" || l.status === "requested") && endOf(l) > now)
              .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
            const pay = payment(mine);
            const age = dancerAge(s);
            return (
              <button key={s.id} className="row student-row" onClick={() => onOpen(s)}>
                <span className="row-title">
                  <span>{s.name}</span>
                  <span className="card-meta">
                    {[age !== null ? `Age ${age}` : null, s.level, s.timeZone ? zoneName(s.timeZone) : null].filter(Boolean).join(", ") || "No details yet"}
                  </span>
                </span>
                <span className="row-sub">
                  {next ? `Next: ${lessonTimes(next, settings.timeZone, s).day}, ${lessonTimes(next, settings.timeZone, s).mine}` : "No lesson booked"}
                </span>
                <span className={`pay-chip${pay.paidUp ? " paid" : " owed"}`}>{pay.headline}</span>
                {s.studentStatus !== "active" && <span className="soft-chip">{STATUS_NAME[s.studentStatus]}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
