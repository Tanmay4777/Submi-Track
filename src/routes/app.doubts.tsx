import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { DoubtsBoard } from "@/components/modules/DoubtsBoard";

export const Route = createFileRoute("/app/doubts")({
  head: () => ({
    meta: [
      { title: "Doubts Community | Submi-Track" },
      {
        name: "description",
        content:
          "Ask academic doubts, reply in threaded discussions, upvote helpful answers and mark accepted solutions.",
      },
      { property: "og:title", content: "Doubts Community | Submi-Track" },
      {
        property: "og:description",
        content:
          "Ask academic doubts, reply in threaded discussions, upvote helpful answers and mark accepted solutions.",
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
        title="Doubts"
        description="Ask questions, answer peers and mark the solutions that worked."
      />
      <DoubtsBoard />
    </>
  );
}
