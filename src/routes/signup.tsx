import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/auth/AuthForm";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create account | Submi-Track" },
      { name: "description", content: "Create a Submi-Track account as a student, teacher or administrator." },
      { property: "og:title", content: "Create account | Submi-Track" },
      { property: "og:description", content: "Join the academic workflow platform built for institutions." },
    ],
  }),
  component: () => <AuthForm mode="signup" />,
});
