import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { ROLE_LABELS, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function RoleGate({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return null;
  if (allow.includes(user.role)) return <>{children}</>;

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 py-16 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-destructive/10 text-destructive">
        <ShieldAlert className="size-5" />
      </span>
      <div>
        <p className="font-medium text-foreground">Access denied</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          This page is limited to {allow.map((r) => ROLE_LABELS[r]).join(" and ")} accounts. You're
          signed in as {ROLE_LABELS[user.role]}.
        </p>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link to="/app">Back to dashboard</Link>
      </Button>
    </div>
  );
}
