import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { SubmissionTable } from "@/components/modules/SubmissionTable";

export const Route = createFileRoute("/app/submissions")({
  head: () => ({
    meta: [
      { title: "Submissions | Submi-Track" },
      { name: "description", content: "Track submission status across courses in Submi-Track." },
      { property: "og:title", content: "Submissions | Submi-Track" },
      { property: "og:description", content: "Track submission status across courses in Submi-Track." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Submissions" description="Live status of the latest work handed in." />
      <SubmissionTable />
    </>
  );
}
