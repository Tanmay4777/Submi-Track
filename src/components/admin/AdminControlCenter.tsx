import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BookOpen, ChevronLeft, ChevronRight, Flag, MessageSquare, MoreHorizontal, Search, Users } from "lucide-react";
import {
  getAdminOverview,
  listAuditLogs,
  listContent,
  listReports,
  listUsers,
  moderateContent,
  resolveReport,
  setUserActive,
  setUserRole,
} from "@/lib/admin.functions";
import { StatCard } from "@/components/common/StatCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const fmt = (d: string) =>
  new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function useAdminMutation<T>(fn: (v: T) => Promise<unknown>, success: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      void qc.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });
}

function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">{children}</div>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative flex-1">
      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input className="pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

function Filter({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
      <span>{total} total · page {page} of {pages}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="size-4" /></Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight className="size-4" /></Button>
      </div>
    </div>
  );
}

type Paged = { rows: any[]; total: number; pageSize: number };
function QueryShell({ q, empty, children }: { q: { data: Paged | undefined; isLoading: boolean; error: unknown; refetch: () => unknown }; empty: string; children: (d: Paged) => ReactNode }) {
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState description={errMsg(q.error)} onRetry={() => void q.refetch()} />;
  if (!q.data || q.data.rows.length === 0) return <EmptyState title={empty} description="Try changing the search or filters." />;
  return <>{children(q.data)}</>;
}

/* ---------- Users ---------- */
function UsersTab() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const fetch = useServerFn(listUsers);
  const q = useQuery({
    queryKey: ["admin", "users", search, role, status, page],
    queryFn: () => fetch({ data: { search, role: role as any, status: status as any, page } }),
    placeholderData: keepPreviousData,
  });
  const roleFn = useServerFn(setUserRole);
  const activeFn = useServerFn(setUserActive);
  const changeRole = useAdminMutation((v: { userId: string; role: any }) => roleFn({ data: v }), "Role updated");
  const toggle = useAdminMutation((v: { userId: string; active: boolean }) => activeFn({ data: v }), "Account updated");
  const reset = (f: (v: string) => void) => (v: string) => { f(v); setPage(1); };

  return (
    <>
      <Toolbar>
        <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search name or email…" />
        <Filter value={role} onChange={reset(setRole)} options={[["all", "All roles"], ["student", "Students"], ["teacher", "Teachers"], ["admin", "Admins"]]} />
        <Filter value={status} onChange={reset(setStatus)} options={[["all", "Any status"], ["active", "Active"], ["inactive", "Deactivated"]]} />
      </Toolbar>
      <QueryShell q={q} empty="No users found">
        {(d) => (
          <Card className="overflow-hidden p-0 shadow-soft">
            <Table>
              <TableHeader><TableRow>
                <TableHead>User</TableHead><TableHead className="hidden md:table-cell">Joined</TableHead>
                <TableHead>Role</TableHead><TableHead className="text-right">Active</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {d.rows.map((u: any) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.full_name || "—"} {u.isSelf && <Badge variant="outline" className="ml-1">You</Badge>}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">{fmt(u.created_at)}</TableCell>
                    <TableCell>
                      <Select value={u.role} disabled={u.isSelf || changeRole.isPending} onValueChange={(r) => changeRole.mutate({ userId: u.id, role: r })}>
                        <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="student">Student</SelectItem>
                          <SelectItem value="teacher">Teacher</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Switch checked={u.is_active} disabled={u.isSelf || toggle.isPending}
                        onCheckedChange={(v) => toggle.mutate({ userId: u.id, active: v })} aria-label="Account active" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager page={page} total={d.total} pageSize={d.pageSize} onPage={setPage} />
          </Card>
        )}
      </QueryShell>
    </>
  );
}

