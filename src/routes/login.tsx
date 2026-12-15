import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth/AuthForm";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in | Submi-Track" },
      {
        name: "description",
        content: "Sign in to Submi-Track to manage academic assignments, submissions and grading.",
      },
      { property: "og:title", content: "Sign in | Submi-Track" },
      { property: "og:description", content: "Access your academic workflow workspace." },
    ],
  }),
  component: () => <AuthForm mode="signin" />,
});
