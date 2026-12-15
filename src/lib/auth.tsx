import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Role = "student" | "teacher" | "admin";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  institution: string;
  bio: string;
  avatarUrl: string | null;
};

export type SignUpResult = { needsEmailConfirmation: boolean };

type AuthState = {
  user: User | null;
  session: Session | null;
  status: "loading" | "authenticated" | "unauthenticated";
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signUp: (input: {
    name: string;
    email: string;
    password: string;
    role: Role;
    institution?: string;
  }) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  teacher: "Teacher",
  admin: "Administrator",
};

export function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePassword(password: string) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
    return "Password must include at least one letter and one number.";
  return null;
}

function friendlyError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Incorrect email or password.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email before signing in.";
  if (/already registered|already been registered/i.test(message))
    return "An account with this email already exists.";
  return message;
}

async function loadUser(session: Session): Promise<User> {
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email, institution, bio, avatar_url")
      .eq("id", session.user.id)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", session.user.id),
  ]);

  const order: Role[] = ["admin", "teacher", "student"];
  const held = (roles ?? []).map((r) => r.role as Role);
  const role = order.find((r) => held.includes(r)) ?? "student";

  return {
    id: session.user.id,
    name:
      profile?.full_name?.trim() ||
      (session.user.email ?? "member").split("@")[0] ||
      "Member",
    email: profile?.email || session.user.email || "",
    role,
    institution: profile?.institution ?? "",
    bio: profile?.bio ?? "",
    avatarUrl: profile?.avatar_url ?? null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const mounted = useRef(true);

  const hydrate = useCallback(async (next: Session | null) => {
    if (!next) {
      setUser(null);
      setSession(null);
      setStatus("unauthenticated");
      return;
    }
    setSession(next);
    try {
      const profile = await loadUser(next);
      if (!mounted.current) return;
      setUser(profile);
      setStatus("authenticated");
    } catch {
      if (!mounted.current) return;
      setStatus("authenticated");
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "TOKEN_REFRESHED") {
        setSession(next);
        return;
      }
      void hydrate(next);
    });

    void supabase.auth.getSession().then(({ data }) => hydrate(data.session));

    return () => {
      mounted.current = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrate]);

  const signIn = useCallback<AuthState["signIn"]>(async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(friendlyError(error.message));
    await hydrate(data.session);
  }, [hydrate]);

  const signUp = useCallback<AuthState["signUp"]>(
    async ({ name, email, password, role, institution }) => {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            full_name: name.trim(),
            role,
            institution: institution?.trim() ?? "",
          },
        },
      });
      if (error) throw new Error(friendlyError(error.message));
      if (!data.session) return { needsEmailConfirmation: true };
      await hydrate(data.session);
      return { needsEmailConfirmation: false };
    },
    [hydrate],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setStatus("unauthenticated");
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const next = await loadUser(data.session);
      setUser(next);
    }
  }, []);

  const value = useMemo(
    () => ({ user, session, status, signIn, signUp, signOut, refreshProfile }),
    [user, session, status, signIn, signUp, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
