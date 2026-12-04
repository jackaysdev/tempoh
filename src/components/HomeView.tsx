"use client";

import { IconArrowRight, IconCopy, IconMail, IconMessage, IconPlus, IconVideo } from "@tabler/icons-react";
import { ageFrom } from "@/lib/derive";
import { CONTACT_LABEL } from "@/lib/types";
import { useState, type CSSProperties } from "react";
import { api } from "@/lib/client";
import {
  confirmationText,
  sendLinks,
  dayLabel,
  endOf,
  isBillable,
  lessonInput,
  lessonTimes,
  STATUS_COLORS,
  STATUS_LABEL,
} from "@/lib/lessons";
import { zoneParts } from "@/lib/tz";
import type { Dancer, Lesson, SectionKey } from "@/lib/types";
import { dateTile, formatDate, STAGE_COLORS, todayISO } from "@/lib/derive";
import { PROGRESS, type AppData } from "@/lib/types";
import WeekView from "./WeekView";

interface Props {
  data: AppData;
  firstName: string;
  onOpen: (section: "dances" | "combos") => void;
  onNew: (kind: "dance" | "combo" | "dancer" | "lesson") => void;
  onCalendar: () => void;
  onLesson: (lesson: Lesson) => void;
  onStudent: (student: Dancer) => void;
  onRefresh: () => Promise<void>;
  onNotice: (message: string) => void;
}

/** "starts in 25 min", "starts at 4:00 pm" or "is on now". */
function startsIn(lesson: Lesson, mine: string, now: number) {
  const start = Date.parse(lesson.startsAt);
  if (start <= now) return "is on now";
  const mins = Math.round((start - now) / 60000);
  if (mins < 60) return `starts in ${mins} min`;
  if (mins < 180) return `starts in ${Math.floor(mins / 60)} hr ${mins % 60 ? `${mins % 60} min` : ""}`.trim();
  return `starts at ${mine}`;
}

