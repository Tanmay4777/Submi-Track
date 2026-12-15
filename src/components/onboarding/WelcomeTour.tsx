import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STEPS: Record<Role, { title: string; body: string }[]> = {
  student: [
    { title: "Welcome to Submi-Track", body: "Your dashboard shows pending work, deadlines and grades at a glance." },
    { title: "Assignments & submissions", body: "Open Assignments to read briefs and upload PDF or Word files before the deadline." },
    { title: "Ask doubts", body: "Stuck? Post in Doubts — classmates and teachers can reply and upvote answers." },
    { title: "Stay in the loop", body: "The bell shows new assignments, grades and deadline reminders. Tune them in Settings." },
  ],
  teacher: [
    { title: "Welcome to Submi-Track", body: "Your dashboard tracks submission rates, late work and class averages." },
    { title: "Create assignments", body: "Go to Assignments to draft and publish work — students are notified automatically." },
    { title: "Grade submissions", body: "Submissions lists every hand-in; download files, grade and leave feedback." },
    { title: "Support students", body: "Answer and pin discussions in Doubts, and track activity from the sidebar." },
  ],
  admin: [
    { title: "Welcome, administrator", body: "The dashboard shows platform-wide users, content and activity." },
    { title: "Institution control center", body: "Manage users and roles, moderate content and review reports." },
    { title: "Audit log", body: "Every important admin action is recorded with actor, target and time." },
  ],
};

export function WelcomeTour() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const key = user ? `submitrack:onboarded:${user.id}` : "";

  useEffect(() => {
    if (key && !localStorage.getItem(key)) setOpen(true);
  }, [key]);

  if (!user) return null;
  const steps = STEPS[user.role];
  const finish = () => {
    localStorage.setItem(key, "1");
    setOpen(false);
  };
  const last = step === steps.length - 1;
  const s = steps[step]!;

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : finish())}>
      <DialogContent>
        <DialogHeader>
          <p className="text-xs font-medium text-muted-foreground">
            Step {step + 1} of {steps.length}
          </p>
          <DialogTitle>{s.title}</DialogTitle>
          <DialogDescription>{s.body}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`} />
          ))}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={finish}>
            Skip
          </Button>
          {step > 0 ? (
            <Button variant="outline" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : null}
          {last ? (
            <Button asChild onClick={finish}>
              <Link to="/app/settings">Finish & set up profile</Link>
            </Button>
          ) : (
            <Button onClick={() => setStep(step + 1)}>Next</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
