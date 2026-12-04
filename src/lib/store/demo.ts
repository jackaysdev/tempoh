import { fromPlain } from "../richtext";
import { addDays, zoneParts, zonedToUtc } from "../tz";
import {
  sectionOrder,
  DEFAULT_LESSON_SETTINGS,
  DEFAULT_SETTINGS,
  type Choreographer,
  type ClassItem,
  type Combo,
  type Dance,
  type Dancer,
  type Lesson,
  type LessonSettings,
  type Settings,
} from "../types";
import { DEMO_SONG_LIMIT } from "../songs";
import type { Store } from "./types";

// In-memory sample data used for "Try the demo", so the app can be
// tried locally. Everything resets when the server restarts.

interface DemoState {
  dances: Dance[];
  dancers: Dancer[];
  choreographers: Choreographer[];
  combos: Combo[];
  classes: ClassItem[];
  lessons: Lesson[];
  lessonSettings: LessonSettings;
  settings: Settings;
  /** The demo starts with a made-up studio calendar, or a real link if someone connects one. */
  calendar: { kind: "sample" } | { kind: "link"; url: string; name: string } | null;
  songs: Map<string, { name: string; type: string; data: ArrayBuffer }>;
  nextId: number;
}

/** The demo's lesson settings, also used by the sample booking page at /book/demo. */
export const DEMO_LESSON_SETTINGS: LessonSettings = {
  ...DEFAULT_LESSON_SETTINGS,
  timeZone: "America/New_York",
  defaultZoomUrl: "https://zoom.us/j/0000000000",
  bookingSlug: "demo",
  bookingOpen: true,
  weeklyHours: [
    { day: 1, start: "15:00", end: "20:00" },
    { day: 2, start: "10:00", end: "12:00" },
    { day: 2, start: "15:00", end: "20:00" },
    { day: 4, start: "15:00", end: "20:00" },
    { day: 5, start: "13:00", end: "18:00" },
    { day: 6, start: "09:00", end: "13:00" },
  ],
  prices: { "30": 30, "45": 40, "60": 50 },
  venmo: "sample-venmo",
  paymentNote: "Pay once your lesson is confirmed. Put the dancer's name in the note.",
};

