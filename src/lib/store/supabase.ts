import { playableUrl, removeBlob } from "../blob";
import type { RichText } from "../richtext";
import type { SignedInUser } from "../supabase";
import {
  DEFAULT_SETTINGS,
  type Choreographer,
  type ClassItem,
  type Combo,
  type ComboInput,
  type Dance,
  type DanceInput,
  type Dancer,
  type DancerInput,
  type Settings,
} from "../types";
import type { Store } from "./types";

// Rows as Supabase returns them (see supabase/schema.sql).
interface DanceRow {
  id: string;
  name: string;
  choreographer_id: string | null;
  progress: Dance["progress"];
  due_date: string | null;
  notes: RichText | null;
  costume: RichText | null;
  song_title: string;
  contract: Dance["contract"];
  contract_date: string | null;
  payment: Dance["payment"];
  amount_paid: number | string | null;
  payment_method: Dance["paymentMethod"];
  song_name: string | null;
  dropbox_url: string | null;
}
interface DancerRow {
  id: string;
  name: string;
  birthdate: string | null;
  age: number | null;
}
interface ComboRow {
  id: string;
  name: string;
  date: string | null;
  class_id: string | null;
  song_title: string;
  notes: string;
  song_name: string | null;
  song_marks: number[] | null;
}
interface NameRow {
  id: string;
  name: string;
}
interface LinkRow {
  dance_id: string;
  dancer_id: string;
}

const DANCE_COLUMNS =
  "id, name, choreographer_id, progress, due_date, notes, costume, song_title, contract, contract_date, payment, amount_paid, payment_method, song_name, dropbox_url";
const COMBO_COLUMNS = "id, name, date, class_id, song_title, notes, song_name, song_marks";

/** Supabase returns errors instead of throwing, so each call goes through this. */
function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`Couldn't ${what}: ${result.error.message}`);
  if (result.data === null) throw new Error(`Couldn't ${what}`);
  return result.data;
}

/** Like must, for a lookup that may find nothing. */
function maybe<T>(result: { data: unknown; error: { message: string } | null }, what: string): T | null {
  if (result.error) throw new Error(`Couldn't ${what}: ${result.error.message}`);
  return result.data as T | null;
}

function toDance(row: DanceRow, dancerIds: string[]): Dance {
  return {
    id: row.id,
    name: row.name,
    choreographerId: row.choreographer_id,
    dancerIds,
    progress: row.progress,
    dueDate: row.due_date,
    notes: row.notes ?? [],
    songTitle: row.song_title,
    costume: row.costume ?? [],
    contract: row.contract,
    contractDate: row.contract_date,
    payment: row.payment,
    // Postgres numeric comes back as text.
    amountPaid: row.amount_paid === null ? null : Number(row.amount_paid),
    paymentMethod: row.payment_method,
    songName: row.song_name,
    dropboxUrl: row.dropbox_url,
  };
}

function danceColumns(input: DanceInput) {
  return {
    name: input.name,
    choreographer_id: input.choreographerId,
    progress: input.progress,
    due_date: input.dueDate,
    notes: input.notes,
    costume: input.costume,
    song_title: input.songTitle,
    contract: input.contract,
    contract_date: input.contractDate,
    payment: input.payment,
    amount_paid: input.amountPaid,
    payment_method: input.paymentMethod,
    dropbox_url: input.dropboxUrl,
  };
}

const toDancer = (row: DancerRow): Dancer => ({ id: row.id, name: row.name, birthdate: row.birthdate, age: row.age });

const dancerColumns = (input: DancerInput) => ({
  name: input.name,
  birthdate: input.birthdate,
  // A set age only counts when there's no birthdate.
  age: input.birthdate ? null : input.age,
});

const toCombo = (row: ComboRow): Combo => ({
  id: row.id,
  name: row.name,
  date: row.date,
  classId: row.class_id,
  songTitle: row.song_title,
  notes: row.notes,
  songName: row.song_name,
  songMarks: Array.isArray(row.song_marks) ? row.song_marks.map(Number) : [],
});

const comboColumns = (input: ComboInput) => ({
  name: input.name,
  date: input.date,
  class_id: input.classId,
  song_title: input.songTitle,
  notes: input.notes,
  song_marks: input.songMarks,
});

const toNamed = (row: NameRow): Choreographer & ClassItem => ({ id: row.id, name: row.name });

