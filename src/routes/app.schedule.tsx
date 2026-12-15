import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { UpcomingList } from "@/components/modules/UpcomingList";

export const Route = createFileRoute("/app/schedule")({
  head: () => ({
    meta: [
      { title: "Schedule | Submi-Track" },
      { name: "description", content: "Upcoming deadlines and academic sessions in Submi-Track." },
      { property: "og:title", content: "Schedule | Submi-Track" },
      { property: "og:description", content: "Upcoming deadlines and academic sessions in Submi-Track." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Schedule" description="Deadlines and sessions for the coming week." />
      <UpcomingList />
    </>
  );
}
