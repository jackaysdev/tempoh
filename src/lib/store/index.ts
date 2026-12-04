import { currentDemoId } from "../session";
import { currentUser } from "../supabase";
import { createDemoStore } from "./demo";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";
import type { Who } from "../types";

export class SignedOutError extends Error {
  constructor() {
    super("Sign in to continue");
  }
}

/** The data store for whoever is making this request: their tempoh account, or their demo copy. */
export async function getStore(): Promise<Store & { who: Who }> {
  const user = await currentUser();
  if (user) {
    const { data } = await user.sb.from("profiles").select("first_name").maybeSingle();
    return {
      ...createSupabaseStore(user),
      who: {
        name: (data?.first_name as string | null) ?? null,
        workspace: null,
        email: user.email,
        signIn: user.providers,
      },
    };
  }
  const demoId = await currentDemoId();
  if (demoId) return { ...createDemoStore(demoId), who: { name: null, workspace: null, email: null, signIn: [] } };
  throw new SignedOutError();
}
