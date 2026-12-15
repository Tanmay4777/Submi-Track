import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  ChartLine,
  ClipboardCheck,
  FileUp,
  GraduationCap,
  LayoutDashboard,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const DESC =
  "Submi-Track brings assignments, submissions, grading, doubts and analytics into one role-aware workspace for students, teachers and administrators.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Submi-Track — Academic Workflow Platform" },
      { name: "description", content: DESC },
      { property: "og:title", content: "Submi-Track — Academic Workflow Platform" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: ClipboardCheck,
    tone: "bg-primary-soft text-primary",
    title: "Assignment workflow",
    body: "Draft, publish and archive assignments with deadlines, marks and attachments.",
  },
  {
    icon: FileUp,
    tone: "bg-accent-soft text-accent-foreground",
    title: "Secure submissions",
    body: "Verified PDF and Word uploads, resubmission history and late tracking.",
  },
  {
    icon: ChartLine,
    tone: "bg-success/15 text-success",
    title: "Live analytics",
    body: "Role-specific dashboards with grade trends, submission rates and activity.",
  },
  {
    icon: MessagesSquare,
    tone: "bg-warning/15 text-warning-foreground",
    title: "Doubt community",
    body: "Threaded Q&A with upvotes, accepted answers and moderation.",
  },
  {
    icon: Bell,
    tone: "bg-destructive/10 text-destructive",
    title: "Smart notifications",
    body: "Publishing, grading and deadline reminders — no duplicates, your preferences.",
  },
  {
    icon: ShieldCheck,
    tone: "bg-primary-soft text-primary",
    title: "Admin control center",
    body: "Users, roles, content moderation, reports and a full audit log.",
  },
];

const ROLES = [
  { icon: LayoutDashboard, title: "Students", body: "Every deadline, submission and grade in one focused view." },
  { icon: ClipboardCheck, title: "Teachers", body: "Run the grading queue and monitor class performance." },
  { icon: ShieldCheck, title: "Administrators", body: "Oversee people, content and platform health." },
];

const STEPS = [
  "Create your account and choose Student or Teacher.",
  "Teachers publish assignments; students get notified instantly.",
  "Students submit work; teachers grade with feedback.",
  "Everyone tracks progress on real-time dashboards.",
];

const STATS = [
  { value: "3", label: "Role-aware workspaces" },
  { value: "6", label: "Connected modules" },
  { value: "24/7", label: "Deadline tracking" },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-accent text-accent-foreground shadow-soft">
              <GraduationCap className="size-5" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-display text-lg font-semibold tracking-tight">Submi-Track</span>
              <span className="mt-1 text-[10px] font-medium tracking-wide text-muted-foreground">by Tanmay Sah</span>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-hero">
          <div className="absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
          <div className="absolute -top-40 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-accent/25 blur-3xl" />
          <div className="absolute -bottom-24 right-0 size-80 rounded-full bg-success/20 blur-3xl" />
          <div className="absolute -left-24 bottom-0 size-72 rounded-full bg-primary/40 blur-3xl" />

          <div className="relative mx-auto max-w-6xl px-5 py-20 text-primary-foreground md:py-28">
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium backdrop-blur">
              <Sparkles className="size-3.5" />
              One workspace for your whole term
            </div>
            <h1 className="animate-fade-up mt-6 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight [animation-delay:80ms] md:text-6xl">
              Assignments, submissions and grading —{" "}
              <span className="text-gradient">finally in one place.</span>
            </h1>
            <p className="animate-fade-up mt-5 max-w-xl text-base text-primary-foreground/85 [animation-delay:160ms]">
              From the first published brief to the final grade, Submi-Track keeps students,
              teachers and administrators on the same page.
            </p>
            <div className="animate-fade-up mt-8 flex flex-wrap gap-3 [animation-delay:240ms]">
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="shadow-panel transition-transform hover:-translate-y-0.5"
              >
                <Link to="/signup">
                  Create your account <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
              >
                <Link to="/login">Sign in</Link>
              </Button>
            </div>

            <dl className="animate-fade-up mt-14 grid max-w-xl grid-cols-3 gap-6 [animation-delay:320ms]">
              {STATS.map((s) => (
                <div key={s.label} className="border-l border-white/15 pl-4">
                  <dt className="font-display text-2xl font-semibold md:text-3xl">{s.value}</dt>
                  <dd className="mt-1 text-xs text-primary-foreground/70">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Features */}
        <section className="relative mx-auto max-w-6xl px-5 py-16 md:py-24">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-dots opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
          <div className="relative text-center">
            <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
              Everything a term needs
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              Six connected modules, all powered by live data — nothing to stitch together.
            </p>
          </div>
          <div className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Card key={f.title} className="hover-lift shadow-soft">
                <CardContent className="p-6">
                  <span className={`grid size-10 place-items-center rounded-xl ${f.tone}`}>
                    <f.icon className="size-5" />
                  </span>
                  <h3 className="mt-4 font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Roles + steps */}
        <section className="border-y border-border bg-muted/40">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2 md:py-20">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
                Built role-first
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Navigation, permissions and dashboards adapt to who is signed in.
              </p>
              <ul className="mt-8 space-y-5">
                {ROLES.map((r) => (
                  <li
                    key={r.title}
                    className="flex gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-foreground">
                      <r.icon className="size-5" />
                    </span>
                    <div>
                      <p className="font-semibold">{r.title}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{r.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
                How it works
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Four steps from sign-up to a graded submission.
              </p>
              <ol className="mt-8 space-y-5">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex items-start gap-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-accent text-sm font-semibold text-accent-foreground shadow-soft">
                      {i + 1}
                    </span>
                    <p className="pt-2 text-sm">{s}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-hero px-8 py-14 text-center text-primary-foreground shadow-panel md:py-16">
            <div className="absolute inset-0 bg-grid opacity-40" />
            <div className="absolute -right-20 -top-20 size-64 rounded-full bg-accent/25 blur-3xl" />
            <div className="relative">
              <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
                Ready for your next term?
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-primary-foreground/80">
                Set up your account in under a minute — no confirmation email, no waiting.
              </p>
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="mt-7 shadow-panel transition-transform hover:-translate-y-0.5"
              >
                <Link to="/signup">
                  Get started <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-muted/30">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-lg bg-gradient-accent text-accent-foreground">
              <GraduationCap className="size-4" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-medium text-foreground">Submi-Track</span>
              <span className="mt-1 text-[9px] font-medium tracking-wide text-muted-foreground">by Tanmay Sah</span>
            </div>
          </div>
          <span>© {new Date().getFullYear()} Submi-Track · Academic workflow, simplified.</span>
        </div>
      </footer>
    </div>
  );
}
