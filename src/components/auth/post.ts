/** Sends a sign-in form to its route and returns the error message, if any. */
export async function postAuth<T = { ok: true }>(path: string, body: Record<string, string>) {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return res.ok ? { data, error: null } : { data: null, error: data.error ?? "Something went wrong. Try again." };
  } catch {
    return { data: null, error: "Can't reach tempoh. Check your connection and try again." };
  }
}