function seed(): DemoState {
  const choreographers: Choreographer[] = [{ id: "c1", name: "Jackie K." }];
  const plain = {
    isStudent: false,
    email: null,
    parentName: null,
    phone: null,
    contactPref: null,
    timeZone: null,
    level: null,
    wantsToWorkOn: "",
    healthNotes: "",
    studentStatus: "active" as const,
    studentNotes: "",
  };
  const person = (id: string, name: string, birthdate: string | null, age: number | null = null): Dancer => ({
    ...plain,
    id,
    name,
    birthdate,
    age,
  });
  const dancers: Dancer[] = [
    person("p1", "Ava Reyes", "2014-02-11"),
    person("p2", "Mia Chen", "2016-01-20"),
    person("p3", "Lila Park", "2015-03-02"),
    person("p4", "Zoe Kim", "2012-05-09"),
    person("p5", "Ella Ruiz", "2012-08-30"),
    {
      ...person("p6", "Ivy Ford", "2012-04-14"),
      isStudent: true, email: "ivy.parent@example.com", parentName: "Dana Ford", timeZone: "America/Chicago",
      level: "Advanced", wantsToWorkOn: "Backbend and shoulder flexibility for her contemporary solo",
    },
    {
      ...person("p7", "Nora Patel", "2011-06-03"),
      isStudent: true, email: "nora.parent@example.com", parentName: "Priya Patel", phone: "(555) 010-0144",
      timeZone: "America/Los_Angeles", level: "Intermediate",
      wantsToWorkOn: "Middle split and a higher developpe for her lyrical solo",
      healthNotes: "Old left hamstring strain, ease in on that side",
    },
    {
      ...person("p8", "June Ito", "2017-09-12"),
      isStudent: true, email: "june.parent@example.com", parentName: "Ken Ito", timeZone: "America/New_York",
      level: "Beginner", wantsToWorkOn: "Developpe height and active flexibility",
    },
    person("p9", "Remi Cole", "2018-02-25"),
    {
      ...person("p10", "Sadie Lund", "2017-11-07"),
      isStudent: true, email: "sadie.parent@example.com", timeZone: "America/Chicago", level: "Beginner",
      wantsToWorkOn: "Front splits", studentStatus: "paused",
    },
    person("p11", "Tess Moon", null, 8),
    {
      ...person("p13", "Rosa Vega", null, 15),
      isStudent: true, email: "rosa.parent@example.com", timeZone: "America/Los_Angeles", level: "Advanced",
      studentStatus: "waitlist", wantsToWorkOn: "Turnout and extensions",
      studentNotes: "Asked after the fall showcase. Reach out when lessons open.",
    },
    {
      ...person("p12", "Maya Thompson", null, 13),
      isStudent: true, email: "maya.parent@example.com", timeZone: "America/Denver", level: "Intermediate",
      wantsToWorkOn: "Oversplits for competition season",
    },
  ];
  const base = {
    choreographerId: "c1",
    songTitle: "",
    costume: [],
    contract: null,
    contractDate: null,
    payment: null,
    amountPaid: null,
    paymentMethod: null,
    songName: null,
    dropboxUrl: null,
  };
  const dances: Dance[] = [
    { ...base, id: "d1", name: "Midnight Bloom", dancerIds: ["p1"], progress: "Cleaning", dueDate: "2027-03-14", notes: fromPlain("Clean the turn sequence in the second chorus."), songTitle: "Midnight Bloom", costume: fromPlain("Navy velvet, ordered"), contract: "Signed", contractDate: "2026-09-12", payment: "Partial paid", amountPaid: 150, paymentMethod: "Venmo" },
    { ...base, id: "d2", name: "Paper Hearts", dancerIds: ["p2", "p3"], progress: "In choreography", dueDate: "2027-04-02", notes: fromPlain("Finish the ending lift.") },
    { ...base, id: "d3", name: "Golden Hour", dancerIds: ["p4", "p5", "p6", "p7", "p1", "p3"], progress: "Scheduled", dueDate: null, notes: fromPlain("") },
    { ...base, id: "d4", name: "Echoes", dancerIds: ["p4", "p5", "p6"], progress: "Done", dueDate: "2027-02-20", notes: fromPlain("Ready for competition.") },
    { ...base, id: "d5", name: "Small Town Lights", dancerIds: ["p7"], progress: "Waiting", dueDate: "2027-05-09", notes: fromPlain("Waiting on final song edit."), costume: fromPlain("TBD"), contract: "Sent", payment: "Unpaid" },
    { ...base, id: "d6", name: "Wildflower", dancerIds: ["p8", "p9", "p10", "p11"], progress: "Cleaning", dueDate: "2027-03-28", notes: fromPlain("Spacing for the opening formation.") },
  ];
  const classes: ClassItem[] = [
    { id: "k1", name: "Jazz 2" },
    { id: "k2", name: "Teen contemporary" },
    { id: "k3", name: "Mini hip hop" },
  ];
  // Dated in the weeks around the demo, so the newest ones read as recent.
  const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const combo = { songName: null, songTitle: "", notes: "", songMarks: [] as number[] };
  const combos: Combo[] = [
    { ...combo, id: "m1", classId: "k1", name: "Chaine turns into kick ball change", date: daysAgo(2), songTitle: "Levitating, Dua Lipa", notes: "Spot the back wall. Counts 5 to 8 are the tricky part." },
    { ...combo, id: "m2", classId: "k1", name: "Leaps across the floor", date: daysAgo(9) },
    { ...combo, id: "m3", classId: "k2", name: "Floor roll and recover", date: daysAgo(1), songTitle: "Ocean Eyes, Billie Eilish", notes: "Use the breath on the recover. Slow version first." },
    { ...combo, id: "m4", classId: "k2", name: "Tilt into attitude turn", date: daysAgo(8), songTitle: "Lovely, Billie Eilish" },
    { ...combo, id: "m5", classId: "k2", name: "Contract and release phrase", date: daysAgo(15) },
    { ...combo, id: "m6", classId: "k3", name: "Bounce and freeze", date: daysAgo(0), songTitle: "Happy, Pharrell Williams" },
    { ...combo, id: "m7", classId: "k3", name: "Animal walks warm up", date: daysAgo(7) },
  ];
  // Lessons sit around today in the sample teacher's time zone, so Home always has a next lesson.
  const zone = "America/New_York";
  const today = zoneParts(Date.now(), zone).date;
  const at = (dayOffset: number, time: string) => new Date(zonedToUtc(addDays(today, dayOffset), time, zone)).toISOString();
  const lesson = (id: string, dancerId: string, dayOffset: number, time: string, lengthMin: number, extra: Partial<Lesson>): Lesson => ({
    id, dancerId, startsAt: at(dayOffset, time), lengthMin, zoomUrl: "https://zoom.us/j/0000000000",
    status: "scheduled", notes: "", homePlan: "", videoUrl: null, paid: false, paymentMethod: null,
    source: "manual", requestNote: "", ...extra,
  });
  const lessons: Lesson[] = [
    lesson("l1", "p7", -21, "16:00", 45, { status: "done", paid: true, paymentMethod: "Venmo", notes: "Backbend and shoulders. Bridge lifts strong; shoulders still closing.", homePlan: "Wall walks, 3 sets, plus a doorway chest stretch." }),
    lesson("l2", "p7", -7, "16:00", 45, { status: "done", paid: true, paymentMethod: "Venmo", notes: "Front splits, both sides. Right side tight after a long rehearsal week.", homePlan: "Lunge with back knee down, 60 seconds each side, then split slides, 5 days.", videoUrl: "https://example.com/recording" }),
    lesson("l3", "p6", -6, "17:00", 30, { status: "done", paymentMethod: "Venmo", notes: "Backbend and shoulders. Good bridge, work on wall walks." }),
    lesson("l4", "p8", -2, "19:15", 45, { status: "done", paymentMethod: "Zelle" }),
    lesson("l5", "p10", -1, "18:30", 30, { status: "no_show" }),
    lesson("l6", "p8", -5, "11:00", 45, { status: "cancelled" }),
    // The next lesson always starts about an hour from now.
    { ...lesson("l7", "p7", 0, "16:00", 45, {}), startsAt: new Date(Math.ceil((Date.now() + 3600000) / 1800000) * 1800000).toISOString(), ...{ paid: true, paymentMethod: "Venmo" as const, notes: "Plan: middle split and hip flexor release, with a longer warm up." } },
    lesson("l8", "p6", 1, "17:00", 30, { notes: "Plan: backbend and shoulder opening." }),
    lesson("l9", "p12", 2, "17:30", 60, { status: "requested", source: "booking", requestNote: "Oversplits for competition season. First lesson." }),
    lesson("l10", "p7", 7, "16:00", 45, {}),
  ];
  const lessonSettings: LessonSettings = {
    ...DEMO_LESSON_SETTINGS,
    timeZone: zone,
  };
  return {
    dances, dancers, choreographers, combos, classes, lessons, lessonSettings,
    settings: { ...DEFAULT_SETTINGS, lessons: true },
    calendar: { kind: "sample" },
    songs: new Map(),
    nextId: 100,
  };
}

