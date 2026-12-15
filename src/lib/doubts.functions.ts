import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Attachment } from "@/lib/assignments.functions";

export type DoubtStatus = "open" | "resolved" | "closed";
export type AuthorRole = "student" | "teacher" | "admin";

export type Author = { id: string; name: string; role: AuthorRole };

export type DoubtRow = {
  id: string;
  title: string;
  description: string;
  subject: string;
  attachments: Attachment[];
  status: DoubtStatus;
  accepted_reply_id: string | null;
  is_pinned: boolean;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  author: Author;
  replyCount: number;
  canModerate: boolean;
  canEdit: boolean;
};

export type ReplyRow = {
  id: string;
  doubt_id: string;
  parent_id: string | null;
  body: string;
  attachments: Attachment[];
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  author: Author;
  upvotes: number;
  hasVoted: boolean;
  isAccepted: boolean;
  canEdit: boolean;
};

type Ctx = { supabase: any; userId: string };

async function roleOf({ supabase, userId }: Ctx): Promise<AuthorRole> {
  const [{ data: isAdmin }, { data: isTeacher }] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "teacher" }),
  ]);
  return isAdmin ? "admin" : isTeacher ? "teacher" : "student";
}

/** Display names + roles for post authors. Profiles are RLS-scoped to their owner,
 * so resolve the public-facing fields (name, role) with elevated access. */
async function authorsFor(ids: string[]): Promise<Map<string, Author>> {
  const map = new Map<string, Author>();
  const unique = Array.from(new Set(ids)).filter(Boolean);
  if (!unique.length) return map;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: profiles }, { data: roles }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id, full_name, email").in("id", unique),
    supabaseAdmin.from("user_roles").select("user_id, role").in("user_id", unique),
  ]);

  const rank: AuthorRole[] = ["admin", "teacher", "student"];
  const roleById = new Map<string, AuthorRole>();
  for (const r of roles ?? []) {
    const current = roleById.get(r.user_id);
    const next = r.role as AuthorRole;
    if (!current || rank.indexOf(next) < rank.indexOf(current)) roleById.set(r.user_id, next);
  }

  for (const id of unique) {
    const p = (profiles ?? []).find((x: any) => x.id === id);
    map.set(id, {
      id,
      name: p?.full_name?.trim() || p?.email?.split("@")[0] || "Member",
      role: roleById.get(id) ?? "student",
    });
  }
  return map;
}

const attachmentSchema = z
  .object({
    name: z.string().trim().min(1, "Attachment name is required.").max(200),
    url: z.string().trim().max(2000).default(""),
    path: z.string().trim().max(400).default(""),
    size: z.number().int().min(0).default(0),
  })
  .refine((a) => a.url !== "" || a.path !== "", "Attachment needs a link or a file.")
  .refine(
    (a) => a.url === "" || /^https?:\/\/\S+$/i.test(a.url),
    "Attachment link must be a valid URL.",
  );

const doubtInput = z.object({
  title: z.string().trim().min(6, "Title must be at least 6 characters.").max(160),
  description: z.string().trim().min(10, "Please describe your doubt (10+ characters).").max(6000),
  subject: z.string().trim().min(1, "Subject is required.").max(80),
  attachments: z.array(attachmentSchema).max(5).default([]),
});

const listInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(8),
  search: z.string().trim().max(160).default(""),
  subject: z.string().trim().max(80).default("all"),
  status: z.enum(["all", "open", "resolved", "closed", "unanswered"]).default("all"),
  sort: z.enum(["newest", "oldest", "active"]).default("newest"),
});

