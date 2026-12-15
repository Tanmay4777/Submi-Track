import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PAGE_SIZE = 10;

type Ctx = { supabase: any; userId: string };

async function requireAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden: administrator role required.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function audit(
  admin: any,
  actorId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {},
) {
  await admin.from("audit_logs").insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    details,
  });
}

async function nameMap(admin: any, ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter(Boolean))] as string[];
  if (!unique.length) return new Map<string, string>();
  const { data } = await admin.from("profiles").select("id, full_name, email").in("id", unique);
  return new Map<string, string>(
    (data ?? []).map((p: any) => [p.id, p.full_name || p.email || "Unknown"]),
  );
}

const range = (page: number) => [(page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1] as const;
const like = (s: string) => `%${s.replace(/[%_,()]/g, " ").trim()}%`;

/* ---------- Overview ---------- */
export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await requireAdmin(context);
    const count = async (table: string, f?: (q: any) => any) => {
      let q = admin.from(table).select("id", { count: "exact", head: true });
      if (f) q = f(q);
      const { count: c } = await q;
      return c ?? 0;
    };
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const [users, inactive, assignments, submissions, doubts, openReports, actions7d, newUsers7d] =
      await Promise.all([
        count("profiles"),
        count("profiles", (q) => q.eq("is_active", false)),
        count("assignments"),
        count("submissions"),
        count("doubts"),
        count("content_reports", (q) => q.eq("status", "open")),
        count("audit_logs", (q) => q.gte("created_at", since)),
        count("profiles", (q) => q.gte("created_at", since)),
      ]);
    return { users, inactive, assignments, submissions, doubts, openReports, actions7d, newUsers7d };
  });

/* ---------- Users ---------- */
export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        search: z.string().max(120).default(""),
        role: z.enum(["all", "student", "teacher", "admin"]).default("all"),
        status: z.enum(["all", "active", "inactive"]).default("all"),
        page: z.number().int().min(1).default(1),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    let ids: string[] | null = null;
    if (data.role !== "all") {
      const { data: r } = await admin.from("user_roles").select("user_id").eq("role", data.role);
      ids = (r ?? []).map((x: any) => x.user_id);
      if (!ids!.length) return { rows: [], total: 0, pageSize: PAGE_SIZE };
    }
    let q = admin
      .from("profiles")
      .select("id, full_name, email, institution, is_active, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...range(data.page));
    if (ids) q = q.in("id", ids);
    if (data.status !== "all") q = q.eq("is_active", data.status === "active");
    if (data.search.trim())
      q = q.or(`full_name.ilike.${like(data.search)},email.ilike.${like(data.search)}`);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    const { data: roles } = await admin
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", (rows ?? []).map((r: any) => r.id));
    const order = ["admin", "teacher", "student"];
    return {
      rows: (rows ?? []).map((r: any) => {
        const held = (roles ?? []).filter((x: any) => x.user_id === r.id).map((x: any) => x.role);
        return { ...r, role: order.find((o) => held.includes(o)) ?? "student", isSelf: r.id === context.userId };
      }),
      total: count ?? 0,
      pageSize: PAGE_SIZE,
    };
  });

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ userId: z.string().uuid(), role: z.enum(["student", "teacher", "admin"]) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    if (data.userId === context.userId) throw new Error("You can't change your own role.");
    await admin.from("user_roles").delete().eq("user_id", data.userId);
    const { error } = await admin.from("user_roles").insert({ user_id: data.userId, role: data.role });
    if (error) throw new Error(error.message);
    await audit(admin, context.userId, "user.role_changed", "user", data.userId, { role: data.role });
    return { ok: true };
  });

export const setUserActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ userId: z.string().uuid(), active: z.boolean() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    if (data.userId === context.userId) throw new Error("You can't deactivate your own account.");
    const { error: authErr } = await admin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.active ? "none" : "876000h",
    });
    if (authErr) throw new Error(authErr.message);
    const { error } = await admin.from("profiles").update({ is_active: data.active }).eq("id", data.userId);
    if (error) throw new Error(error.message);
    await audit(admin, context.userId, data.active ? "user.activated" : "user.deactivated", "user", data.userId);
    return { ok: true };
  });

/* ---------- Content ---------- */
const contentInput = z.object({
  kind: z.enum(["assignments", "submissions", "doubts"]),
  search: z.string().max(120).default(""),
  status: z.string().max(20).default("all"),
  page: z.number().int().min(1).default(1),
});

