import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { PageHeader } from "@/components/layout/AppShell";
import { getActivity } from "@/lib/workspace.functions";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";

export const Route = createFileRoute("/app/activity")({
  head: () => ({
    meta: [
      { title: "Activity | Submi-Track" },
      { name: "description", content: "Your recent submissions, doubts, replies and notifications." },
      { property: "og:title", content: "Activity | Submi-Track" },
      { property: "og:description", content: "Your recent submissions, doubts, replies and notifications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const fetchActivity = useServerFn(getActivity);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["activity"],
    queryFn: () => fetchActivity(),
  });
  return (
    <>
      <PageHeader title="Activity" description="Everything you've done recently, newest first." />
      {isLoading ? (
        <LoadingState label="Loading activity…" />
      ) : isError || !data ? (
        <ErrorState description="Could not load activity." onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="No activity yet" description="Your actions will show up here." />
      ) : (
        <Card className="shadow-soft">
          <CardContent className="p-0">
            <ol className="divide-y divide-border">
              {data.map((i) => (
                <li key={i.id} className="flex gap-3 px-5 py-4">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{i.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{i.detail}</p>
                  </div>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={i.at}>
                    {new Date(i.at).toLocaleDateString()}
                  </time>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
    </>
  );
}
