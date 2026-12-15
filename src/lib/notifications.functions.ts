import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type NotificationCategory =
  | "assignments"
  | "deadlines"
  | "submissions"
  | "grading"
  | "community"
  | "announcements";

export type AppNotification = {
  id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  link: string;
  read_at: string | null;
  created_at: string;
};

export type NotificationPrefs = Record<NotificationCategory, boolean>;

const CATEGORIES: NotificationCategory[] = [
  "assignments",
  "deadlines",
  "submissions",
  "grading",
  "community",
  "announcements",
];

// Notification tables are newer than the generated types; use a loose handle.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const loose = (c: unknown) => c as any;

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ limit: z.number().int().min(1).max(100).default(30), unreadOnly: z.boolean().default(false) }).parse(i ?? {}),
  )
  .handler(async ({ data, context }) => {
    const sb = loose(context.supabase);
    let q = sb
      .from("notifications")
      .select("id, category, type, title, body, link, read_at, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.unreadOnly) q = q.is("read_at", null);
    const [{ data: rows, error }, { count, error: cErr }] = await Promise.all([
      q,
      sb
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .is("read_at", null),
    ]);
    if (error) throw new Error(error.message);
    if (cErr) throw new Error(cErr.message);
    return { items: (rows ?? []) as AppNotification[], unread: (count ?? 0) as number };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ ids: z.array(z.string().uuid()).max(200).optional() }).parse(i ?? {}))
  .handler(async ({ data, context }) => {
    let q = loose(context.supabase)
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (data.ids?.length) q = q.in("id", data.ids);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await loose(context.supabase)
      .from("notifications")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getNotificationPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await loose(context.supabase)
      .from("notification_preferences")
      .select(CATEGORIES.join(", "))
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const prefs = {} as NotificationPrefs;
    for (const c of CATEGORIES) prefs[c] = data ? Boolean(data[c]) : true;
    return prefs;
  });

export const updateNotificationPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object(Object.fromEntries(CATEGORIES.map((c) => [c, z.boolean()])) as Record<NotificationCategory, z.ZodBoolean>).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await loose(context.supabase)
      .from("notification_preferences")
      .upsert({ user_id: context.userId, ...data }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