export const listContent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => contentInput.parse(i))
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const s = data.search.trim();
    let rows: any[] = [];
    let total = 0;

    if (data.kind === "assignments") {
      let q = admin
        .from("assignments")
        .select("id, title, subject, status, deadline, teacher_id, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(...range(data.page));
      if (data.status !== "all") q = q.eq("status", data.status);
      if (s) q = q.or(`title.ilike.${like(s)},subject.ilike.${like(s)}`);
      const r = await q;
      if (r.error) throw new Error(r.error.message);
      const names = await nameMap(admin, (r.data ?? []).map((x: any) => x.teacher_id));
      rows = (r.data ?? []).map((x: any) => ({
        id: x.id, title: x.title, subtitle: x.subject || "General", status: x.status,
        author: names.get(x.teacher_id) ?? "Unknown", created_at: x.created_at, flags: [],
      }));
      total = r.count ?? 0;
    } else if (data.kind === "submissions") {
      let q = admin
        .from("submissions")
        .select("id, status, grade, student_id, assignment_id, submitted_at, assignments(title)", { count: "exact" })
        .order("submitted_at", { ascending: false })
        .range(...range(data.page));
      if (data.status !== "all") q = q.eq("status", data.status);
      if (s) {
        const { data: a } = await admin.from("assignments").select("id").ilike("title", like(s));
        const ids = (a ?? []).map((x: any) => x.id);
        if (!ids.length) return { rows: [], total: 0, pageSize: PAGE_SIZE };
        q = q.in("assignment_id", ids);
      }
      const r = await q;
      if (r.error) throw new Error(r.error.message);
      const names = await nameMap(admin, (r.data ?? []).map((x: any) => x.student_id));
      rows = (r.data ?? []).map((x: any) => ({
        id: x.id, title: x.assignments?.title ?? "Assignment",
        subtitle: x.grade != null ? `Grade ${x.grade}` : "Ungraded", status: x.status,
        author: names.get(x.student_id) ?? "Unknown", created_at: x.submitted_at, flags: [],
      }));
      total = r.count ?? 0;
    } else {
      let q = admin
        .from("doubts")
        .select("id, title, subject, status, is_hidden, is_pinned, author_id, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(...range(data.page));
      if (data.status === "hidden") q = q.eq("is_hidden", true);
      else if (data.status !== "all") q = q.eq("status", data.status);
      if (s) q = q.or(`title.ilike.${like(s)},subject.ilike.${like(s)}`);
      const r = await q;
      if (r.error) throw new Error(r.error.message);
      const names = await nameMap(admin, (r.data ?? []).map((x: any) => x.author_id));
      rows = (r.data ?? []).map((x: any) => ({
        id: x.id, title: x.title, subtitle: x.subject || "General", status: x.status,
        author: names.get(x.author_id) ?? "Unknown", created_at: x.created_at,
        flags: [x.is_hidden && "hidden", x.is_pinned && "pinned"].filter(Boolean),
      }));
      total = r.count ?? 0;
    }
    return { rows, total, pageSize: PAGE_SIZE };
  });

const ACTIONS = {
  assignments: ["publish", "archive", "delete"],
  submissions: ["delete"],
  doubts: ["hide", "unhide", "pin", "unpin", "close", "reopen", "delete"],
} as const;

export const moderateContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        kind: z.enum(["assignments", "submissions", "doubts"]),
        id: z.string().uuid(),
        action: z.string(),
        reason: z.string().max(300).optional(),
      })
      .refine((v) => (ACTIONS[v.kind] as readonly string[]).includes(v.action), "Invalid action")
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const t = admin.from(data.kind);
    let res: any;
    switch (data.action) {
      case "delete":
        if (data.kind === "doubts") await admin.from("doubts").update({ accepted_reply_id: null }).eq("id", data.id);
        res = await t.delete().eq("id", data.id);
        break;
      case "publish": res = await t.update({ status: "published" }).eq("id", data.id); break;
      case "archive": res = await t.update({ status: "archived" }).eq("id", data.id); break;
      case "hide": res = await t.update({ is_hidden: true, hidden_reason: data.reason ?? "Moderated by admin" }).eq("id", data.id); break;
      case "unhide": res = await t.update({ is_hidden: false, hidden_reason: null }).eq("id", data.id); break;
      case "pin": res = await t.update({ is_pinned: true }).eq("id", data.id); break;
      case "unpin": res = await t.update({ is_pinned: false }).eq("id", data.id); break;
      case "close": res = await t.update({ status: "closed" }).eq("id", data.id); break;
      case "reopen": res = await t.update({ status: "open" }).eq("id", data.id); break;
    }
    if (res?.error) throw new Error(res.error.message);
    await audit(admin, context.userId, `${data.kind.replace(/s$/, "")}.${data.action}`, data.kind.replace(/s$/, ""), data.id,
      data.reason ? { reason: data.reason } : {});
    return { ok: true };
  });