/** One account's tempoh data in Supabase. Row level security keeps every query to this account's rows. */
export function createSupabaseStore({ sb, id: userId }: SignedInUser): Store {
  async function dancerIdsFor(danceId: string) {
    const links = must(
      await sb.from("dance_dancers").select("dancer_id").eq("dance_id", danceId).order("position"),
      "load the dancers",
    );
    return links.map((l) => l.dancer_id as string);
  }

  /** Replaces a dance's dancers, keeping the order they were picked in. */
  async function setDancers(danceId: string, dancerIds: string[]) {
    must(await sb.from("dance_dancers").delete().eq("dance_id", danceId).select("dance_id"), "update the dancers");
    const unique = [...new Set(dancerIds)];
    if (unique.length === 0) return;
    must(
      await sb
        .from("dance_dancers")
        .insert(unique.map((dancer_id, position) => ({ dance_id: danceId, dancer_id, position })))
        .select("dance_id"),
      "save the dancers",
    );
  }

  /** Songs belong to a dance or a combo; the song routes pass either id. */
  async function songRow(id: string) {
    for (const table of ["dances", "combos"] as const) {
      const row = maybe<{ song_url: string | null; song_name: string | null }>(await sb.from(table).select("song_url, song_name").eq("id", id).maybeSingle(), "find the song");
      if (row) return { table, url: row.song_url, name: row.song_name };
    }
    throw new Error("That dance or combo is gone");
  }

  async function setSong(id: string, url: string | null, name: string | null) {
    const old = await songRow(id);
    must(
      await sb.from(old.table).update({ song_url: url, song_name: name }).eq("id", id).select("id"),
      "save the song",
    );
    if (old.url !== url) await removeBlob(old);
  }

  async function removeWithSong(table: "dances" | "combos", id: string) {
    const gone = must(await sb.from(table).delete().eq("id", id).select("song_url"), "remove it");
    for (const row of gone) await removeBlob({ url: row.song_url as string | null });
  }

  async function removeRow(table: string, id: string) {
    must(await sb.from(table).delete().eq("id", id).select("id"), "remove it");
  }

  return {
    mode: "account",

    async load() {
      const profile = maybe<{ settings: Partial<Settings> | null }>(await sb.from("profiles").select("settings").maybeSingle(), "load your settings");
      const settings: Settings = { ...DEFAULT_SETTINGS, ...(profile?.settings ?? {}) };
      const none = Promise.resolve({ data: [], error: null });
      const [dances, links, dancers, choreographers, combos, classes] = await Promise.all([
        settings.dances ? sb.from("dances").select(DANCE_COLUMNS).order("created_at") : none,
        settings.dances ? sb.from("dance_dancers").select("dance_id, dancer_id").order("position") : none,
        settings.dances ? sb.from("dancers").select("id, name, birthdate, age").order("created_at") : none,
        settings.dances ? sb.from("choreographers").select("id, name").order("created_at") : none,
        settings.combos ? sb.from("combos").select(COMBO_COLUMNS).order("created_at") : none,
        settings.combos ? sb.from("classes").select("id, name").order("created_at") : none,
      ]);
      const byDance = new Map<string, string[]>();
      for (const l of must(links, "load the dancers") as LinkRow[]) {
        byDance.set(l.dance_id, [...(byDance.get(l.dance_id) ?? []), l.dancer_id]);
      }
      return {
        settings,
        dances: (must(dances, "load your dances") as DanceRow[]).map((d) => toDance(d, byDance.get(d.id) ?? [])),
        dancers: (must(dancers, "load your dancers") as DancerRow[]).map(toDancer),
        choreographers: (must(choreographers, "load your choreographers") as NameRow[]).map(toNamed),
        combos: (must(combos, "load your combos") as ComboRow[]).map(toCombo),
        classes: (must(classes, "load your classes") as NameRow[]).map(toNamed),
      };
    },

    async saveSettings(settings) {
      must(await sb.from("profiles").update({ settings }).eq("id", userId).select("id").single(), "save your settings");
      return settings;
    },

    async createCombo(input) {
      return toCombo(must(await sb.from("combos").insert(comboColumns(input)).select(COMBO_COLUMNS).single(), "add the combo"));
    },
    async updateCombo(id, input) {
      return toCombo(must(await sb.from("combos").update(comboColumns(input)).eq("id", id).select(COMBO_COLUMNS).single(), "save the combo"));
    },
    deleteCombo: (id) => removeWithSong("combos", id),

    async createClass(input) {
      return toNamed(must(await sb.from("classes").insert({ name: input.name }).select("id, name").single(), "add the class"));
    },
    async updateClass(id, input) {
      return toNamed(must(await sb.from("classes").update({ name: input.name }).eq("id", id).select("id, name").single(), "rename the class"));
    },
    deleteClass: (id) => removeRow("classes", id),

    async createDance(input) {
      const row = must(await sb.from("dances").insert(danceColumns(input)).select(DANCE_COLUMNS).single(), "add the dance") as DanceRow;
      await setDancers(row.id, input.dancerIds);
      return toDance(row, await dancerIdsFor(row.id));
    },
    async updateDance(id, input) {
      const row = must(await sb.from("dances").update(danceColumns(input)).eq("id", id).select(DANCE_COLUMNS).single(), "save the dance") as DanceRow;
      await setDancers(id, input.dancerIds);
      return toDance(row, await dancerIdsFor(id));
    },
    deleteDance: (id) => removeWithSong("dances", id),

    async createDancer(input) {
      return toDancer(must(await sb.from("dancers").insert(dancerColumns(input)).select("id, name, birthdate, age").single(), "add the dancer"));
    },
    async updateDancer(id, input) {
      return toDancer(must(await sb.from("dancers").update(dancerColumns(input)).eq("id", id).select("id, name, birthdate, age").single(), "save the dancer"));
    },
    deleteDancer: (id) => removeRow("dancers", id),

    async createChoreographer(input) {
      return toNamed(must(await sb.from("choreographers").insert({ name: input.name }).select("id, name").single(), "add the choreographer"));
    },
    async updateChoreographer(id, input) {
      return toNamed(must(await sb.from("choreographers").update({ name: input.name }).eq("id", id).select("id, name").single(), "save the choreographer"));
    },
    deleteChoreographer: (id) => removeRow("choreographers", id),

    async songSource(id) {
      const song = await songRow(id);
      return song.url ? { url: await playableUrl(song.url), name: song.name ?? "Song" } : null;
    },

    async uploadSong() {
      throw new Error("Songs upload straight to storage");
    },

    linkSong: (id, song) => setSong(id, song.url, song.name.slice(0, 200)),
    removeSong: (id) => setSong(id, null, null),
  };
}
