"use client";

import { useState } from "react";
import { endOf, lessonTimes, dayLabel, STATUS_COLORS, STATUS_LABEL } from "@/lib/lessons";
import { readPref, writePref } from "@/lib/prefs";
import { LESSON_STATUS, type Dancer, type Lesson, type LessonSettings, type LessonStatus } from "@/lib/types";

interface Props {
  lessons: Lesson[];
  students: Dancer[];
  settings: LessonSettings;
  onOpen: (lesson: Lesson) => void;
  onStudent: (student: Dancer) => void;
}

const FILTERS = ["all", ...LESSON_STATUS] as const;
type Filter = (typeof FILTERS)[number];

/** One lesson as a row: your time, the student's time, what it's for, paid and status. */
export function LessonRow({
  lesson,
  student,
  settings,
  onOpen,
  onStudent,
}: {
  lesson: Lesson;
  student: Dancer | undefined;
  settings: LessonSettings;
  onOpen: (l: Lesson) => void;
  onStudent?: (s: Dancer) => void;
}) {
  const t = lessonTimes(lesson, settings.timeZone, student);
  const focus = lesson.notes || lesson.requestNote || student?.wantsToWorkOn || "";
  const color = STATUS_COLORS[lesson.status];
  const billable = lesson.status === "done" || lesson.status === "no_show";
  return (
    <div className="lesson-row">
      <button className="lesson-row-main" onClick={() => onOpen(lesson)} aria-label={`Open the lesson with ${student?.name ?? "a student"}, ${t.day} at ${t.mine}`}>
        <span className="lesson-when">
          <b>{t.mine}</b>
          <span>
            {dayLabel(lesson.startsAt, settings.timeZone)}, {lesson.lengthMin} min
          </span>
        </span>
        <span className="lesson-who">
          <b>{student?.name ?? "Removed student"}</b>
          <span>{t.theirs}</span>
        </span>
        <span className="lesson-focus">{focus}</span>
      </button>
      {onStudent && student && (
        <button className="text-btn lesson-student-link" onClick={() => onStudent(student)}>
          Student page
        </button>
      )}
      <span className={`pay-chip${lesson.paid ? " paid" : billable ? " owed" : ""}`}>
        {lesson.paid ? "Paid" : billable ? "Unpaid" : lesson.status === "cancelled" ? "No charge" : "Not paid yet"}
      </span>
      <span className="status-chip" style={{ background: color.bg, color: color.fg }}>
        {STATUS_LABEL[lesson.status]}
      </span>
    </div>
  );
}

export default function LessonsView({ lessons, students, settings, onOpen, onStudent }: Props) {
  const [filter, setFilterState] = useState<Filter>(() => readPref("lessonFilter", FILTERS, "all"));
  const setFilter = (f: Filter) => {
    setFilterState(f);
    writePref("lessonFilter", f);
  };
  const byId = new Map(students.map((s) => [s.id, s]));
  const [now] = useState(() => Date.now());
  const shown = lessons.filter((l) => filter === "all" || l.status === filter);
  const upcoming = shown.filter((l) => endOf(l) > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = shown.filter((l) => endOf(l) <= now).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const count = (s: LessonStatus) => lessons.filter((l) => l.status === s).length;

  const cards: { key: Filter; label: string; count: number; bar: string }[] = [
    { key: "all", label: "All lessons", count: lessons.length, bar: "currentColor" },
    ...LESSON_STATUS.map((s) => ({ key: s as Filter, label: STATUS_LABEL[s], count: count(s), bar: STATUS_COLORS[s].bg })),
  ];

  const group = (name: string, list: Lesson[], empty: string) => (
    <section className="tile lesson-group">
      <h2>{name}</h2>
      {list.length === 0 ? (
        <p className="faint lesson-empty">{empty}</p>
      ) : (
        list.map((l) => <LessonRow key={l.id} lesson={l} student={byId.get(l.dancerId)} settings={settings} onOpen={onOpen} onStudent={onStudent} />)
      )}
    </section>
  );

  return (
    <>
      <section className="stat-row lesson-stats" aria-label="Filter by status">
        {cards.map((c) => (
          <button key={c.key} className="stat" aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}>
            <span key={c.count} className="stat-count">
              {c.count}
            </span>
            <span className="stat-label">{c.label}</span>
            <span className="stat-bar" style={{ background: c.bar }} />
          </button>
        ))}
      </section>
      {lessons.length === 0 ? (
        <div className="tile empty-state">
          No lessons yet. Add one with New lesson, or share your booking link from Availability.
        </div>
      ) : (
        <>
          {group("Upcoming", upcoming, filter === "all" ? "Nothing coming up." : "No upcoming lessons with this status.")}
          {group("Past, newest first", past, filter === "all" ? "No past lessons yet." : "No past lessons with this status.")}
        </>
      )}
    </>
  );
}