// Each demo visitor gets their own copy of the sample data, kept in memory on the server,
// so nobody sees anyone else's edits. Copies reset whenever the server restarts.
const MAX_DEMOS = 200;
const g = globalThis as unknown as { __choreoDemos?: Map<string, DemoState> };
const demos: Map<string, DemoState> = (g.__choreoDemos ??= new Map<string, DemoState>());

function stateFor(demoId: string) {
  let state = demos.get(demoId);
  if (!state) {
    if (demos.size >= MAX_DEMOS) demos.delete(demos.keys().next().value!);
    state = seed();
    demos.set(demoId, state);
  }
  // Demo copies made before combos existed pick up the sample combos too.
  if (!state.combos) {
    const fresh = seed();
    Object.assign(state, { combos: fresh.combos, classes: fresh.classes, settings: fresh.settings });
  }
  if (state.calendar === undefined) state.calendar = { kind: "sample" };
  // Demo copies made before lessons existed pick up the sample students and lessons.
  if (!state.lessons) {
    const fresh = seed();
    Object.assign(state, { lessons: fresh.lessons, lessonSettings: fresh.lessonSettings, dancers: fresh.dancers });
    state.settings = { ...state.settings, lessons: true };
  }
  state.settings = { ...DEFAULT_SETTINGS, ...state.settings, order: sectionOrder(state.settings.order) };
  return state;
}

function find<T extends { id: string }>(list: T[], id: string): T {
  const item = list.find((x) => x.id === id);
  if (!item) throw new Error("Not found");
  return item;
}