function LessonsHome({ data, firstName, onLesson, onStudent, onRefresh, onNotice }: Pick<Props, "data" | "firstName" | "onLesson" | "onStudent" | "onRefresh" | "onNotice">) {
  const { lessons, dancers, lessonSettings: settings } = data;
  const zone = settings.timeZone;
  const [busy, setBusy] = useState<string | null>(null);
  const [approved, setApproved] = useState<Lesson[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const byId = new Map(dancers.map((d) => [d.id, d]));

  const next = lessons
    .filter((l) => l.status === "scheduled" && endOf(l) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  const nextStudent = next ? byId.get(next.dancerId) : undefined;
  const nextTimes = next ? lessonTimes(next, zone, nextStudent) : null;

  const requests = lessons
    .filter((l) => l.status === "requested" && endOf(l) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const unpaid = lessons
    .filter((l) => isBillable(l) && !l.paid)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 4);
  const noNotes = lessons
    .filter((l) => l.status === "done" && !l.notes.trim())
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 3);
  const todo = requests.length + unpaid.length + noNotes.length;

  // This week, Monday to Sunday, in your own time zone.
  const today = zoneParts(now, zone);
  const mondayOffset = (today.weekday + 6) % 7;
  const weekStart = now - mondayOffset * 86400000 - (today.hour * 3600 + today.minute * 60) * 1000;
  const week = lessons
    .filter((l) => {
      const t = Date.parse(l.startsAt);
      return t >= weekStart - 3600000 && t < weekStart + 7 * 86400000;
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const update = async (lesson: Lesson, patch: Partial<Lesson>, failMessage: string) => {
    setBusy(lesson.id);
    try {
      await api.patch(`/api/lessons/${lesson.id}`, { ...lessonInput(lesson), ...patch });
      await onRefresh();
      return true;
    } catch (e) {
      onNotice(`${failMessage} ${(e as Error).message}`);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const approve = async (l: Lesson) => {
    if (await update(l, { status: "scheduled" }, "Couldn't approve the request.")) setApproved((a) => [...a, { ...l, status: "scheduled" }]);
  };

  const copyConfirmation = async (l: Lesson) => {
    try {
      await navigator.clipboard.writeText(confirmationText(l, byId.get(l.dancerId), settings, firstName || null));
      setCopied(l.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      onNotice("Couldn't copy the confirmation. Open the lesson to see the time and Zoom link.");
    }
  };

  return (
    <>
      <div className="lessons-home">
        <section className={`next-lesson${next ? "" : " empty"}`} aria-label="Next lesson">
          {next && nextTimes ? (
            <>
              <div className="next-top">
                <span>Next lesson, {startsIn(next, nextTimes.mine, now)}</span>
                <span className="next-chips">
                  <span className="status-chip" style={{ background: STATUS_COLORS.scheduled.bg, color: STATUS_COLORS.scheduled.fg }}>
                    Scheduled
                  </span>
                  <span className="next-chip">{next.paid ? `Paid${next.paymentMethod ? `, ${next.paymentMethod}` : ""}` : "Not paid yet"}</span>
                </span>
              </div>
              <div>
                <h2>{nextStudent?.name ?? "Student"}</h2>
                <p>
                  {dayLabel(next.startsAt, zone, now)}, {nextTimes.mine} your time
                  {nextTimes.theirs !== "Same time zone" ? `, ${nextTimes.theirs} for them` : ""}. {next.lengthMin} min.
                </p>
              </div>
              {(next.notes || nextStudent?.wantsToWorkOn) && (
                <div className="next-plan">
                  <span>{next.notes ? "Plan for this lesson" : "Wants to work on"}</span>
                  <p>{next.notes || nextStudent?.wantsToWorkOn}</p>
                </div>
              )}
              <div className="next-actions">
                {next.zoomUrl ? (
                  <a className="join-zoom" href={next.zoomUrl} target="_blank" rel="noopener noreferrer">
                    <IconVideo size={20} />
                    Join Zoom
                  </a>
                ) : (
                  <button className="join-zoom" onClick={() => onLesson(next)}>
                    Add a Zoom link
                  </button>
                )}
                {nextStudent && (
                  <button className="next-secondary" onClick={() => onStudent(nextStudent)}>
                    Open {nextStudent.name.split(/\s+/)[0]}&apos;s page
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="next-top">
                <span>Next lesson</span>
              </div>
              <h2>Nothing scheduled</h2>
              <p>Requests waiting for you show on the right.</p>
            </>
          )}
        </section>

        <section className="tile needs-you" aria-label="Needs you">
          <div className="needs-head">
            <h2>Needs you</h2>
            <span className="faint">{todo === 0 ? "All caught up" : `${todo} to do`}</span>
          </div>
          {approved.map((l) => {
            const st = byId.get(l.dancerId);
            const text = confirmationText(l, st, settings, firstName || null);
            const links = sendLinks(st, text, "Your lesson is confirmed");
            const pref = st?.contactPref ?? "email";
            const wantsText = pref !== "email" && links.sms;
            const wantsMail = pref !== "text" && links.mail;
            return (
              <div key={`ok-${l.id}`} className="need-request done">
                <div className="need-row-head">
                  <span className="need-title">Send {st?.name ?? "them"} the link</span>
                  <span className="status-chip" style={{ background: STATUS_COLORS.scheduled.bg, color: STATUS_COLORS.scheduled.fg }}>
                    Scheduled
                  </span>
                </div>
                <span className="need-sub">
                  {pref === "text" && st?.phone ? (
                    <>They asked for a text at <span className="nowrap">{st.phone}</span>.</>
                  ) : pref === "both" && st?.phone ? (
                    <>
                      They asked for a text at <span className="nowrap">{st.phone}</span> and an email at {st?.email}.
                    </>
                  ) : (
                    `They asked for an email${st?.email ? ` at ${st.email}` : ""}.`
                  )}{" "}
                  tempoh doesn&apos;t send it on its own yet.
                </span>
                <span className="need-label">Message</span>
                <div className="need-message">{text}</div>
                <div className="need-send">
                  {wantsText && (
                    <a className="btn-primary" href={links.sms!}>
                      <IconMessage size={15} aria-hidden />
                      Open in Messages
                    </a>
                  )}
                  {wantsMail && (
                    <a className={wantsText ? "btn" : "btn-primary"} href={links.mail!}>
                      <IconMail size={15} aria-hidden />
                      Open in Mail
                    </a>
                  )}
                  <button className="btn" onClick={() => copyConfirmation(l)}>
                    <IconCopy size={15} aria-hidden />
                    {copied === l.id ? "Copied" : "Copy text"}
                  </button>
                </div>
                <button className="text-btn need-clear" onClick={() => setApproved((a) => a.filter((x) => x.id !== l.id))}>
                  I sent it, clear this
                </button>
              </div>
            );
          })}
          {requests.map((l) => {
            const st = byId.get(l.dancerId);
            const t = lessonTimes(l, zone, st);
            const age = st ? (ageFrom(st.birthdate) ?? st.age) : null;
            const price = settings.prices[String(l.lengthMin)];
            const returning = lessons.some((o) => o.dancerId === l.dancerId && o.id !== l.id && o.status !== "cancelled");
            const goal = l.requestNote || st?.wantsToWorkOn;
            return (
              <div key={l.id} className="need-request">
                <div className="need-row-head">
                  <span className="need-title">
                    {st?.name ?? "New student"}
                    {age ? `, ${age}` : ""}
                  </span>
                  <span className="status-chip" style={{ background: STATUS_COLORS.requested.bg, color: STATUS_COLORS.requested.fg }}>
                    Requested
                  </span>
                </div>
                <span className="need-sub">
                  {t.day}, <b>{t.mine}</b> your time{t.theirs !== "Same time zone" ? `, ${t.theirs} for them` : ""}.
                  <br />
                  <span className="faint">
                    {l.lengthMin} min{price !== undefined ? `, $${price}` : ""}. {returning ? "Returning student." : "New student."}
                  </span>
                </span>
                {st && (
                  <dl className="need-details">
                    {st.parentName && (
                      <>
                        <dt>Parent</dt>
                        <dd>{st.parentName}</dd>
                      </>
                    )}
                    {st.email && (
                      <>
                        <dt>Email</dt>
                        <dd className="need-email" title={st.email}>{st.email}</dd>
                      </>
                    )}
                    {st.phone && (
                      <>
                        <dt>Phone</dt>
                        <dd>{st.phone}</dd>
                      </>
                    )}
                    <dt>Send link by</dt>
                    <dd>
                      <b>{CONTACT_LABEL[st.contactPref ?? "email"]}</b>
                    </dd>
                    {goal && (
                      <>
                        <dt>Work on</dt>
                        <dd>{goal}</dd>
                      </>
                    )}
                  </dl>
                )}
                <div className="need-actions">
                  <button className="btn-primary" disabled={busy === l.id} onClick={() => approve(l)}>
                    Approve
                  </button>
                  <button className="btn" disabled={busy === l.id} onClick={() => update(l, { status: "cancelled" }, "Couldn't decline the request.")}>
                    Decline
                  </button>
                  {st && (
                    <button className="text-btn need-open" onClick={() => onStudent(st)}>
                      Open student
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {unpaid.map((l) => {
            const st = byId.get(l.dancerId);
            return (
              <div key={l.id} className="need-row">
                <span>
                  <b>{st?.name ?? "Student"}, unpaid</b>
                  <span className="faint">
                    {dayLabel(l.startsAt, zone, now)}, {l.lengthMin} min{l.paymentMethod ? `, ${l.paymentMethod}` : ""}
                  </span>
                </span>
                <button className="btn" disabled={busy === l.id} onClick={() => update(l, { paid: true }, "Couldn't mark it paid.")}>
                  Mark paid
                </button>
              </div>
            );
          })}
          {noNotes.map((l) => (
            <div key={`n-${l.id}`} className="need-row">
              <span>
                <b>Notes missing</b>
                <span className="faint">
                  {byId.get(l.dancerId)?.name ?? "Student"}, {dayLabel(l.startsAt, zone, now)}
                </span>
              </span>
              <button className="btn" onClick={() => onLesson(l)}>
                Write notes
              </button>
            </div>
          ))}
          {todo === 0 && approved.length === 0 && <p className="faint">Nothing waiting on you.</p>}
        </section>
      </div>

      <section className="tile week-lessons" aria-label="This week's lessons">
        <h2>This week&apos;s lessons</h2>
        {week.length === 0 && <p className="faint">No lessons this week.</p>}
        {week.map((l) => {
          const st = byId.get(l.dancerId);
          const t = lessonTimes(l, zone, st);
          const c = STATUS_COLORS[l.status];
          return (
            <button key={l.id} className="week-lesson" onClick={() => onLesson(l)}>
              <span className="week-lesson-when">
                <b>{t.mine}</b> <span>{dayLabel(l.startsAt, zone, now)}</span>
              </span>
              <span className="week-lesson-who">
                <b>{st?.name ?? "Student"}</b> <span>{t.theirs}</span>
              </span>
              <span className="week-lesson-focus">{l.notes || l.requestNote || st?.wantsToWorkOn || ""}</span>
              <span className="status-chip" style={{ background: c.bg, color: c.fg }}>
                {STATUS_LABEL[l.status]}
              </span>
            </button>
          );
        })}
      </section>
    </>
  );
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomeView({ data, firstName, onOpen, onNew, onCalendar, onLesson, onStudent, onRefresh, onNotice }: Props) {
  const { settings, dances, combos, classes } = data;
  const now = new Date();
  const today = todayISO(now);
  const upcoming = dances
    .filter((d) => d.dueDate && d.dueDate >= today)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
    .slice(0, 2);
  const latest = [...combos].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];
  const latestTile = latest ? dateTile(latest.date) : null;
  // Home follows the section order from Settings.
  const rank = (key: SectionKey) => settings.order.indexOf(key);
  const cardSections = (["dances", "combos"] as const).filter((k) => settings[k]);
  const lessonsFirst = cardSections.every((k) => rank("lessons") < rank(k));
  const lessonsBlock = (
    <LessonsHome
      data={data}
      firstName={firstName}
      onLesson={onLesson}
      onStudent={onStudent}
      onRefresh={onRefresh}
      onNotice={onNotice}
    />
  );
  const classCounts = classes
    .map((c) => ({ ...c, count: combos.filter((x) => x.classId === c.id).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  return (
    <div className="home">
      <div className="home-hello">
        <p>{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1>
          {greeting(now.getHours())}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        {data.mode === "demo" && (
          <p className="home-demo">
            You&apos;re trying the demo with sample data.{" "}
            <a className="link" href="/signup">
              Create an account
            </a>{" "}
            to use your own.
          </p>
        )}
      </div>

      {settings.lessons && lessonsFirst && lessonsBlock}

      {(settings.dances || settings.combos || settings.lessons) && (
      <div className="home-cards">
        {settings.dances && (
          <button className="tile home-card" onClick={() => onOpen("dances")} style={{ "--i": 0, order: rank("dances") } as CSSProperties}>
            <span className="home-card-head">
              Dances
              <span className="home-go">
                <IconArrowRight size={16} />
              </span>
            </span>
            <span className="home-count">
              <b>{dances.length}</b>
              {dances.length === 1 ? "dance this season" : "dances this season"}
            </span>
            <span className="home-stages" aria-label="Dances by stage">
              {PROGRESS.map((p) => {
                const count = dances.filter((d) => d.progress === p).length;
                return count ? <span key={p} style={{ flex: count, background: STAGE_COLORS[p].bg }} title={`${p}: ${count}`} /> : null;
              })}
              {dances.length === 0 && <span style={{ flex: 1, background: "var(--line)" }} />}
            </span>
            <span className="home-rows">
              {upcoming.map((d) => (
                <span key={d.id} className="home-row">
                  <b>{d.name}</b>
                  <span>Due {formatDate(d.dueDate)}</span>
                </span>
              ))}
              {upcoming.length === 0 && <span className="home-row faint">No dates coming up</span>}
            </span>
          </button>
        )}

        {settings.combos && (
          <button className="tile home-card" onClick={() => onOpen("combos")} style={{ "--i": 1, order: rank("combos") } as CSSProperties}>
            <span className="home-card-head">
              Combos
              <span className="home-go">
                <IconArrowRight size={16} />
              </span>
            </span>
            <span className="home-count">
              <b>{combos.length}</b>
              {`${combos.length === 1 ? "combo" : "combos"} across ${classes.length} ${classes.length === 1 ? "class" : "classes"}`}
            </span>
            <span className="home-chips">
              {classCounts.map((c) => (
                <span key={c.id}>
                  {c.name} <i>{c.count}</i>
                </span>
              ))}
            </span>
            {latest ? (
              <span className="home-latest">
                <span className="date-tile small">
                  {latestTile ? (
                    <>
                      <span>{latestTile.month}</span>
                      <b>{latestTile.day}</b>
                    </>
                  ) : (
                    <span>NEW</span>
                  )}
                </span>
                <span>
                  <b>{latest.name}</b>
                  <span>Latest{classes.find((c) => c.id === latest.classId) ? `, ${classes.find((c) => c.id === latest.classId)!.name}` : ""}</span>
                </span>
              </span>
            ) : (
              <span className="home-row faint">No combos yet</span>
            )}
          </button>
        )}

        <div className="home-card quick" style={{ "--i": 2, order: 9 } as CSSProperties}>
          <span className="home-card-head">Quick add</span>
          <span className="quick-sub">Jump straight into something new.</span>
          {settings.dances && (
            <button style={{ order: rank("dances") * 2 }} onClick={() => onNew("dance")}>
              New dance
              <span>
                <IconPlus size={15} stroke={2.4} />
              </span>
            </button>
          )}
          {settings.lessons && (
            <button style={{ order: rank("lessons") * 2 }} onClick={() => onNew("lesson")}>
              New lesson
              <span>
                <IconPlus size={15} stroke={2.4} />
              </span>
            </button>
          )}
          {settings.combos && (
            <button style={{ order: rank("combos") * 2 }} onClick={() => onNew("combo")}>
              New combo
              <span>
                <IconPlus size={15} stroke={2.4} />
              </span>
            </button>
          )}
          {settings.dances && (
            <button style={{ order: rank("dances") * 2 + 1 }} onClick={() => onNew("dancer")}>
              New dancer
              <span>
                <IconPlus size={15} stroke={2.4} />
              </span>
            </button>
          )}
        </div>
      </div>
      )}

      {settings.lessons && !lessonsFirst && lessonsBlock}

      <WeekView
        dances={settings.dances ? dances : []}
        showDue={settings.dances && settings.calendarDue}
        lessons={
          settings.lessons
            ? data.lessons
                .filter((l) => l.status !== "cancelled")
                .map((l) => ({
                  id: l.id,
                  startsAt: l.startsAt,
                  lengthMin: l.lengthMin,
                  title: `Lesson, ${data.dancers.find((d) => d.id === l.dancerId)?.name ?? "student"}`,
                }))
            : []
        }
        onConnect={onCalendar}
      />
    </div>
  );
}
