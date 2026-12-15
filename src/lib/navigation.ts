import {
  LayoutDashboard,
  BookOpen,
  FileText,
  ClipboardCheck,
  Users,
  Settings,
  ShieldCheck,
  CalendarClock,
  MessagesSquare,
  History,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { LinkProps } from "@tanstack/react-router";
import type { Role } from "./auth";

export type NavItem = {
  label: string;
  to: NonNullable<LinkProps["to"]>;
  icon: LucideIcon;
  roles: Role[];
};

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/app", icon: LayoutDashboard, roles: ["student", "teacher", "admin"] },
  { label: "Courses", to: "/app/courses", icon: BookOpen, roles: ["student", "teacher", "admin"] },
  {
    label: "Assignments",
    to: "/app/assignments",
    icon: FileText,
    roles: ["student", "teacher"],
  },
  {
    label: "Submissions",
    to: "/app/submissions",
    icon: ClipboardCheck,
    roles: ["student", "teacher"],
  },
  { label: "Schedule", to: "/app/schedule", icon: CalendarClock, roles: ["student", "teacher"] },
  {
    label: "Doubts",
    to: "/app/doubts",
    icon: MessagesSquare,
    roles: ["student", "teacher", "admin"],
  },
  { label: "Activity", to: "/app/activity", icon: History, roles: ["student", "teacher", "admin"] },
  { label: "People", to: "/app/people", icon: Users, roles: ["teacher", "admin"] },
  { label: "Institution", to: "/app/institution", icon: ShieldCheck, roles: ["admin"] },
  { label: "Settings", to: "/app/settings", icon: Settings, roles: ["student", "teacher", "admin"] },
];

export function navForRole(role: Role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
