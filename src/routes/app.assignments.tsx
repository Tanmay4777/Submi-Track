import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { AssignmentsBoard } from "@/components/modules/AssignmentsBoard";

export const Route = createFileRoute("/app/assignments")({
  head: () => ({
    meta: [
      { title: "Assignments | Submi-Track" },
      {
        name: "description",
        content:
          "Create, publish and track academic assignments, deadlines and student submissions in Submi-Track.",
      },
      { property: "og:title", content: "Assignments | Submi-Track" },
      {
        property: "og:description",
        content:
          "Create, publish and track academic assignments, deadlines and student submissions in Submi-Track.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Author, publish and track coursework across your subjects."
      />
      <AssignmentsBoard />
    </>
  );
}