export const listDoubts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => listInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });

    let query = supabase
      .from("doubts")
      .select(
        "id, author_id, title, description, subject, attachments, status, accepted_reply_id, is_pinned, is_hidden, created_at, updated_at",
        { count: "exact" },
      );

    if (data.subject !== "all") query = query.eq("subject", data.subject);
    if (data.status === "unanswered") query = query.is("accepted_reply_id", null);
    else if (data.status !== "all") query = query.eq("status", data.status);
    if (data.search) {
      const term = data.search.replace(/[,%()]/g, " ").trim();
      if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
    }

    query = query.order("is_pinned", { ascending: false });
    if (data.sort === "oldest") query = query.order("created_at", { ascending: true });
    else if (data.sort === "active") query = query.order("updated_at", { ascending: false });
    else query = query.order("created_at", { ascending: false });

    const from = (data.page - 1) * data.pageSize;
    const { data: rows, count, error } = await query.range(from, from + data.pageSize - 1);
    if (error) throw new Error(error.message);

    const list = (rows ?? []) as any[];
    const authors = await authorsFor(list.map((r) => r.author_id));

    const counts: Record<string, number> = {};
    if (list.length) {
      const { data: replies } = await supabase
        .from("doubt_replies")
        .select("doubt_id")
        .in(
          "doubt_id",
          list.map((r) => r.id),
        );
      for (const r of replies ?? []) counts[r.doubt_id] = (counts[r.doubt_id] ?? 0) + 1;
    }

    const result: DoubtRow[] = list.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description ?? "",
      subject: r.subject ?? "",
      attachments: Array.isArray(r.attachments) ? r.attachments : [],
      status: r.status,
      accepted_reply_id: r.accepted_reply_id,
      is_pinned: r.is_pinned,
      is_hidden: r.is_hidden,
      created_at: r.created_at,
      updated_at: r.updated_at,
      author: authors.get(r.author_id) ?? { id: r.author_id, name: "Member", role: "student" },
      replyCount: counts[r.id] ?? 0,
      canModerate: role === "admin" || role === "teacher" || r.author_id === userId,
      canEdit: r.author_id === userId || role === "admin",
    }));

    return { role, total: count ?? 0, page: data.page, pageSize: data.pageSize, rows: result };
  });

export const listDoubtSubjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data } = await supabase.from("doubts").select("subject").limit(500);
    const set = new Set<string>();
    for (const row of (data ?? []) as any[]) if (row.subject) set.add(row.subject);
    return Array.from(set).sort();
  });

export const listReplies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ doubtId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });

    const [{ data: doubt }, { data: rows, error }] = await Promise.all([
      supabase
        .from("doubts")
        .select("accepted_reply_id, author_id")
        .eq("id", data.doubtId)
        .maybeSingle(),
      supabase
        .from("doubt_replies")
        .select(
          "id, doubt_id, parent_id, author_id, body, attachments, is_hidden, created_at, updated_at",
        )
        .eq("doubt_id", data.doubtId)
        .order("created_at", { ascending: true }),
    ]);
    if (error) throw new Error(error.message);

    const list = (rows ?? []) as any[];
    const authors = await authorsFor(list.map((r) => r.author_id));

    const votes: Record<string, number> = {};
    const mine = new Set<string>();
    if (list.length) {
      const ids = list.map((r) => r.id);
      // Vote rows are private to each voter; count them server-side for replies the caller can already see.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: voteRows } = await (supabaseAdmin as any)
        .from("doubt_reply_votes")
        .select("reply_id, user_id")
        .in("reply_id", ids);
      for (const v of voteRows ?? []) {
        votes[v.reply_id] = (votes[v.reply_id] ?? 0) + 1;
        if (v.user_id === userId) mine.add(v.reply_id);
      }
    }

    const replies: ReplyRow[] = list.map((r) => ({
      id: r.id,
      doubt_id: r.doubt_id,
      parent_id: r.parent_id,
      body: r.body,
      attachments: Array.isArray(r.attachments) ? r.attachments : [],
      is_hidden: r.is_hidden,
      created_at: r.created_at,
      updated_at: r.updated_at,
      author: authors.get(r.author_id) ?? { id: r.author_id, name: "Member", role: "student" },
      upvotes: votes[r.id] ?? 0,
      hasVoted: mine.has(r.id),
      isAccepted: doubt?.accepted_reply_id === r.id,
      canEdit: r.author_id === userId || role === "admin",
    }));

    return {
      role,
      isAsker: doubt?.author_id === userId,
      acceptedReplyId: (doubt?.accepted_reply_id ?? null) as string | null,
      replies,
    };
  });

