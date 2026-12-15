import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, FileText, TrendingUp, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/common/StatCard";
import { ErrorState, LoadingState } from "@/components/common/states";
import {
  AnalyticsFilters,
  BarPair,
  BarSingle,
  ChartCard,
  DonutChart,
} from "@/components/dashboards/charts";
import { getAnalytics } from "@/lib/analytics.functions";
import type { AdminAnalytics } from "@/lib/analytics.functions";

export function AdminDashboard() {
  const [days, setDays] = useState(90);
  const [subject, setSubject] = useState("all");
  const fetchAnalytics = useServerFn(getAnalytics);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["analytics", "admin", days, subject],
    queryFn: () => fetchAnalytics({ data: { days, subject } }),
  });

  const analytics = data as AdminAnalytics | undefined;

  return (
    <>
      <PageHeader
        title="Institution overview"
        description="Platform health, membership and academic coverage."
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
        <LoadingState label="Gathering platform metrics…" />
      ) : isError || !analytics ? (
        <ErrorState
          description={error instanceof Error ? error.message : "Could not load analytics."}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Members"
              value={String(analytics.kpis.users)}
              hint={`${analytics.kpis.students} students · ${analytics.kpis.teachers} teachers`}
              icon={Users}
            />
            <StatCard
              label="Assignments"
              value={String(analytics.kpis.assignments)}
              hint={`${analytics.kpis.published} published`}
              icon={FileText}
            />
            <StatCard
              label="Submissions"
              value={String(analytics.kpis.submissions)}
              hint={`${analytics.kpis.late} late · ${analytics.kpis.graded} graded`}
              icon={Activity}
            />
            <StatCard
              label="Platform average"
              value={analytics.kpis.platformAverage === null ? "—" : `${analytics.kpis.platformAverage}%`}
              hint="Across graded work"
              icon={TrendingUp}
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <ChartCard title="Members by role" description="Distribution of platform accounts">
              <DonutChart data={analytics.usersByRole} />
            </ChartCard>
            <ChartCard title="Assignments by status" description="Draft, published and archived">
              <BarSingle data={analytics.assignmentsByStatus} name="Assignments" />
            </ChartCard>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <ChartCard title="Activity over time" description="Assignments created versus submissions received">
              <BarPair data={analytics.activity} aName="Created" bName="Submitted" />
            </ChartCard>
            <ChartCard title="Top subjects" description="Most active subjects by assignment count">
              <BarSingle data={analytics.topSubjects} name="Assignments" />
            </ChartCard>
          </div>
        </>
      )}
    </>
  );
}
