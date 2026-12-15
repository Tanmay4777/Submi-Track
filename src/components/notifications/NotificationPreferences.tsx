import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getNotificationPrefs,
  updateNotificationPrefs,
  type NotificationCategory,
  type NotificationPrefs,
} from "@/lib/notifications.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const ITEMS: { id: NotificationCategory; label: string; hint: string }[] = [
  { id: "assignments", label: "New assignments", hint: "When a teacher publishes work" },
  { id: "deadlines", label: "Deadline reminders", hint: "48 and 24 hours before a due date" },
  { id: "submissions", label: "Submissions", hint: "When students hand in work (teachers)" },
  { id: "grading", label: "Grades & feedback", hint: "When your work is graded" },
  { id: "community", label: "Doubts activity", hint: "Replies and accepted answers" },
  { id: "announcements", label: "Important updates", hint: "Platform announcements" },
];

export function NotificationPreferences() {
  const qc = useQueryClient();
  const fetchPrefs = useServerFn(getNotificationPrefs);
  const save = useServerFn(updateNotificationPrefs);
  const query = useQuery({ queryKey: ["notification-prefs"], queryFn: () => fetchPrefs() });

  const mut = useMutation({
    mutationFn: (next: NotificationPrefs) => save({ data: next }),
    onMutate: async (next) => {
      const prev = qc.getQueryData<NotificationPrefs>(["notification-prefs"]);
      qc.setQueryData(["notification-prefs"], next);
      return { prev };
    },
    onError: (err, _n, ctx) => {
      if (ctx?.prev) qc.setQueryData(["notification-prefs"], ctx.prev);
      toast.error("Couldn't save preference", { description: err instanceof Error ? err.message : undefined });
    },
    onSuccess: () => toast.success("Preferences saved"),
  });

  return (
    <Card className="shadow-soft">
      <CardHeader>
        <CardTitle className="text-base">Notifications</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {query.isError ? (
          <p className="text-sm text-muted-foreground">Couldn't load preferences.</p>
        ) : (
          ITEMS.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-4">
              <div>
                <Label htmlFor={`pref-${item.id}`}>{item.label}</Label>
                <p className="text-xs text-muted-foreground">{item.hint}</p>
              </div>
              <Switch
                id={`pref-${item.id}`}
                disabled={!query.data}
                checked={query.data?.[item.id] ?? true}
                onCheckedChange={(v) => query.data && mut.mutate({ ...query.data, [item.id]: v })}
              />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