export const createDoubt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => doubtInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { enforceRateLimit, sanitizeText } = await import("@/lib/security");
    await enforceRateLimit(supabase, "doubt_create", 10, 600);
    const clean = {
      ...data,
      title: sanitizeText(data.title),
      description: sanitizeText(data.description),
      subject: sanitizeText(data.subject),
    };
    if (clean.title.length < 6) throw new Error("Title must be at least 6 characters.");
    const { data: row, error } = await supabase
      .from("doubts")
      .insert({ ...clean, author_id: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id as string };
  });

export const updateDoubt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    doubtInput.extend({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { id, ...rest } = data;
    const { error } = await supabase.from("doubts").update(rest).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteDoubt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("doubts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setDoubtStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["open", "resolved", "closed"]).optional(),
        is_pinned: z.boolean().optional(),
        is_hidden: z.boolean().optional(),
        hidden_reason: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { id, ...patch } = data;
    const { error } = await supabase.from("doubts").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        doubtId: z.string().uuid(),
        parentId: z.string().uuid().nullable().default(null),
        body: z.string().trim().min(2, "Write a reply first.").max(4000),
        attachments: z.array(attachmentSchema).max(5).default([]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { enforceRateLimit, sanitizeText } = await import("@/lib/security");
    await enforceRateLimit(supabase, "reply", 30, 600);
    data.body = sanitizeText(data.body);
    if (data.body.length < 2) throw new Error("Write a reply first.");

    const { data: doubt } = await supabase
      .from("doubts")
      .select("status")
      .eq("id", data.doubtId)
      .maybeSingle();
    if (!doubt) throw new Error("This discussion no longer exists.");
    if (doubt.status === "closed") throw new Error("This discussion is closed for new replies.");

    const { error } = await supabase.from("doubt_replies").insert({
      doubt_id: data.doubtId,
      parent_id: data.parentId,
      author_id: userId,
      body: data.body,
      attachments: data.attachments,
    });
    if (error) throw new Error(error.message);

    // Bump the parent post so "recently active" sorting stays meaningful.
    await supabase
      .from("doubts")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", data.doubtId);
    return { ok: true };
  });

export const updateReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        body: z.string().trim().min(2).max(4000).optional(),
        is_hidden: z.boolean().optional(),
        hidden_reason: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { id, ...patch } = data;
    const { error } = await supabase.from("doubt_replies").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("doubt_replies").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleUpvote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ replyId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: existing } = await supabase
      .from("doubt_reply_votes")
      .select("id")
      .eq("reply_id", data.replyId)
      .eq("user_id", userId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase.from("doubt_reply_votes").delete().eq("id", existing.id);
      if (error) throw new Error(error.message);
      return { voted: false };
    }
    const { error } = await supabase
      .from("doubt_reply_votes")
      .insert({ reply_id: data.replyId, user_id: userId });
    if (error) throw new Error(error.message);
    return { voted: true };
  });

export const acceptAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ doubtId: z.string().uuid(), replyId: z.string().uuid().nullable() })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const role = await roleOf({ supabase, userId });

    const { data: doubt } = await supabase
      .from("doubts")
      .select("author_id")
      .eq("id", data.doubtId)
      .maybeSingle();
    if (!doubt) throw new Error("This discussion no longer exists.");
    if (doubt.author_id !== userId && role === "student")
      throw new Error("Only the person who asked, a teacher or an admin can accept an answer.");

    const { error } = await supabase
      .from("doubts")
      .update({
        accepted_reply_id: data.replyId,
        status: data.replyId ? "resolved" : "open",
      })
      .eq("id", data.doubtId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