/* ---------- Content ---------- */
const CONTENT_CFG = {
  assignments: { statuses: [["all", "All"], ["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]], actions: ["publish", "archive", "delete"] },
  submissions: { statuses: [["all", "All"], ["submitted", "Submitted"], ["late", "Late"], ["graded", "Graded"]], actions: ["delete"] },
  doubts: { statuses: [["all", "All"], ["open", "Open"], ["resolved", "Resolved"], ["closed", "Closed"], ["hidden", "Hidden"]], actions: [] },
} as const;

function doubtActions(row: any) {
  return [
    row.flags.includes("hidden") ? "unhide" : "hide",
    row.flags.includes("pinned") ? "unpin" : "pin",
    row.status === "closed" ? "reopen" : "close",
    "delete",
  ];
}

function ContentTab({ kind }: { kind: "assignments" | "submissions" | "doubts" }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const fetch = useServerFn(listContent);
  const q = useQuery({
    queryKey: ["admin", "content", kind, search, status, page],
    queryFn: () => fetch({ data: { kind, search, status, page } }),
    placeholderData: keepPreviousData,
  });
  const modFn = useServerFn(moderateContent);
  const mod = useAdminMutation((v: { id: string; action: string }) => modFn({ data: { kind, ...v } }), "Action applied");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const run = (id: string, action: string) => {
    if (action === "delete") return setPendingDelete(id);
    mod.mutate({ id, action });
  };
  const cfg = CONTENT_CFG[kind];

  return (
    <>
      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete permanently?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone. The item and its related data will be removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (pendingDelete) mod.mutate({ id: pendingDelete, action: "delete" }); setPendingDelete(null); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Toolbar>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={kind === "submissions" ? "Search by assignment title…" : "Search title or subject…"} />
        <Filter value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={cfg.statuses as unknown as [string, string][]} />
      </Toolbar>
      <QueryShell q={q} empty={`No ${kind} found`}>
        {(d) => (
          <Card className="overflow-hidden p-0 shadow-soft">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Title</TableHead><TableHead className="hidden md:table-cell">{kind === "submissions" ? "Student" : "Author"}</TableHead>
                <TableHead>Status</TableHead><TableHead className="hidden lg:table-cell">Date</TableHead><TableHead className="w-12" />
              </TableRow></TableHeader>
              <TableBody>
                {d.rows.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell><div className="font-medium">{r.title}</div><div className="text-xs text-muted-foreground">{r.subtitle}</div></TableCell>
                    <TableCell className="hidden md:table-cell">{r.author}</TableCell>
                    <TableCell className="space-x-1">
                      <Badge variant="secondary" className="capitalize">{r.status}</Badge>
                      {r.flags.map((f: string) => <Badge key={f} variant="outline" className="capitalize">{f}</Badge>)}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground">{fmt(r.created_at)}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label="Actions"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {(kind === "doubts" ? doubtActions(r) : (cfg.actions as readonly string[]))
                            .filter((a) => !(a === "publish" && r.status === "published") && !(a === "archive" && r.status === "archived"))
                            .map((a) => (
                              <DropdownMenuItem key={a} className={a === "delete" ? "text-destructive capitalize" : "capitalize"} onClick={() => run(r.id, a)}>{a}</DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager page={page} total={d.total} pageSize={d.pageSize} onPage={setPage} />
          </Card>
        )}
      </QueryShell>
    </>
  );
}

/* ---------- Reports ---------- */
function ReportsTab() {
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const fetch = useServerFn(listReports);
  const q = useQuery({
    queryKey: ["admin", "reports", status, page],
    queryFn: () => fetch({ data: { status: status as any, page } }),
    placeholderData: keepPreviousData,
  });
  const resFn = useServerFn(resolveReport);
  const resolve = useAdminMutation((v: { id: string; status: "resolved" | "dismissed"; hideContent: boolean }) => resFn({ data: v }), "Report updated");

  return (
    <>
      <Toolbar>
        <Filter value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[["open", "Open"], ["resolved", "Resolved"], ["dismissed", "Dismissed"], ["all", "All"]]} />
      </Toolbar>
      <QueryShell q={q} empty="No reports">
        {(d) => (
          <Card className="overflow-hidden p-0 shadow-soft">
            <div className="divide-y divide-border">
              {d.rows.map((r: any) => (
                <div key={r.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="capitalize">{r.target_type}</Badge>
                      <Badge variant="secondary" className="capitalize">{r.status}</Badge>
                      {r.contentHidden && <Badge variant="outline">Hidden</Badge>}
                    </div>
                    <p className="truncate font-medium">{r.excerpt}</p>
                    <p className="text-sm text-muted-foreground">“{r.reason}”</p>
                    <p className="text-xs text-muted-foreground">Reported by {r.reporter} · content by {r.contentAuthor} · {fmt(r.created_at)}</p>
                  </div>
                  {r.status === "open" && (
                    <div className="flex shrink-0 gap-2">
                      {r.contentExists && !r.contentHidden && (
                        <Button size="sm" variant="destructive" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, status: "resolved", hideContent: true })}>Hide & resolve</Button>
                      )}
                      <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, status: "resolved", hideContent: false })}>Resolve</Button>
                      <Button size="sm" variant="ghost" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, status: "dismissed", hideContent: false })}>Dismiss</Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <Pager page={page} total={d.total} pageSize={d.pageSize} onPage={setPage} />
          </Card>
        )}
      </QueryShell>
    </>
  );
}

/* ---------- Audit ---------- */
function AuditTab() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [page, setPage] = useState(1);
  const fetch = useServerFn(listAuditLogs);
  const q = useQuery({
    queryKey: ["admin", "audit", search, type, page],
    queryFn: () => fetch({ data: { search, targetType: type, page } }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <Toolbar>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search actions (e.g. deactivated)…" />
        <Filter value={type} onChange={(v) => { setType(v); setPage(1); }} options={[["all", "All targets"], ["user", "Users"], ["assignment", "Assignments"], ["submission", "Submissions"], ["doubt", "Doubts"], ["report", "Reports"]]} />
      </Toolbar>
      <QueryShell q={q} empty="No activity recorded yet">
        {(d) => (
          <Card className="overflow-hidden p-0 shadow-soft">
            <Table>
              <TableHeader><TableRow>
                <TableHead>When</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead className="hidden md:table-cell">Target</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {d.rows.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{fmt(r.created_at)}</TableCell>
                    <TableCell className="font-medium">{r.actor}</TableCell>
                    <TableCell><code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.action}</code></TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      <span className="capitalize">{r.target_type}</span> · <span className="font-mono text-xs">{String(r.targetLabel ?? "").slice(0, 36)}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager page={page} total={d.total} pageSize={d.pageSize} onPage={setPage} />
          </Card>
        )}
      </QueryShell>
    </>
  );
}

/* ---------- Main ---------- */
export function AdminControlCenter() {
  const fetch = useServerFn(getAdminOverview);
  const o = useQuery({ queryKey: ["admin", "overview"], queryFn: () => fetch() });
  const v = o.data;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Users" value={v ? String(v.users) : "—"} hint={v ? `${v.newUsers7d} new this week · ${v.inactive} deactivated` : ""} />
        <StatCard icon={BookOpen} label="Assignments" value={v ? String(v.assignments) : "—"} hint={v ? `${v.submissions} submissions` : ""} />
        <StatCard icon={MessageSquare} label="Doubts" value={v ? String(v.doubts) : "—"} hint="Community posts" />
        <StatCard icon={Flag} label="Open reports" value={v ? String(v.openReports) : "—"} hint={v ? `${v.actions7d} admin actions this week` : ""} />
      </div>
      <Tabs defaultValue="users">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="users">Users & roles</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="submissions">Submissions</TabsTrigger>
          <TabsTrigger value="doubts">Doubts</TabsTrigger>
          <TabsTrigger value="reports">Reports{v?.openReports ? ` (${v.openReports})` : ""}</TabsTrigger>
          <TabsTrigger value="audit">Audit log</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-4"><UsersTab /></TabsContent>
        <TabsContent value="assignments" className="mt-4"><ContentTab kind="assignments" /></TabsContent>
        <TabsContent value="submissions" className="mt-4"><ContentTab kind="submissions" /></TabsContent>
        <TabsContent value="doubts" className="mt-4"><ContentTab kind="doubts" /></TabsContent>
        <TabsContent value="reports" className="mt-4"><ReportsTab /></TabsContent>
        <TabsContent value="audit" className="mt-4"><AuditTab /></TabsContent>
      </Tabs>
    </div>
  );
}
