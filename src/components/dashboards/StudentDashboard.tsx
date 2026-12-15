import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Clock, FileText, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/common/StatCard";
import { ErrorState, LoadingState } from "@/components/common/states";
import { AnalyticsFilters, BarSingle, ChartCard, TrendChart } from "@/components/dashboards/charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getAnalytics } from "@/lib/analytics.functions";
import type { StudentAnalytics } from "@/lib/analytics.functions";
import { useAuth } from "@/lib/auth";

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function StudentDashboard() {
  const { user } = useAuth();
  const [days, setDays] = useState(90);
  const [subject, setSubject] = useState("all");
  const fetchAnalytics = useServerFn(getAnalytics);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["analytics", "student", days, subject],
    queryFn: () => fetchAnalytics({ data: { days, subject } }),
  });

  const analytics = data as StudentAnalytics | undefined;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.name.split(" ")[0] ?? "there"}`}
        description="Here's where your coursework stands this week."
      />
      <div className="mb-6">
        <AnalyticsFilters
          days={days}
          onDays={setDays}
          subject={subject}
          onSubject={setSubject}
          subjects={analytics?.subjects ?? []}
        />
      </div>

      {isLoading ? (
        <LoadingState label="Crunching your numbers…" />
      ) : isError || !analytics ? (
        <ErrorState
          description={error instanceof Error ? error.message : "Could not load your analytics."}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Available assignments"
              value={String(analytics.kpis.published)}
              hint={`${analytics.kpis.pending} still pending`}
              icon={BookOpen}
            />
            <StatCard
              label="Submitted"
              value={String(analytics.kpis.submitted)}
              hint={`${analytics.kpis.late} late`}
              icon={FileText}
            />
            <StatCard
              label="On-time rate"
              value={analytics.kpis.onTimeRate === null ? "—" : `${analytics.kpis.onTimeRate}%`}
              hint={`${analytics.kpis.graded} graded`}
              icon={Clock}
            />
            <StatCard
              label="Average grade"
              value={analytics.kpis.averagePercent === null ? "—" : `${analytics.kpis.averagePercent}%`}
              hint="Across graded work"
              icon={TrendingUp}
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <ChartCard title="Grade trend" description="Your score on each graded submission">
              <TrendChart data={analytics.gradeTrend} />
            </ChartCard>
            <ChartCard title="Performance by subject" description="Average score per subject">
              <BarSingle data={analytics.subjectPerformance} name="Average %" />
            </ChartCard>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card className="shadow-soft">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Upcoming deadlines</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {analytics.upcoming.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Nothing due right now.</p>
                ) : (
                  analytics.upcoming.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{u.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {u.subject} · due {fmtDate(u.deadline)}
                        </p>
                      </div>
                      <Badge variant={u.submitted ? "secondary" : "outline"}>
                        {u.submitted ? "Submitted" : "Pending"}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="shadow-soft">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Submission history</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {analytics.history.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No submissions yet.</p>
                ) : (
                  analytics.history.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{h.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {h.subject} · {fmtDate(h.submitted_at)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-medium">
                        {h.grade === null ? (
                          <Badge variant="outline">{h.status}</Badge>
                        ) : (
                          `${h.grade}/${h.total_marks}`
                        )}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
