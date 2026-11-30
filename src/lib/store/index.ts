import { currentDemoId } from "../session";
import { currentUser } from "../supabase";
import { createDemoStore } from "./demo";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

export class SignedOutError extends Error {
  constructor() {
    super("Sign in to continue");
  }
}

/** The data store for whoever is making this request: their tempoh account, or their demo copy. */
export async function getStore(): Promise<Store & { who: { name: string | null; workspace: string | null } }> {
  const user = await currentUser();
  if (user) {
    const { data } = await user.sb.from("profiles").select("first_name").maybeSingle();
    return {
      ...createSupabaseStore(user),
      who: { name: (data?.first_name as string | null) ?? null, workspace: null },
    };
  }
  const demoId = await currentDemoId();
  if (demoId) return { ...createDemoStore(demoId), who: { name: null, workspace: null } };
  throw new SignedOutError();
}
