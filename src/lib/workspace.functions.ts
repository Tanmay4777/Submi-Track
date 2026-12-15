import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

async function roleOf(ctx: Ctx): Promise<"student" | "teacher" | "admin"> {
  const { data } = await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId);
  const roles = (data ?? []).map((r: any) => r.role);
  return roles.includes("admin") ? "admin" : roles.includes("teacher") ? "teacher" : "student";
}

/** Assignments visible to the caller (RLS-scoped). Teachers see their own, students published ones. */
async function visibleAssignments(ctx: Ctx, role: string) {
  let q = ctx.supabase
    .from("assignments")
    .select("id, title, subject, deadline, status, total_marks, teacher_id")
    .order("deadline", { ascending: true, nullsFirst: false })
    .limit(500);
  if (role === "teacher") q = q.eq("teacher_id", ctx.userId);
  else if (role === "student") q = q.eq("status", "published");
  const { data, error } = await q;
  if (error) throw new Error("Couldn't load assignments.");
  return (data ?? []) as any[];
}

export const getCourses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await roleOf(context);
    const list = await visibleAssignments(context, role);
    const { data: subs } = await context.supabase
      .from("submissions")
      .select("assignment_id, grade, student_id")
      .limit(2000);
    const now = Date.now();
    const map = new Map<string, any>();
    for (const a of list) {
      const key = a.subject?.trim() || "General";
      const c = map.get(key) ?? { subject: key, assignments: 0, active: 0, nextDeadline: null as string | null, submissions: 0, grades: [] as number[] };
      c.assignments++;
      if (a.status === "published") c.active++;
      if (a.status === "published" && a.deadline && new Date(a.deadline).getTime() > now && (!c.nextDeadline || a.deadline < c.nextDeadline))
        c.nextDeadline = a.deadline;
      for (const s of (subs ?? []).filter((s: any) => s.assignment_id === a.id)) {
        c.submissions++;
        if (s.grade != null && a.total_marks) c.grades.push((s.grade / a.total_marks) * 100);
      }
      map.set(key, c);
    }
    return [...map.values()]
      .map(({ grades, ...c }) => ({
        ...c,
        average: grades.length ? Math.round(grades.reduce((x: number, y: number) => x + y, 0) / grades.length) : null,
      }))
      .sort((a, b) => b.assignments - a.assignments);
  });

export const getSchedule = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await roleOf(context);
    const list = (await visibleAssignments(context, role)).filter(
      (a) => a.status === "published" && a.deadline && new Date(a.deadline).getTime() > Date.now() - 86400000,
    );
    let submitted = new Set<string>();
    if (role === "student") {
      const { data } = await context.supabase.from("submissions").select("assignment_id").eq("student_id", context.userId);
      submitted = new Set((data ?? []).map((s: any) => s.assignment_id));
    }
    return list.slice(0, 50).map((a) => ({
      id: a.id,
      title: a.title,
      subject: a.subject || "General",
      deadline: a.deadline as string,
      submitted: submitted.has(a.id),
    }));
  });

const clean = (s: string) => s.replace(/[%_,()]/g, " ").trim();

export const globalSearch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ q: z.string().trim().min(2).max(80) }).parse(i))
  .handler(async ({ data, context }) => {
    const role = await roleOf(context);
    const term = `%${clean(data.q)}%`;
    let aq = context.supabase
      .from("assignments")
      .select("id, title, subject, status")
      .or(`title.ilike.${term},subject.ilike.${term}`)
      .limit(6);
    if (role === "student") aq = aq.eq("status", "published");
    const [a, d] = await Promise.all([
      aq,
      context.supabase
        .from("doubts")
        .select("id, title, subject, status")
        .or(`title.ilike.${term},subject.ilike.${term}`)
        .limit(6),
    ]);
    let people: any[] = [];
    if (role !== "student") {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: p } = await (supabaseAdmin as any)
        .from("profiles")
        .select("id, full_name, email")
        .or(`full_name.ilike.${term},email.ilike.${term}`)
        .limit(6);
      people = p ?? [];
    }
    return {
      assignments: (a.data ?? []) as { id: string; title: string; subject: string; status: string }[],
      doubts: (d.data ?? []) as { id: string; title: string; subject: string; status: string }[],
      people: people.map((p) => ({ id: p.id as string, name: (p.full_name || p.email) as string, email: p.email as string })),
    };
  });

export const getActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const uid = context.userId;
    const [subs, doubts, replies, notes, made] = await Promise.all([
      context.supabase.from("submission_history").select("id, attempt, was_late, created_at, assignments(title)").eq("student_id", uid).order("created_at", { ascending: false }).limit(20),
      context.supabase.from("doubts").select("id, title, created_at").eq("author_id", uid).order("created_at", { ascending: false }).limit(20),
      context.supabase.from("doubt_replies").select("id, created_at, doubts(title)").eq("author_id", uid).order("created_at", { ascending: false }).limit(20),
      context.supabase.from("notifications").select("id, title, body, category, created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(30),
      context.supabase.from("assignments").select("id, title, status, created_at").eq("teacher_id", uid).order("created_at", { ascending: false }).limit(20),
    ]);
    type Item = { id: string; kind: string; title: string; detail: string; at: string };
    const items: Item[] = [
      ...(subs.data ?? []).map((s: any): Item => ({ id: `s${s.id}`, kind: "submission", title: `Submitted ${s.assignments?.title ?? "an assignment"}`, detail: `Attempt ${s.attempt}${s.was_late ? " · late" : ""}`, at: s.created_at })),
      ...(doubts.data ?? []).map((d: any): Item => ({ id: `d${d.id}`, kind: "doubt", title: `Asked “${d.title}”`, detail: "Doubts community", at: d.created_at })),
      ...(replies.data ?? []).map((r: any): Item => ({ id: `r${r.id}`, kind: "reply", title: `Replied to “${r.doubts?.title ?? "a doubt"}”`, detail: "Doubts community", at: r.created_at })),
      ...(made.data ?? []).map((a: any): Item => ({ id: `a${a.id}`, kind: "assignment", title: `Created ${a.title}`, detail: `Status: ${a.status}`, at: a.created_at })),
      ...(notes.data ?? []).map((n: any): Item => ({ id: `n${n.id}`, kind: "notification", title: n.title, detail: n.body, at: n.created_at })),
    ];
    return items.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 60);
  });