/* ---------- Reports ---------- */
export const reportContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        targetType: z.enum(["doubt", "reply"]),
        targetId: z.string().uuid(),
        reason: z.string().trim().min(5, "Please describe the problem.").max(500),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { enforceRateLimit, sanitizeText } = await import("@/lib/security");
    await enforceRateLimit(context.supabase, "report", 10, 3600);
    const { error } = await context.supabase.from("content_reports").insert({
      reporter_id: context.userId,
      target_type: data.targetType,
      target_id: data.targetId,
      reason: sanitizeText(data.reason),
    });
    if (error) {
      if (error.code === "23505") throw new Error("You've already reported this.");
      throw new Error(error.message);
    }
    return { ok: true };
  });

export const listReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        status: z.enum(["all", "open", "resolved", "dismissed"]).default("open"),
        page: z.number().int().min(1).default(1),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    let q = admin
      .from("content_reports")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...range(data.page));
    if (data.status !== "all") q = q.eq("status", data.status);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    const list = rows ?? [];
    const dIds = list.filter((r: any) => r.target_type === "doubt").map((r: any) => r.target_id);
    const rIds = list.filter((r: any) => r.target_type === "reply").map((r: any) => r.target_id);
    const [{ data: ds }, { data: rs }] = await Promise.all([
      dIds.length ? admin.from("doubts").select("id, title, is_hidden, author_id").in("id", dIds) : { data: [] },
      rIds.length ? admin.from("doubt_replies").select("id, body, is_hidden, author_id").in("id", rIds) : { data: [] },
    ]);
    const targets = new Map<string, any>();
    (ds ?? []).forEach((d: any) => targets.set(d.id, { excerpt: d.title, hidden: d.is_hidden, author: d.author_id }));
    (rs ?? []).forEach((r: any) => targets.set(r.id, { excerpt: r.body.slice(0, 140), hidden: r.is_hidden, author: r.author_id }));
    const names = await nameMap(admin, [
      ...list.map((r: any) => r.reporter_id),
      ...[...targets.values()].map((t) => t.author),
    ]);
    return {
      rows: list.map((r: any) => {
        const t = targets.get(r.target_id);
        return {
          ...r,
          reporter: names.get(r.reporter_id) ?? "Unknown",
          excerpt: t?.excerpt ?? "(content deleted)",
          contentHidden: !!t?.hidden,
          contentExists: !!t,
          contentAuthor: t ? names.get(t.author) ?? "Unknown" : "—",
        };
      }),
      total: count ?? 0,
      pageSize: PAGE_SIZE,
    };
  });

export const resolveReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({ id: z.string().uuid(), status: z.enum(["resolved", "dismissed"]), hideContent: z.boolean().default(false) })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const { data: report } = await admin.from("content_reports").select("*").eq("id", data.id).maybeSingle();
    if (!report) throw new Error("Report not found.");
    if (data.hideContent) {
      const table = report.target_type === "doubt" ? "doubts" : "doubt_replies";
      await admin.from(table).update({ is_hidden: true, hidden_reason: `Reported: ${report.reason}`.slice(0, 300) }).eq("id", report.target_id);
    }
    const { error } = await admin
      .from("content_reports")
      .update({ status: data.status, resolved_by: context.userId, resolved_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(admin, context.userId, `report.${data.status}`, "report", data.id, {
      target_type: report.target_type, target_id: report.target_id, content_hidden: data.hideContent,
    });
    return { ok: true };
  });

/* ---------- Audit log ---------- */
export const listAuditLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        search: z.string().max(120).default(""),
        targetType: z.string().max(30).default("all"),
        page: z.number().int().min(1).default(1),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    let q = admin
      .from("audit_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...range(data.page));
    if (data.targetType !== "all") q = q.eq("target_type", data.targetType);
    if (data.search.trim()) q = q.ilike("action", like(data.search));
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    const userTargets = (rows ?? []).filter((r: any) => r.target_type === "user").map((r: any) => r.target_id);
    const names = await nameMap(admin, [...(rows ?? []).map((r: any) => r.actor_id), ...userTargets]);
    return {
      rows: (rows ?? []).map((r: any) => ({
        ...r,
        actor: names.get(r.actor_id) ?? "System",
        targetLabel: r.target_type === "user" ? names.get(r.target_id) ?? r.target_id : r.target_id,
      })),
      total: count ?? 0,
      pageSize: PAGE_SIZE,
    };
  });
