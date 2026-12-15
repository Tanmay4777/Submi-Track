import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

async function roleOf({ supabase, userId }: Ctx) {
  const [{ data: isAdmin }, { data: isTeacher }] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "teacher" }),
  ]);
  return isAdmin ? "admin" : isTeacher ? "teacher" : "student";
}

export type Point = { label: string; value: number };
export type Series = { label: string; a: number; b: number };

export type StudentAnalytics = {
  role: "student";
  subjects: string[];
  kpis: {
    published: number;
    submitted: number;
    pending: number;
    late: number;
    graded: number;
    averagePercent: number | null;
    onTimeRate: number | null;
  };
  upcoming: { id: string; title: string; subject: string; deadline: string; submitted: boolean }[];
  gradeTrend: Point[];
  subjectPerformance: Point[];
  history: {
    id: string;
    title: string;
    subject: string;
    status: string;
    grade: number | null;
    total_marks: number;
    submitted_at: string;
  }[];
};

export type TeacherAnalytics = {
  role: "teacher";
  subjects: string[];
  kpis: {
    assignments: number;
    published: number;
    submissions: number;
    late: number;
    pendingGrading: number;
    submissionRate: number | null;
    classAverage: number | null;
    students: number;
  };
  perAssignment: Series[];
  gradeDistribution: Point[];
  activity: Point[];
};

export type AdminAnalytics = {
  role: "admin";
  subjects: string[];
  kpis: {
    users: number;
    students: number;
    teachers: number;
    admins: number;
    assignments: number;
    published: number;
    submissions: number;
    late: number;
    graded: number;
    platformAverage: number | null;
  };
  usersByRole: Point[];
  assignmentsByStatus: Point[];
  activity: Series[];
  topSubjects: Point[];
};

export type AnalyticsResult = StudentAnalytics | TeacherAnalytics | AdminAnalytics;

const input = z.object({
  days: z.number().int().min(0).max(365).default(90),
  subject: z.string().trim().max(80).default("all"),
});

function sinceISO(days: number) {
  if (!days) return null;
  return new Date(Date.now() - days * 86400000).toISOString();
}

function dayKey(iso: string) {
  return iso.slice(0, 10);
}

function pct(grade: number | null, total: number) {
  if (grade === null || !total) return null;
  return Math.round((grade / total) * 1000) / 10;
}

function avg(values: number[]) {
  if (!values.length) return null;
  return Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10;
}

function bucketDays(days: number) {
  return days === 0 ? 90 : Math.min(days, 90);
}

