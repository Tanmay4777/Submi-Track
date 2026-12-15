export type Submission = {
  id: string;
  title: string;
  course: string;
  student: string;
  due: string;
  status: "submitted" | "pending" | "late" | "graded";
};

export const submissions: Submission[] = [
  { id: "s1", title: "Thermodynamics Lab Report", course: "PHY 204", student: "Amelia Grant", due: "Sep 02", status: "submitted" },
  { id: "s2", title: "Essay: Modernist Poetry", course: "ENG 118", student: "Noah Bennett", due: "Sep 03", status: "pending" },
  { id: "s3", title: "Data Structures — Assignment 4", course: "CSE 231", student: "Priya Raman", due: "Aug 29", status: "late" },
  { id: "s4", title: "Case Study: Market Failure", course: "ECO 150", student: "Lucas Meyer", due: "Aug 27", status: "graded" },
  { id: "s5", title: "Organic Chemistry Problem Set", course: "CHM 210", student: "Sofia Alvarez", due: "Sep 05", status: "pending" },
];

export const courses = [
  { id: "c1", code: "CSE 231", name: "Data Structures", teacher: "Dr. Elena Ross", students: 82, progress: 64 },
  { id: "c2", code: "PHY 204", name: "Thermodynamics", teacher: "Prof. Adam Weiss", students: 55, progress: 41 },
  { id: "c3", code: "ENG 118", name: "Modernist Literature", teacher: "Dr. Maya Cole", students: 38, progress: 77 },
  { id: "c4", code: "ECO 150", name: "Microeconomics", teacher: "Prof. Ian Clarke", students: 120, progress: 28 },
];

export const people = [
  { id: "p1", name: "Amelia Grant", email: "amelia.grant@northgate.edu", role: "Student", status: "Active" },
  { id: "p2", name: "Dr. Elena Ross", email: "elena.ross@northgate.edu", role: "Teacher", status: "Active" },
  { id: "p3", name: "Noah Bennett", email: "noah.bennett@northgate.edu", role: "Student", status: "Invited" },
  { id: "p4", name: "Ops Team", email: "ops@northgate.edu", role: "Administrator", status: "Active" },
];

export const schedule = [
  { id: "e1", title: "CSE 231 — Assignment 5 due", when: "Today, 11:59 PM" },
  { id: "e2", title: "PHY 204 — Lab session", when: "Tomorrow, 9:00 AM" },
  { id: "e3", title: "ENG 118 — Peer review window", when: "Fri, 4:00 PM" },
];
