import { del, issueSignedToken, presignUrl } from "@vercel/blob";
import { blobPathname, isBlobUrl } from "./songs";

/** Private songs can't be opened from their stored link, so this makes a play link that lasts an hour. */
export async function playableUrl(url: string) {
  if (!isBlobUrl(url)) return url;
  const pathname = blobPathname(url);
  const validUntil = Date.now() + 60 * 60 * 1000;
  const token = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  return (await presignUrl(token, { operation: "get", pathname, access: "private", validUntil })).presignedUrl;
}

/** Deletes a replaced or removed song from Vercel Blob. Links anywhere else are left alone. */
export async function removeBlob(song: { url: string | null } | null) {
  if (song?.url && isBlobUrl(song.url)) await del(song.url).catch((e) => console.error("Couldn't delete old song", e));
}
