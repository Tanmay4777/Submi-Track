import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AssignmentStatus = "draft" | "published" | "archived";
export type SubmissionStatus = "submitted" | "late" | "graded";

export type Attachment = {
  name: string;
  url: string;
  path?: string | undefined;
  size?: number | undefined;
};

export type AssignmentRow = {
  id: string;
  teacher_id: string;
  title: string;
  description: string;
  subject: string;
  attachments: Attachment[];
  deadline: string | null;
  total_marks: number;
  status: AssignmentStatus;
  created_at: string;
  updated_at: string;
  /** Student view: their own submission state, if any. */
  mySubmission: { status: SubmissionStatus; grade: number | null; submitted_at: string } | null;
  /** Teacher/admin view: how many students handed work in. */
  submissionCount: number;
};

const attachmentSchema = z
  .object({
    name: z.string().trim().min(1, "Attachment name is required.").max(200),
    url: z.string().trim().max(2000).default(""),
    path: z.string().trim().max(400).default(""),
    size: z
      .number()
      .int()
      .min(0)
      .max(20 * 1024 * 1024, "Files must be 20 MB or smaller.")
      .default(0),
  })
  .refine((a) => a.url !== "" || a.path !== "", "Attachment needs a link or an uploaded file.")
  .refine(
    (a) => a.url === "" || /^https?:\/\/\S+$/i.test(a.url),
    "Attachment link must be a valid URL.",
  );

const assignmentInput = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(160),
  description: z.string().trim().max(4000).default(""),
  subject: z.string().trim().min(1, "Subject is required.").max(80),
  attachments: z.array(attachmentSchema).max(10).default([]),
  deadline: z.string().trim().min(1).nullable().default(null),
  total_marks: z.number().int().min(1, "Marks must be at least 1.").max(1000),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
});

const listInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(8),
  search: z.string().trim().max(160).default(""),
  status: z.enum(["all", "draft", "published", "archived"]).default("all"),
  subject: z.string().trim().max(80).default("all"),
});

type Ctx = { supabase: any; userId: string };

async function roleOf({ supabase, userId }: Ctx) {
  const [{ data: isAdmin }, { data: isTeacher }] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "teacher" }),
  ]);
  return isAdmin ? "admin" : isTeacher ? "teacher" : "student";
}

async function requireTeacher(ctx: Ctx) {
  const role = await roleOf(ctx);
  if (role === "student") throw new Error("Forbidden: teacher or administrator role required.");
  return role;
}

export const listAssignments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => listInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });

    let query = supabase
      .from("assignments")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (role === "student") {
      query = query.eq("status", "published");
    } else {
      if (role === "teacher") query = query.eq("teacher_id", userId);
      if (data.status !== "all") query = query.eq("status", data.status);
    }
    if (data.subject !== "all") query = query.eq("subject", data.subject);
    if (data.search) {
      const term = data.search.replace(/[,%]/g, " ");
      query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,subject.ilike.%${term}%`);
    }

    const from = (data.page - 1) * data.pageSize;
    const { data: rows, count, error } = await query.range(from, from + data.pageSize - 1);
    if (error) throw new Error(error.message);

    const list = (rows ?? []) as AssignmentRow[];
    const ids = list.map((r) => r.id);

    let mine: Record<string, AssignmentRow["mySubmission"]> = {};
    let counts: Record<string, number> = {};
    if (ids.length) {
      const { data: subs } = await supabase
        .from("submissions")
        .select("assignment_id, student_id, status, grade, submitted_at")
        .in("assignment_id", ids);
      for (const s of subs ?? []) {
        counts[s.assignment_id] = (counts[s.assignment_id] ?? 0) + 1;
        if (s.student_id === userId) {
          mine[s.assignment_id] = {
            status: s.status,
            grade: s.grade,
            submitted_at: s.submitted_at,
          };
        }
      }
    }

    return {
      role,
      total: count ?? 0,
      page: data.page,
      pageSize: data.pageSize,
      rows: list.map((r) => ({
        ...r,
        attachments: Array.isArray(r.attachments) ? r.attachments : [],
        mySubmission: mine[r.id] ?? null,
        submissionCount: counts[r.id] ?? 0,
      })),
    };
  });

export const listSubjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase.from("assignments").select("subject");
    if (error) throw new Error(error.message);
    return Array.from(
      new Set(((data ?? []) as { subject: string }[]).map((r) => r.subject).filter(Boolean)),
    ).sort();
  });

export const createAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => assignmentInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    await requireTeacher({ supabase, userId });
    const { enforceRateLimit } = await import("@/lib/security");
    await enforceRateLimit(supabase, "assignment_create", 30, 3600);
    const { data: row, error } = await supabase
      .from("assignments")
      .insert({ ...data, teacher_id: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id as string };
  });

export const updateAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    assignmentInput.extend({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    await requireTeacher({ supabase, userId });
    const { id, ...patch } = data;
    const { error } = await supabase.from("assignments").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setAssignmentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ id: z.string().uuid(), status: z.enum(["draft", "published", "archived"]) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    await requireTeacher({ supabase, userId });
    const { error } = await supabase
      .from("assignments")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    await requireTeacher({ supabase, userId });
    const { error } = await supabase.from("assignments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const submitAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        assignment_id: z.string().uuid(),
        note: z.string().trim().max(2000).default(""),
        attachments: z.array(attachmentSchema).max(10).default([]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { enforceRateLimit, sanitizeText } = await import("@/lib/security");
    await enforceRateLimit(supabase, "submit", 20, 600);
    data.note = sanitizeText(data.note);
    const { data: assignment, error: readError } = await supabase
      .from("assignments")
      .select("id, deadline, status")
      .eq("id", data.assignment_id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!assignment || assignment.status !== "published")
      throw new Error("This assignment is not open for submissions.");

    const late = assignment.deadline ? new Date(assignment.deadline) < new Date() : false;
    const { data: saved, error } = await supabase
      .from("submissions")
      .upsert(
        {
          assignment_id: data.assignment_id,
          student_id: userId,
          note: data.note,
          attachments: data.attachments,
          status: late ? "late" : "submitted",
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "assignment_id,student_id" },
      )
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { count } = await supabase
      .from("submission_history")
      .select("id", { count: "exact", head: true })
      .eq("submission_id", saved.id);

    await supabase.from("submission_history").insert({
      submission_id: saved.id,
      assignment_id: data.assignment_id,
      student_id: userId,
      attempt: (count ?? 0) + 1,
      note: data.note,
      attachments: data.attachments,
      was_late: late,
    });

    return { ok: true, late };
  });
