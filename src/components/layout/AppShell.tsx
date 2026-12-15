import { useState } from "react";
import type { ReactNode } from "react";
import { Menu } from "lucide-react";
import { SidebarContent } from "./AppSidebar";
import { GlobalSearch } from "./GlobalSearch";
import { ROLE_LABELS, useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { WelcomeTour } from "@/components/onboarding/WelcomeTour";

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 w-64">
          <SidebarContent />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 bg-background/75 px-4 backdrop-blur-xl md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 border-0 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="flex flex-col leading-none lg:hidden">
            <span className="font-display text-sm font-semibold tracking-tight">Submi-Track</span>
            <span className="mt-1 text-[9px] font-medium tracking-wide text-muted-foreground">by Tanmay Sah</span>
          </div>

          <GlobalSearch />

          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />

            <div className="hidden items-center gap-2 sm:flex">
              <span className="grid size-9 place-items-center rounded-full bg-gradient-accent p-[2px] shadow-soft">
                <span className="grid size-full place-items-center rounded-full bg-background text-sm font-semibold text-foreground">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">{user.name}</p>
                <Badge variant="secondary" className="mt-0.5 h-4 px-1.5 text-[10px]">
                  {ROLE_LABELS[user.role]}
                </Badge>
              </div>
            </div>
          </div>
        </header>


        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
        <WelcomeTour />
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-2 h-1 w-10 rounded-full bg-gradient-accent" />
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}
