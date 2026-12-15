import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCheck, X } from "lucide-react";
import {
  deleteNotification,
  listNotifications,
  markNotificationsRead,
  type AppNotification,
} from "@/lib/notifications.functions";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const CATEGORY_LABEL: Record<AppNotification["category"], string> = {
  assignments: "Assignment",
  deadlines: "Deadline",
  submissions: "Submission",
  grading: "Grading",
  community: "Doubts",
  announcements: "Update",
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const fetchList = useServerFn(listNotifications);
  const markRead = useServerFn(markNotificationsRead);
  const remove = useServerFn(deleteNotification);

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchList({ data: { limit: 30, unreadOnly: false } }),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["notifications"] });
  const markMut = useMutation({ mutationFn: (ids?: string[]) => markRead({ data: { ids } }), onSuccess: invalidate });
  const delMut = useMutation({ mutationFn: (id: string) => remove({ data: { id } }), onSuccess: invalidate });

  const unread = query.data?.unread ?? 0;
  const items = query.data?.items ?? [];

  function openItem(n: AppNotification) {
    if (!n.read_at) markMut.mutate([n.id]);
    setOpen(false);
    if (n.link.startsWith("/app")) void navigate({ to: n.link });
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className="relative">
          <Bell className="size-5" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-5 text-destructive-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" disabled={!unread || markMut.isPending} onClick={() => markMut.mutate(undefined)} className="h-7 gap-1 text-xs">
            <CheckCheck className="size-3.5" /> Mark all read
          </Button>
        </div>
        <div className="max-h-[26rem] overflow-y-auto">
          {query.isLoading ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : query.isError ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Couldn't load notifications.{" "}
              <button className="font-medium text-primary underline" onClick={() => void query.refetch()}>Retry</button>
            </div>
          ) : items.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            items.map((n) => (
              <div key={n.id} className={cn("group flex gap-3 border-b border-border px-4 py-3 last:border-0", !n.read_at && "bg-primary-soft/40")}>
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")} />
                <button className="min-w-0 flex-1 text-left" onClick={() => openItem(n)}>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {CATEGORY_LABEL[n.category]} · {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </p>
                  <p className="mt-0.5 text-sm font-medium leading-snug">{n.title}</p>
                  {n.body ? <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p> : null}
                </button>
                <button aria-label="Dismiss" onClick={() => delMut.mutate(n.id)} className="self-start rounded p-1 text-muted-foreground opacity-0 transition hover:bg-muted group-hover:opacity-100 focus:opacity-100">
                  <X className="size-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
