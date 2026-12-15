import type { SupabaseClient } from "@supabase/supabase-js";

/** Strip control chars, zero-width chars and HTML tags from plain-text user input. */
export function sanitizeText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .trim();
}

/** Only allow http(s) links; returns "" for anything else (javascript:, data:, etc). */
export function sanitizeUrl(value: string): string {
  const v = value.trim();
  if (!v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

/** Per-user fixed-window rate limit backed by the database. Throws when exceeded. */
export async function enforceRateLimit(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  bucket: string,
  max: number,
  windowSeconds: number,
) {
  const { data, error } = await supabase.rpc("check_rate_limit", {
    _bucket: bucket,
    _max: max,
    _window_seconds: windowSeconds,
  });
  if (error) throw new Error("Couldn't verify request limits. Please try again.");
  if (data !== true) throw new Error("You're doing that too often. Please wait a moment and try again.");
}