export function createDemoStore(demoId: string): Store {
  const state = stateFor(demoId);
  const newId = (prefix: string) => `${prefix}${state.nextId++}`;
  // Songs belong to a dance or a combo.
  const withSong = (id: string): { songName: string | null } =>
    state.dances.find((d) => d.id === id) ?? find(state.combos, id);

  /** Matches the database rule: requested and scheduled lessons can't overlap. */
  function checkOverlap(lesson: Lesson) {
    if (lesson.status !== "requested" && lesson.status !== "scheduled") return;
    const start = Date.parse(lesson.startsAt);
    const end = start + lesson.lengthMin * 60000;
    const clash = state.lessons.some((l) => {
      if (l.id === lesson.id || (l.status !== "requested" && l.status !== "scheduled")) return false;
      const s = Date.parse(l.startsAt);
      return s < end && start < s + l.lengthMin * 60000;
    });
    if (clash) throw new Error("Couldn't save the lesson: That time overlaps another lesson.");
  }

  return {
    mode: "demo",

    async load() {
      const { settings } = state;
      return {
        settings: { ...settings },
        dances: settings.dances ? structuredClone(state.dances) : [],
        dancers: settings.dances || settings.lessons ? structuredClone(state.dancers) : [],
        choreographers: settings.dances ? structuredClone(state.choreographers) : [],
        combos: settings.combos ? structuredClone(state.combos) : [],
        classes: settings.combos ? structuredClone(state.classes) : [],
        lessons: settings.lessons ? structuredClone(state.lessons) : [],
        lessonSettings: structuredClone(state.lessonSettings),
      };
    },

    async saveSettings(settings) {
      state.settings = { ...settings };
      return settings;
    },

    async createCombo(input) {
      const combo: Combo = { ...input, id: newId("m"), songName: null };
      state.combos.push(combo);
      return combo;
    },
    async updateCombo(id, input) {
      const combo = find(state.combos, id);
      Object.assign(combo, input);
      return combo;
    },
    async deleteCombo(id) {
      state.combos = state.combos.filter((c) => c.id !== id);
      state.songs.delete(id);
    },

    async createLesson(input) {
      const lesson: Lesson = { ...input, id: newId("l"), source: "manual", requestNote: "" };
      find(state.dancers, input.dancerId);
      checkOverlap(lesson);
      state.lessons.push(lesson);
      return lesson;
    },
    async updateLesson(id, input) {
      const lesson = find(state.lessons, id);
      checkOverlap({ ...lesson, ...input });
      Object.assign(lesson, input);
      return lesson;
    },
    async deleteLesson(id) {
      state.lessons = state.lessons.filter((l) => l.id !== id);
    },
    async saveLessonSettings(next) {
      state.lessonSettings = { ...next };
      return next;
    },

    async createClass(input) {
      const item: ClassItem = { ...input, id: newId("k") };
      state.classes.push(item);
      return item;
    },
    async updateClass(id, input) {
      const item = find(state.classes, id);
      Object.assign(item, input);
      return item;
    },
    async deleteClass(id) {
      state.classes = state.classes.filter((c) => c.id !== id);
      for (const combo of state.combos) if (combo.classId === id) combo.classId = null;
    },

    async createDance(input) {
      const dance: Dance = { ...input, id: newId("d"), songName: null };
      state.dances.push(dance);
      return dance;
    },
    async updateDance(id, input) {
      const dance = find(state.dances, id);
      Object.assign(dance, input);
      return dance;
    },
    async deleteDance(id) {
      state.dances = state.dances.filter((d) => d.id !== id);
      state.songs.delete(id);
    },

    async createDancer(input) {
      const dancer: Dancer = { ...input, id: newId("p") };
      state.dancers.push(dancer);
      return dancer;
    },
    async updateDancer(id, input) {
      const dancer = find(state.dancers, id);
      Object.assign(dancer, input);
      return dancer;
    },
    async deleteDancer(id) {
      state.dancers = state.dancers.filter((d) => d.id !== id);
      state.lessons = state.lessons.filter((l) => l.dancerId !== id);
      for (const dance of state.dances) dance.dancerIds = dance.dancerIds.filter((x) => x !== id);
    },

    async createChoreographer(input) {
      const choreographer: Choreographer = { ...input, id: newId("c") };
      state.choreographers.push(choreographer);
      return choreographer;
    },
    async updateChoreographer(id, input) {
      const choreographer = find(state.choreographers, id);
      Object.assign(choreographer, input);
      return choreographer;
    },
    async deleteChoreographer(id) {
      state.choreographers = state.choreographers.filter((c) => c.id !== id);
      for (const dance of state.dances) if (dance.choreographerId === id) dance.choreographerId = null;
    },

    async songSource(danceId) {
      const song = state.songs.get(danceId);
      if (!song) return null;
      return { url: `/api/dances/${danceId}/song?raw=1&t=${Date.now()}`, name: song.name };
    },
    async uploadSong(danceId, file) {
      if (file.size > DEMO_SONG_LIMIT) throw new Error("Demo songs can be up to 4 MB");
      const owner = withSong(danceId);
      state.songs.set(danceId, { name: file.name, type: file.type || "audio/mpeg", data: await file.arrayBuffer() });
      owner.songName = file.name;
    },
    async linkSong() {
      throw new Error("Demo songs are uploaded directly");
    },
    async removeSong(danceId) {
      state.songs.delete(danceId);
      withSong(danceId).songName = null;
    },
  };
}

export function demoSongBytes(demoId: string, danceId: string) {
  return demos.get(demoId)?.songs.get(danceId) ?? null;
}

/** The demo's calendar connection: the sample studio schedule, a real link, or none. */
export function demoCalendar(demoId: string) {
  return stateFor(demoId).calendar;
}

export function setDemoCalendar(demoId: string, calendar: DemoState["calendar"]) {
  stateFor(demoId).calendar = calendar;
}
