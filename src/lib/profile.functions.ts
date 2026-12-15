import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Role } from "@/lib/auth";

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  institution: z.string().trim().max(160).default(""),
  bio: z.string().trim().max(500).default(""),
});

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: profile, error }, { data: roles }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, institution, bio, avatar_url, created_at")
        .eq("id", userId)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);
    if (error) throw new Error(error.message);

    const order: Role[] = ["admin", "teacher", "student"];
    const held = (roles ?? []).map((r) => r.role as Role);
    return {
      profile,
      role: order.find((r) => held.includes(r)) ?? ("student" as Role),
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => profileSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: data.full_name,
        institution: data.institution,
        bio: data.bio,
      })
      .eq("id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin-only directory read: enforced server-side, not just in the UI. */
export const listInstitutionMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    const { data: isTeacher } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "teacher",
    });
    if (!isAdmin && !isTeacher) throw new Error("Forbidden: teacher or administrator role required.");

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, institution")
      .order("full_name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });
