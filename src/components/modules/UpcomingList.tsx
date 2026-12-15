import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock } from "lucide-react";
import { getSchedule } from "@/lib/workspace.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";

export function UpcomingList() {
  const fetchSchedule = useServerFn(getSchedule);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["schedule"],
    queryFn: () => fetchSchedule(),
  });

  if (isLoading) return <LoadingState label="Loading schedule…" />;
  if (isError || !data)
    return <ErrorState description="Could not load the schedule." onRetry={() => void refetch()} />;
  if (data.length === 0)
    return (
      <EmptyState title="Nothing due" description="No upcoming deadlines." />
    );

  return (
    <Card className="shadow-soft">
      <CardContent className="divide-y divide-border p-0">
        {data.map((e) => (
          <div key={e.id} className="flex items-center gap-3 px-5 py-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-foreground">
              <CalendarClock className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{e.title}</p>
              <p className="text-xs text-muted-foreground">
                {e.subject} · {new Date(e.deadline).toLocaleString()}
              </p>
            </div>
            {e.submitted ? <Badge variant="secondary">Submitted</Badge> : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
