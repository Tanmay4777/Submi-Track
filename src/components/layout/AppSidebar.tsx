import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { GraduationCap, LogOut } from "lucide-react";
import { navForRole } from "@/lib/navigation";
import { ROLE_LABELS, useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    await navigate({ to: "/login", replace: true });
  }

  if (!user) return null;
  const items = navForRole(user.role);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="relative overflow-hidden border-b border-sidebar-border/60">
        <div className="absolute inset-0 bg-grid opacity-30" />
        <div className="relative flex items-center gap-3 px-5 py-6">
          <span className="grid size-10 place-items-center rounded-2xl bg-gradient-accent text-sidebar-primary-foreground shadow-[0_10px_24px_-10px_var(--color-sidebar-primary)]">
            <GraduationCap className="size-5" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-base font-semibold tracking-tight">Submi-Track</p>
            <p className="mt-0.5 text-[10px] font-medium tracking-wide text-sidebar-foreground/60">by Tanmay Sah</p>
            <p className="mt-1 text-xs text-sidebar-foreground/70">{user.institution}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {items.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            onClick={onNavigate}
            activeOptions={{ exact: item.to === "/app" }}
            activeProps={{
              className: "nav-active bg-sidebar-accent text-sidebar-accent-foreground",
            }}
            inactiveProps={{ className: "text-sidebar-foreground/70" }}
            className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
          >
            <item.icon className="size-4.5 shrink-0 transition-transform group-hover:scale-110" />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3 rounded-xl bg-sidebar-accent/50 px-3 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-accent text-sm font-semibold text-sidebar-primary-foreground">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="text-xs text-sidebar-foreground/70">{ROLE_LABELS[user.role]}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            onClick={() => void handleSignOut()}
            className="ml-auto size-8 shrink-0 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
