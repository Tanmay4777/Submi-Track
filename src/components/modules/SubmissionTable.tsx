import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarClock, Clock, Download, FileText, GraduationCap, History, Search } from "lucide-react";
import {
  getSubmissionFileUrl,
  gradeSubmission,
  listSubmissionHistory,
  listSubmissions,
  setSubmissionStatus,
  type SubmissionRow,
} from "@/lib/submissions.functions";
import type { Attachment } from "@/lib/assignments.functions";
import { formatBytes } from "@/lib/upload";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAGE_SIZE = 10;

const STATUS_STYLES: Record<string, string> = {
  submitted: "bg-primary-soft text-primary",
  late: "bg-destructive/10 text-destructive",
  graded: "bg-success/15 text-success",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function AttachmentLinks({ attachments }: { attachments: Attachment[] }) {
  const signUrl = useServerFn(getSubmissionFileUrl);
  const [busy, setBusy] = useState<string | null>(null);

  const openFile = (path: string, download: boolean) => {
    // Reserve the tab synchronously inside the click so the browser still
    // treats it as user-initiated; pop-ups opened after an await get blocked.
    const tab = window.open("", "_blank");
    if (!tab) {
      toast.error("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
      return;
    }
    tab.opener = null;
    setBusy(path);
    signUrl({ data: { path, download } })
      .then(({ url }) => {
        tab.location.href = url;
      })
      .catch((err: Error) => {
        tab.close();
        toast.error(err.message || "Could not open this file.");
      })
      .finally(() => setBusy(null));
  };

  if (!attachments.length)
    return <p className="text-xs text-muted-foreground">No files attached.</p>;

  return (
    <div className="flex flex-wrap gap-2">
      {attachments.map((a, i) =>
        a.path ? (
          <span key={a.path} className="flex items-stretch overflow-hidden rounded-md border">
            <Button
              size="sm"
              variant="ghost"
              className="rounded-r-none border-0"
              disabled={busy === a.path}
              onClick={() => openFile(a.path as string, false)}
            >
              <FileText className="size-4 text-primary" />
              {a.name}
              {a.size ? <span className="text-muted-foreground">· {formatBytes(a.size)}</span> : null}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="rounded-l-none border-0 border-l"
              aria-label={`Download ${a.name}`}
              disabled={busy === a.path}
              onClick={() => openFile(a.path as string, true)}
            >
              <Download className="size-4" />
            </Button>
          </span>
        ) : (
          <a
            key={`${a.url}-${i}`}
            href={a.url}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-border px-2.5 py-1 text-xs text-primary hover:bg-primary-soft"
          >
            {a.name}
          </a>
        ),
      )}
    </div>
  );
}

function HistoryDialog({ row }: { row: SubmissionRow }) {
  const [open, setOpen] = useState(false);
  const fetchHistory = useServerFn(listSubmissionHistory);
  const query = useQuery({
    queryKey: ["submission-history", row.id],
    queryFn: () => fetchHistory({ data: { submissionId: row.id } }),
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <History className="size-4" /> History ({row.attempts})
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Submission history</DialogTitle>
          <DialogDescription>{row.assignment_title}</DialogDescription>
        </DialogHeader>
        {query.isPending ? (
          <LoadingState label="Loading history…" />
        ) : query.isError ? (
          <ErrorState description={(query.error as Error).message} onRetry={() => void query.refetch()} />
        ) : !query.data?.length ? (
          <EmptyState title="No earlier attempts" description="This is the first hand-in." />
        ) : (
          <div className="grid gap-3">
            {query.data.map((h) => (
              <Card key={h.id} className="grid gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">Attempt {h.attempt}</p>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3.5" />
                    {formatDate(h.created_at)}
                    {h.was_late ? (
                      <Badge variant="secondary" className={STATUS_STYLES['late']}>
                        late
                      </Badge>
                    ) : null}
                  </span>
                </div>
                {h.note ? (
                  <p className="whitespace-pre-line text-sm text-muted-foreground">{h.note}</p>
                ) : null}
                <AttachmentLinks attachments={h.attachments} />
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function GradeDialog({ row }: { row: SubmissionRow }) {
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(row.grade === null ? "" : String(row.grade));
  const [feedback, setFeedback] = useState(row.feedback ?? "");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const save = useServerFn(gradeSubmission);

  const mutation = useMutation({
    mutationFn: async () =>
      save({ data: { id: row.id, grade: Number(grade), feedback: feedback.trim() } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["submissions"] });
      toast.success("Grade saved");
      setOpen(false);
    },
    onError: (err: Error) => toast.error(err.message || "Could not save the grade."),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <GraduationCap className="size-4" />
          {row.grade === null ? "Grade" : "Update grade"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Grade submission</DialogTitle>
          <DialogDescription>
            {row.student_name} · {row.assignment_title}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="grade">Marks (out of {row.total_marks})</Label>
            <Input
              id="grade"
              inputMode="numeric"
              value={grade}
              onChange={(e) => setGrade(e.target.value.replace(/[^0-9]/g, ""))}
            />
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="feedback">Feedback</Label>
            <Textarea
              id="feedback"
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="What went well, what to improve…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending}
            onClick={() => {
              const value = Number(grade);
              if (!grade || Number.isNaN(value) || value < 0 || value > row.total_marks) {
                setError(`Enter a mark between 0 and ${row.total_marks}.`);
                return;
              }
              setError("");
              mutation.mutate();
            }}
          >
            {mutation.isPending ? "Saving…" : "Save grade"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LateToggle({ row }: { row: SubmissionRow }) {
  const queryClient = useQueryClient();
  const change = useServerFn(setSubmissionStatus);
  const mutation = useMutation({
    mutationFn: async (status: "submitted" | "late") => change({ data: { id: row.id, status } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["submissions"] });
      toast.success("Submission status updated");
    },
    onError: (err: Error) => toast.error(err.message || "Could not update status."),
  });

  if (row.status === "graded") return null;

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={mutation.isPending}
      onClick={() => mutation.mutate(row.status === "late" ? "submitted" : "late")}
    >
      <CalendarClock className="size-4" />
      {row.status === "late" ? "Mark on time" : "Mark late"}
    </Button>
  );
}

export function SubmissionTable() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "submitted" | "late" | "graded">("all");
  const [page, setPage] = useState(1);

  const fetchSubmissions = useServerFn(listSubmissions);
  const query = useQuery({
    queryKey: ["submissions", { search, status, page }],
    queryFn: () =>
      fetchSubmissions({
        data: { page, pageSize: PAGE_SIZE, search, status, assignmentId: null },
      }),
  });

  const data = query.data;
  const isTeacher = data?.role === "teacher" || data?.role === "admin";
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE)),
    [data?.total],
  );

  return (
    <div className="grid gap-5">
      <Card className="grid gap-3 p-4 shadow-soft sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search submissions"
            className="pl-9"
            placeholder="Search by assignment title…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as typeof status);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter by status" className="sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="late">Late</SelectItem>
            <SelectItem value="graded">Graded</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      {query.isPending ? (
        <LoadingState label="Loading submissions…" />
      ) : query.isError ? (
        <ErrorState
          description={(query.error as Error).message}
          onRetry={() => void query.refetch()}
        />
      ) : !data || data.rows.length === 0 ? (
        <EmptyState
          title="No submissions yet"
          description={
            isTeacher
              ? "Work handed in by your students will appear here."
              : "Hand in an assignment and it will show up here."
          }
        />
      ) : (
        <div className="grid gap-4">
          {data.rows.map((row) => (
            <Card key={row.id} className="grid gap-3 p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-base font-semibold">{row.assignment_title}</h3>
                    <Badge variant="secondary" className={STATUS_STYLES[row.status]}>
                      {row.status}
                    </Badge>
                    {row.grade !== null ? (
                      <Badge variant="secondary" className={STATUS_STYLES['graded']}>
                        {row.grade}/{row.total_marks}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {isTeacher ? `${row.student_name} · ` : ""}
                    {row.assignment_subject} · handed in {formatDate(row.submitted_at)}
                  </p>
                </div>
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarClock className="size-4" /> Due {formatDate(row.deadline)}
                </span>
              </div>

              {row.note ? (
                <p className="whitespace-pre-line text-sm text-muted-foreground">{row.note}</p>
              ) : null}

              <AttachmentLinks attachments={row.attachments} />

              {row.feedback ? (
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <p className="text-xs font-medium text-foreground">Teacher feedback</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                    {row.feedback}
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2">
                <HistoryDialog row={row} />
                {isTeacher ? (
                  <>
                    <LateToggle row={row} />
                    <GradeDialog row={row} />
                  </>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      {data && data.total > PAGE_SIZE ? (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages} · {data.total} submissions
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