export const getAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => input.parse(raw ?? {}))
  .handler(async ({ data, context }): Promise<AnalyticsResult> => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });
    const since = sinceISO(data.days);
    const subjectFilter = data.subject && data.subject !== "all" ? data.subject : null;

    if (role === "student") {
      let aq = supabase
        .from("assignments")
        .select("id,title,subject,deadline,total_marks,created_at")
        .eq("status", "published");
      if (subjectFilter) aq = aq.eq("subject", subjectFilter);
      if (since) aq = aq.gte("created_at", since);

      const [{ data: assignments, error: aErr }, { data: subs, error: sErr }] = await Promise.all([
        aq,
        supabase
          .from("submissions")
          .select("id,assignment_id,status,grade,submitted_at")
          .eq("student_id", userId),
      ]);
      if (aErr) throw new Error(aErr.message);
      if (sErr) throw new Error(sErr.message);

      const { data: allSubjectRows } = await supabase
        .from("assignments")
        .select("subject")
        .eq("status", "published");
      const subjects = Array.from(
        new Set(((allSubjectRows ?? []) as { subject: string }[]).map((r) => r.subject).filter(Boolean)),
      ).sort();

      const rows = (assignments ?? []) as {
        id: string;
        title: string;
        subject: string;
        deadline: string | null;
        total_marks: number;
      }[];
      const byId = new Map(rows.map((r) => [r.id, r]));
      const mine = ((subs ?? []) as {
        id: string;
        assignment_id: string;
        status: string;
        grade: number | null;
        submitted_at: string;
      }[]).filter((s) => byId.has(s.assignment_id));

      const submittedIds = new Set(mine.map((s) => s.assignment_id));
      const graded = mine.filter((s) => s.grade !== null);
      const percents = graded
        .map((s) => pct(s.grade, byId.get(s.assignment_id)?.total_marks ?? 0))
        .filter((v): v is number => v !== null);
      const late = mine.filter((s) => s.status === "late").length;

      const upcoming = rows
        .filter((r) => r.deadline && new Date(r.deadline).getTime() >= Date.now())
        .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
        .slice(0, 6)
        .map((r) => ({
          id: r.id,
          title: r.title,
          subject: r.subject,
          deadline: r.deadline as string,
          submitted: submittedIds.has(r.id),
        }));

      const gradeTrend = graded
        .slice()
        .sort((a, b) => (a.submitted_at < b.submitted_at ? -1 : 1))
        .map((s) => ({
          label: new Date(s.submitted_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
          value: pct(s.grade, byId.get(s.assignment_id)?.total_marks ?? 0) ?? 0,
        }));

      const bySubject = new Map<string, number[]>();
      for (const s of graded) {
        const a = byId.get(s.assignment_id);
        const p = pct(s.grade, a?.total_marks ?? 0);
        if (!a || p === null) continue;
        bySubject.set(a.subject, [...(bySubject.get(a.subject) ?? []), p]);
      }

      const history = mine
        .slice()
        .sort((a, b) => (a.submitted_at < b.submitted_at ? 1 : -1))
        .slice(0, 8)
        .map((s) => {
          const a = byId.get(s.assignment_id)!;
          return {
            id: s.id,
            title: a.title,
            subject: a.subject,
            status: s.status,
            grade: s.grade,
            total_marks: a.total_marks,
            submitted_at: s.submitted_at,
          };
        });

      return {
        role: "student",
        subjects,
        kpis: {
          published: rows.length,
          submitted: mine.length,
          pending: Math.max(rows.length - mine.length, 0),
          late,
          graded: graded.length,
          averagePercent: avg(percents),
          onTimeRate: mine.length ? Math.round(((mine.length - late) / mine.length) * 100) : null,
        },
        upcoming,
        gradeTrend,
        subjectPerformance: Array.from(bySubject.entries()).map(([label, vals]) => ({
          label,
          value: avg(vals) ?? 0,
        })),
        history,
      };
    }

    if (role === "teacher") {
      let aq = supabase
        .from("assignments")
        .select("id,title,subject,status,total_marks,created_at")
        .eq("teacher_id", userId);
      if (subjectFilter) aq = aq.eq("subject", subjectFilter);
      if (since) aq = aq.gte("created_at", since);
      const { data: assignments, error: aErr } = await aq;
      if (aErr) throw new Error(aErr.message);

      const rows = (assignments ?? []) as {
        id: string;
        title: string;
        subject: string;
        status: string;
        total_marks: number;
      }[];
      const byId = new Map(rows.map((r) => [r.id, r]));
      const ids = rows.map((r) => r.id);

      const { data: subs } = ids.length
        ? await supabase
            .from("submissions")
            .select("id,assignment_id,status,grade,submitted_at")
            .in("assignment_id", ids)
        : { data: [] };

      const mine = (subs ?? []) as {
        assignment_id: string;
        status: string;
        grade: number | null;
        submitted_at: string;
      }[];

      const { data: allSubjectRows } = await supabase
        .from("assignments")
        .select("subject")
        .eq("teacher_id", userId);
      const subjects = Array.from(
        new Set(((allSubjectRows ?? []) as { subject: string }[]).map((r) => r.subject).filter(Boolean)),
      ).sort();

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { count: studentCount } = await supabaseAdmin
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role", "student");
      const students = studentCount ?? 0;

      const published = rows.filter((r) => r.status === "published");
      const late = mine.filter((s) => s.status === "late").length;
      const gradedSubs = mine.filter((s) => s.grade !== null);
      const percents = gradedSubs
        .map((s) => pct(s.grade, byId.get(s.assignment_id)?.total_marks ?? 0))
        .filter((v): v is number => v !== null);
      const expected = published.length * students;

      const perAssignment = published.slice(0, 10).map((a) => {
        const list = mine.filter((s) => s.assignment_id === a.id);
        return {
          label: a.title.length > 18 ? `${a.title.slice(0, 17)}…` : a.title,
          a: list.length,
          b: list.filter((s) => s.status === "late").length,
        };
      });

      const buckets: Record<string, number> = { "0-49": 0, "50-64": 0, "65-79": 0, "80-89": 0, "90-100": 0 };
      for (const p of percents) {
        const key = p < 50 ? "0-49" : p < 65 ? "50-64" : p < 80 ? "65-79" : p < 90 ? "80-89" : "90-100";
        buckets[key] = (buckets[key] ?? 0) + 1;
      }

      const window = bucketDays(data.days);
      const counts = new Map<string, number>();
      for (let i = window - 1; i >= 0; i--) {
        counts.set(dayKey(new Date(Date.now() - i * 86400000).toISOString()), 0);
      }
      for (const s of mine) {
        const k = dayKey(s.submitted_at);
        if (counts.has(k)) counts.set(k, (counts.get(k) ?? 0) + 1);
      }

      return {
        role: "teacher",
        subjects,
        kpis: {
          assignments: rows.length,
          published: published.length,
          submissions: mine.length,
          late,
          pendingGrading: mine.length - gradedSubs.length,
          submissionRate: expected ? Math.round((mine.length / expected) * 100) : null,
          classAverage: avg(percents),
          students,
        },
        perAssignment,
        gradeDistribution: Object.entries(buckets).map(([label, value]) => ({ label, value })),
        activity: Array.from(counts.entries()).map(([label, value]) => ({
          label: label.slice(5),
          value,
        })),
      };
    }

    // admin
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: roleRows }, { data: assignmentRows }, { data: submissionRows }] = await Promise.all([
      supabaseAdmin.from("user_roles").select("role"),
      supabaseAdmin.from("assignments").select("id,subject,status,total_marks,created_at"),
      supabaseAdmin.from("submissions").select("id,assignment_id,status,grade,submitted_at"),
    ]);

    const roles = (roleRows ?? []) as { role: string }[];
    let assignments = (assignmentRows ?? []) as {
      id: string;
      subject: string;
      status: string;
      total_marks: number;
      created_at: string;
    }[];
    if (subjectFilter) assignments = assignments.filter((a) => a.subject === subjectFilter);
    if (since) assignments = assignments.filter((a) => a.created_at >= since);
    const assignmentById = new Map(assignments.map((a) => [a.id, a]));
    const submissions = ((submissionRows ?? []) as {
      assignment_id: string;
      status: string;
      grade: number | null;
      submitted_at: string;
    }[]).filter((s) => assignmentById.has(s.assignment_id));

    const subjects = Array.from(
      new Set(
        ((assignmentRows ?? []) as { subject: string }[]).map((a) => a.subject).filter(Boolean),
      ),
    ).sort();

    const students = roles.filter((r) => r.role === "student").length;
    const teachers = roles.filter((r) => r.role === "teacher").length;
    const admins = roles.filter((r) => r.role === "admin").length;
    const gradedSubs = submissions.filter((s) => s.grade !== null);
    const percents = gradedSubs
      .map((s) => pct(s.grade, assignmentById.get(s.assignment_id)?.total_marks ?? 0))
      .filter((v): v is number => v !== null);

    const statusCounts: Record<string, number> = { draft: 0, published: 0, archived: 0 };
    for (const a of assignments) statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;

    const window = bucketDays(data.days);
    const created = new Map<string, number>();
    const handed = new Map<string, number>();
    for (let i = window - 1; i >= 0; i--) {
      const k = dayKey(new Date(Date.now() - i * 86400000).toISOString());
      created.set(k, 0);
      handed.set(k, 0);
    }
    for (const a of assignments) {
      const k = dayKey(a.created_at);
      if (created.has(k)) created.set(k, (created.get(k) ?? 0) + 1);
    }
    for (const s of submissions) {
      const k = dayKey(s.submitted_at);
      if (handed.has(k)) handed.set(k, (handed.get(k) ?? 0) + 1);
    }

    const subjectCounts = new Map<string, number>();
    for (const a of assignments) subjectCounts.set(a.subject, (subjectCounts.get(a.subject) ?? 0) + 1);

    return {
      role: "admin",
      subjects,
      kpis: {
        users: roles.length,
        students,
        teachers,
        admins,
        assignments: assignments.length,
        published: statusCounts["published"] ?? 0,
        submissions: submissions.length,
        late: submissions.filter((s) => s.status === "late").length,
        graded: gradedSubs.length,
        platformAverage: avg(percents),
      },
      usersByRole: [
        { label: "Students", value: students },
        { label: "Teachers", value: teachers },
        { label: "Admins", value: admins },
      ],
      assignmentsByStatus: Object.entries(statusCounts).map(([label, value]) => ({ label, value })),
      activity: Array.from(created.entries()).map(([label, value]) => ({
        label: label.slice(5),
        a: value,
        b: handed.get(label) ?? 0,
      })),
      topSubjects: Array.from(subjectCounts.entries())
        .sort((x, y) => y[1] - x[1])
        .slice(0, 6)
        .map(([label, value]) => ({ label, value })),
    };
  });
