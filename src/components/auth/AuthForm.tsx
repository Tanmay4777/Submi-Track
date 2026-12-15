import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  Loader2,
  MailCheck,
} from "lucide-react";
import { toast } from "sonner";
import { ROLE_LABELS, useAuth, validateEmail, validatePassword } from "@/lib/auth";
import type { Role } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const isSignUp = mode === "signup";
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("student");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (isSignUp) {
      if (!name.trim()) {
        setError("Please enter your full name.");
        return;
      }
      const pwError = validatePassword(password);
      if (pwError) {
        setError(pwError);
        return;
      }
    } else if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const { needsEmailConfirmation } = await signUp({
          name,
          email,
          password,
          role,
          institution,
        });
        if (needsEmailConfirmation) {
          setConfirmSent(true);
          toast.success("Check your email", {
            description: "Confirm your address to activate your account.",
          });
          return;
        }
        toast.success("Account created", { description: `Signed in as ${ROLE_LABELS[role]}.` });
      } else {
        await signIn({ email, password });
        toast.success("Welcome back", { description: "You're signed in." });
      }
      await navigate({ to: "/app" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(message);
      toast.error("Authentication failed", { description: message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.04fr_0.96fr]">
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-gradient-hero px-12 py-10 text-primary-foreground lg:flex xl:px-16">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
        <div className="relative flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl border border-primary-foreground/15 bg-primary-foreground/10 shadow-soft">
            <GraduationCap className="size-5" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-display text-lg font-semibold">Submi-Track</span>
            <span className="mt-1 text-[10px] font-medium tracking-wide text-primary-foreground/65">by Tanmay Sah</span>
          </div>
        </div>

        <div className="relative max-w-lg py-12">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1.5 text-xs font-medium text-primary-foreground/90">
            <span className="size-1.5 rounded-full bg-accent" />
            Your term, in sync
          </p>
          <h2 className="font-display text-4xl font-semibold leading-tight xl:text-5xl">
            Every assignment has a next step.
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-primary-foreground/75">
            Keep the brief, hand-in and feedback together — from first draft to final grade.
          </p>

          <div className="mt-10 grid max-w-md grid-cols-3 border-y border-primary-foreground/15 py-5">
            {[
              { icon: ClipboardCheck, label: "Assignments" },
              { icon: FileCheck2, label: "Submissions" },
              { icon: Check, label: "Feedback" },
            ].map(({ icon: Icon, label }, index) => (
              <div key={label} className={`flex flex-col gap-3 ${index > 0 ? "border-l border-primary-foreground/15 pl-4" : ""}`}>
                <span className="grid size-9 place-items-center rounded-lg bg-primary-foreground/10 text-primary-foreground/90">
                  <Icon className="size-4" />
                </span>
                <span className="text-xs font-medium text-primary-foreground/75">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-4 text-xs text-primary-foreground/65">
          <span>One clear view of your academic workflow.</span>
          <ArrowUpRight className="size-4 shrink-0" />
        </div>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-accent text-accent-foreground shadow-soft">
              <GraduationCap className="size-5" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-lg font-semibold">Submi-Track</span>
              <span className="mt-1 text-[10px] font-medium tracking-wide text-muted-foreground">by Tanmay Sah</span>
            </div>
          </div>

          {confirmSent ? (
            <div className="rounded-lg border border-border bg-card p-6 text-center shadow-soft">
              <span className="mx-auto grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
                <MailCheck className="size-5" />
              </span>
              <h1 className="mt-4 text-xl font-semibold">Confirm your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                We sent a confirmation link to <span className="font-medium">{email}</span>. Open it
                to activate your account, then sign in.
              </p>
              <Button asChild className="mt-5 w-full">
                <Link to="/login">Go to sign in</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <p className="mb-3 text-xs font-semibold uppercase text-primary">
                  {isSignUp ? "Get started" : "Welcome back"}
                </p>
                <h1 className="font-display text-3xl font-semibold leading-tight">
                  {isSignUp ? "Create your account" : "Sign in to your workspace"}
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {isSignUp
                    ? "Choose your role and set up your academic workspace."
                    : "Enter your details to pick up where you left off."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {isSignUp ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="name">Full name</Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Amelia Grant"
                        autoComplete="name"
                        className="h-11 rounded-lg bg-card px-3.5 shadow-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="institution">Institution <span className="font-normal text-muted-foreground">· optional</span></Label>
                      <Input
                        id="institution"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        placeholder="Northgate University"
                        autoComplete="organization"
                        className="h-11 rounded-lg bg-card px-3.5 shadow-none"
                      />
                    </div>
                  </>
                ) : null}

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    autoComplete="email"
                    className="h-11 rounded-lg bg-card px-3.5 shadow-none"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    className="h-11 rounded-lg bg-card px-3.5 shadow-none"
                  />
                  {isSignUp ? (
                    <p className="text-xs text-muted-foreground">
                      At least 8 characters, including a letter and a number.
                    </p>
                  ) : null}
                </div>

                {isSignUp ? (
                  <div className="space-y-2">
                    <Label htmlFor="role">I am joining as a</Label>
                    <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                      <SelectTrigger id="role" className="h-11 rounded-lg bg-card px-3.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs leading-5 text-muted-foreground">
                      Administrator access is granted only to the first account; later requests are
                      created as students.
                    </p>
                  </div>
                ) : null}

                {error ? (
                  <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}

                <Button type="submit" className="h-11 w-full rounded-lg text-sm font-semibold" disabled={loading}>
                  {loading ? <Loader2 className="size-4 animate-spin" /> : null}
                  {isSignUp ? "Create account" : "Sign in"}
                </Button>
              </form>

              <p className="mt-7 text-center text-sm text-muted-foreground">
                {isSignUp ? "Already have an account? " : "New to Submi-Track? "}
                <Link
                  to={isSignUp ? "/login" : "/signup"}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {isSignUp ? "Sign in" : "Create one"}
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
