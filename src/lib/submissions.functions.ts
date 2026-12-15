import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Attachment, SubmissionStatus } from "@/lib/assignments.functions";

export type SubmissionRow = {
  id: string;
  assignment_id: string;
  assignment_title: string;
  assignment_subject: string;
  total_marks: number;
  deadline: string | null;
  student_id: string;
  student_name: string;
  student_email: string;
  note: string;
  attachments: Attachment[];
  status: SubmissionStatus;
  grade: number | null;
  feedback: string | null;
  submitted_at: string;
  attempts: number;
};

export type HistoryRow = {
  id: string;
  attempt: number;
  note: string;
  attachments: Attachment[];
  was_late: boolean;
  created_at: string;
};

type Ctx = { supabase: any; userId: string };

async function roleOf({ supabase, userId }: Ctx) {
  const [{ data: isAdmin }, { data: isTeacher }] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "teacher" }),
  ]);
  return isAdmin ? "admin" : isTeacher ? "teacher" : "student";
}

const listInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(10),
  status: z.enum(["all", "submitted", "late", "graded"]).default("all"),
  assignmentId: z.string().uuid().nullable().default(null),
  search: z.string().trim().max(160).default(""),
});

export const listSubmissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => listInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });

    let query = supabase
      .from("submissions")
      .select(
        "id, assignment_id, student_id, note, attachments, status, grade, feedback, submitted_at, assignments!inner(title, subject, total_marks, deadline, teacher_id)",
        { count: "exact" },
      )
      .order("submitted_at", { ascending: false });

    if (role === "student") query = query.eq("student_id", userId);
    if (role === "teacher") query = query.eq("assignments.teacher_id", userId);
    if (data.status !== "all") query = query.eq("status", data.status);
    if (data.assignmentId) query = query.eq("assignment_id", data.assignmentId);
    if (data.search) {
      const term = data.search.replace(/[,%]/g, " ");
      query = query.ilike("assignments.title", `%${term}%`);
    }

    const from = (data.page - 1) * data.pageSize;
    const { data: rows, count, error } = await query.range(from, from + data.pageSize - 1);
    if (error) throw new Error(error.message);

    const list = (rows ?? []) as any[];

    // Student display names: teachers/admins may not read other profiles under RLS,
    // so resolve them with elevated access only after the role check above.
    const names = new Map<string, { name: string; email: string }>();
    if (role !== "student" && list.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const ids = Array.from(new Set(list.map((r) => r.student_id)));
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ids);
      for (const p of profiles ?? [])
        names.set(p.id, { name: p.full_name || p.email || "Student", email: p.email ?? "" });
    }

    let attempts: Record<string, number> = {};
    if (list.length) {
      const { data: history } = await supabase
        .from("submission_history")
        .select("submission_id")
        .in(
          "submission_id",
          list.map((r) => r.id),
        );
      for (const h of history ?? [])
        attempts[h.submission_id] = (attempts[h.submission_id] ?? 0) + 1;
    }

    const result: SubmissionRow[] = list.map((r) => ({
      id: r.id,
      assignment_id: r.assignment_id,
      assignment_title: r.assignments?.title ?? "Assignment",
      assignment_subject: r.assignments?.subject ?? "",
      total_marks: r.assignments?.total_marks ?? 100,
      deadline: r.assignments?.deadline ?? null,
      student_id: r.student_id,
      student_name: names.get(r.student_id)?.name ?? "You",
      student_email: names.get(r.student_id)?.email ?? "",
      note: r.note ?? "",
      attachments: Array.isArray(r.attachments) ? r.attachments : [],
      status: r.status,
      grade: r.grade,
      feedback: r.feedback,
      submitted_at: r.submitted_at,
      attempts: attempts[r.id] ?? 1,
    }));

    return { role, total: count ?? 0, page: data.page, pageSize: data.pageSize, rows: result };
  });

export const listSubmissionHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ submissionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: rows, error } = await supabase
      .from("submission_history")
      .select("id, attempt, note, attachments, was_late, created_at")
      .eq("submission_id", data.submissionId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((rows ?? []) as HistoryRow[]).map((r) => ({
      ...r,
      attachments: Array.isArray(r.attachments) ? r.attachments : [],
    }));
  });

export const getSubmissionFileUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ path: z.string().trim().min(1).max(400), download: z.boolean().default(false) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: signed, error } = await supabase.storage
      .from("submissions")
      .createSignedUrl(data.path, 60 * 5, data.download ? { download: true } : undefined);
    if (error || !signed?.signedUrl) throw new Error("You don't have access to this file.");
    return { url: signed.signedUrl as string };
  });

export const gradeSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        grade: z.number().int().min(0).max(1000),
        feedback: z.string().trim().max(2000).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });
    if (role === "student") throw new Error("Only teachers can grade submissions.");

    const { data: sub, error: readError } = await supabase
      .from("submissions")
      .select("id, assignments!inner(total_marks)")
      .eq("id", data.id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!sub) throw new Error("Submission not found.");
    const max = (sub as any).assignments?.total_marks ?? 100;
    if (data.grade > max) throw new Error(`Grade cannot exceed ${max} marks.`);

    const { error } = await supabase
      .from("submissions")
      .update({ grade: data.grade, feedback: data.feedback, status: "graded" })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setSubmissionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ id: z.string().uuid(), status: z.enum(["submitted", "late", "graded"]) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });
    if (role === "student") throw new Error("Only teachers can change submission status.");
    const { error } = await supabase
      .from("submissions")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
