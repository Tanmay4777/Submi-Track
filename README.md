# 🎓 Submi-Track by Tanmay Sah

**An All-in-One Academic Workflow Management Platform**

Submi-Track is a centralized academic management platform designed to simplify assignment distribution, student submissions, grading, and doubt resolution. It connects Students, Teachers, and Administrators through role-based workspaces.
 
## 🚀 Key Features

- **Assignment Management:** Create, publish, archive, and manage assignments with deadlines, marks, and attachments.
- **Submission Tracking:** Secure PDF/DOC/DOCX uploads, resubmission history, late submission tracking, and grading.
- **Role-Based Dashboards:** Dedicated dashboards for Students, Teachers, and Administrators.
- **Doubt Resolution Community:** Threaded discussions, replies, upvotes, and accepted answers.
- **Analytics & Reports:** Interactive dashboards, performance charts, and academic progress tracking.
- **Notification System:** Automated notifications, deadline reminders, and customizable preferences.
- **Admin Control Center:** User management, role assignment, content moderation, and audit logs.
- **Global Search:** Search across academic resources and platform activities.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Framework | TanStack Start |
| Styling | Tailwind CSS v4, shadcn/ui |
| Backend | TanStack Server Functions |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| State Management | TanStack Query |
| Charts | Recharts |
| Validation | Zod |
| Build Tool | Vite |
| Deployment | Cloudflare Workers |

## 👥 User Roles

**Student**
- View and submit assignments.
- Track submission status and grades.
- Participate in doubt discussions.
- Monitor academic progress.

**Teacher**
- Create and publish assignments.
- Review student submissions.
- Provide grades and feedback.
- Manage courses and resolve doubts.

**Administrator**
- Manage users and roles.
- Monitor platform activity.
- Moderate discussions and reports.
- Access administrative analytics.

## 🔐 Security Features

- Role-Based Access Control (RBAC).
- Row-Level Security (RLS).
- Protected server-side functions.
- Input validation and sanitization.
- File type and magic-byte validation.
- Rate limiting and secure file downloads.
- Session-based authentication.

## 📁 Project Structure

```text
src/
├── components/
│   ├── admin/
│   ├── auth/
│   ├── dashboards/
│   ├── layout/
│   ├── modules/
│   ├── notifications/
│   └── onboarding/
├── lib/
├── routes/
└── server.ts

drizzle/
├── migrations/
└── schema.ts

public/
```

## ⚙️ Installation & Setup

**1. Clone the repository**

```bash
git clone <your-repository-url>
cd scholastic-submission-hub-main
```

**2. Install dependencies**

```bash
bun install
```

**3. Configure environment variables**

Create a `.env` file using `.env.example` and configure the required Supabase credentials.

**4. Start the development server**

```bash
bun run dev
```

**5. Build the project**

```bash
bun run build
```

## 🚀 Deploy to Cloudflare Workers

The `main` branch deploys automatically through GitHub Actions. In the repository settings, add these under **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with permission to deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID.
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — keep this secret; never commit it to the repository.

The deployment uses the Supabase credentials both when building the client and as Worker runtime secrets. After the first successful workflow run, the site is available at `https://submi-track.<your-workers.dev-subdomain>.workers.dev`.

## 🎯 Project Objective

The main objective of Submi-Track is to eliminate fragmented academic workflows by bringing assignment management, submissions, grading, communication, and performance monitoring into one secure and organized platform.

---

## 👨‍💻 Developed By

**Tanmay Sah**

Project: Submi-Track  
Category: Full-Stack Web Development  
Focus: Academic Workflow Automation

---
**Submi-Track — One Workspace. Every Academic Workflow.**
