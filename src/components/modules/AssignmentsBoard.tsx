import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Archive,
  CalendarClock,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  deleteAssignment,
  listAssignments,
  listSubjects,
  setAssignmentStatus,
  submitAssignment,
  type Attachment,
  type AssignmentRow,
} from "@/lib/assignments.functions";
import { useAuth } from "@/lib/auth";
import {
  MAX_FILES,
  formatBytes,
  uploadSubmissionFiles,
  validateFile,
} from "@/lib/upload";
import { AssignmentFormDialog } from "@/components/modules/AssignmentFormDialog";
import { CardsSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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

const PAGE_SIZE = 8;

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  published: "bg-success/15 text-success",
  archived: "bg-warning/15 text-warning-foreground",
  submitted: "bg-primary-soft text-primary",
  late: "bg-destructive/10 text-destructive",
  graded: "bg-success/15 text-success",
};

function formatDeadline(iso: string | null) {
  if (!iso) return "No deadline";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function deadlineTone(iso: string | null) {
  if (!iso) return "text-muted-foreground";
  const diff = new Date(iso).getTime() - Date.now();
  if (diff < 0) return "text-destructive";
  if (diff < 1000 * 60 * 60 * 48) return "text-warning-foreground";
  return "text-muted-foreground";
}

function SubmitDialog({ assignment }: { assignment: AssignmentRow }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();
  const submit = useServerFn(submitAssignment);
  const { user } = useAuth();

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    for (const f of incoming) {
      const problem = validateFile(f);
      if (problem) {
        setError(problem);
        return;
      }
    }
    if (files.length + incoming.length > MAX_FILES) {
      setError(`You can attach up to ${MAX_FILES} files.`);
      return;
    }
    setError("");
    setFiles((prev) => [...prev, ...incoming]);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      let uploaded: Attachment[] = [];
      if (files.length) {
        if (!user) throw new Error("You need to be signed in to upload files.");
        setUploading(true);
        try {
          uploaded = await uploadSubmissionFiles({
            userId: user.id,
            assignmentId: assignment.id,
            files,
          });
        } finally {
          setUploading(false);
        }
      }
      const attachments: Attachment[] = [
        ...uploaded,
        ...(link.trim() ? [{ name: "Submission link", url: link.trim() }] : []),
      ];
      return submit({
        data: { assignment_id: assignment.id, note: note.trim(), attachments },
      });
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["submissions"] });
      toast.success(result.late ? "Submitted (marked late)" : "Work submitted");
      setOpen(false);
      setNote("");
      setLink("");
      setFiles([]);
    },
    onError: (err: Error) => toast.error(err.message || "Could not submit your work."),
  });

  const busy = mutation.isPending || uploading;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={assignment.mySubmission ? "outline" : "default"}>
          <Upload className="size-4" />
          {assignment.mySubmission ? "Resubmit" : "Submit"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Submit “{assignment.title}”</DialogTitle>
          <DialogDescription>
            Attach your files (PDF, DOC or DOCX), add a note, or share a link.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="files">Files</Label>
            <Input
              id="files"
              type="file"
              multiple
              accept=".pdf,.doc,.docx"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <p className="text-xs text-muted-foreground">Up to {MAX_FILES} files, 20 MB each.</p>
            {files.length ? (
              <ul className="grid gap-1">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}-${i}`}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                  >
                    <span className="truncate">
                      {f.name}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {formatBytes(f.size)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${f.name}`}
                      onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <X className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="note">Note</Label>
            <Textarea
              id="note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything your teacher should know…"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="link">Work link (optional)</Label>
            <Input
              id="link"
              placeholder="https://…"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              if (link.trim() && !/^https?:\/\//i.test(link.trim())) {
                setError("Enter a valid http(s) link.");
                return;
              }
              if (!files.length && !link.trim() && !note.trim()) {
                setError("Attach a file, add a link, or write a note.");
                return;
              }
              setError("");
              mutation.mutate();
            }}
          >
            <Send className="size-4" />
            {uploading ? "Uploading…" : mutation.isPending ? "Submitting…" : "Submit work"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TeacherActions({ assignment }: { assignment: AssignmentRow }) {
  const queryClient = useQueryClient();
  const changeStatus = useServerFn(setAssignmentStatus);
  const remove = useServerFn(deleteAssignment);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    void queryClient.invalidateQueries({ queryKey: ["assignment-subjects"] });
  };

  const statusMutation = useMutation({
    mutationFn: async (status: "draft" | "published" | "archived") =>
      changeStatus({ data: { id: assignment.id, status } }),
    onSuccess: () => {
      invalidate();
      toast.success("Assignment status updated");
    },
    onError: (err: Error) => toast.error(err.message || "Could not update status."),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => remove({ data: { id: assignment.id } }),
    onSuccess: () => {
      invalidate();
      toast.success("Assignment deleted");
    },
    onError: (err: Error) => toast.error(err.message || "Could not delete assignment."),
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {assignment.status !== "published" ? (
        <Button
          size="sm"
          disabled={statusMutation.isPending}
          onClick={() => statusMutation.mutate("published")}
        >
          <Send className="size-4" /> Publish
        </Button>
      ) : null}
      {assignment.status !== "archived" ? (
        <Button
          size="sm"
          variant="outline"
          disabled={statusMutation.isPending}
          onClick={() => statusMutation.mutate("archived")}
        >
          <Archive className="size-4" /> Archive
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={statusMutation.isPending}
          onClick={() => statusMutation.mutate("draft")}
        >
          Restore
        </Button>
      )}
      <AssignmentFormDialog
        assignment={assignment}
        trigger={
          <Button size="sm" variant="ghost" aria-label="Edit assignment">
            <Pencil className="size-4" /> Edit
          </Button>
        }
      />
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="sm" variant="ghost" aria-label="Delete assignment">
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{assignment.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the assignment and every submission attached to it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate()}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function AssignmentsBoard() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "draft" | "published" | "archived">("all");
  const [subject, setSubject] = useState("all");
  const [page, setPage] = useState(1);

  const fetchAssignments = useServerFn(listAssignments);
  const fetchSubjects = useServerFn(listSubjects);

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", { search, status, subject, page }],
    queryFn: () =>
      fetchAssignments({ data: { page, pageSize: PAGE_SIZE, search, status, subject } }),
  });

  const subjectsQuery = useQuery({
    queryKey: ["assignment-subjects"],
    queryFn: () => fetchSubjects(),
  });

  const data = assignmentsQuery.data;
  const role = data?.role ?? "student";
  const isTeacher = role === "teacher" || role === "admin";
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE)),
    [data?.total],
  );

  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="grid gap-5">
      <Card className="grid gap-3 p-4 shadow-soft sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search assignments"
            className="pl-9"
            placeholder="Search title, subject or description…"
            value={search}
            onChange={(e) => reset(() => setSearch(e.target.value))}
          />
        </div>
        {isTeacher ? (
          <Select
            value={status}
            onValueChange={(v) => reset(() => setStatus(v as typeof status))}
          >
            <SelectTrigger aria-label="Filter by status" className="sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
        <Select value={subject} onValueChange={(v) => reset(() => setSubject(v))}>
          <SelectTrigger aria-label="Filter by subject" className="sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {(subjectsQuery.data ?? []).map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isTeacher ? (
          <AssignmentFormDialog
            trigger={
              <Button>
                <Plus className="size-4" /> New assignment
              </Button>
            }
          />
        ) : null}
      </Card>

      {assignmentsQuery.isPending ? (
        <CardsSkeleton count={4} />
      ) : assignmentsQuery.isError ? (
        <ErrorState
          description={(assignmentsQuery.error as Error).message}
          onRetry={() => void assignmentsQuery.refetch()}
        />
      ) : !data || data.rows.length === 0 ? (
        <EmptyState
          title="No assignments found"
          description={
            isTeacher
              ? "Create your first assignment or clear the filters to see more."
              : "Nothing published yet. Check back soon or adjust your filters."
          }
        />
      ) : (
        <div className="grid gap-4">
          {data.rows.map((row) => (
            <Card key={row.id} className="grid gap-3 p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-lg font-semibold">{row.title}</h3>
                    <Badge variant="secondary" className={STATUS_STYLES[row.status]}>
                      {row.status}
                    </Badge>
                    {row.mySubmission ? (
                      <Badge
                        variant="secondary"
                        className={STATUS_STYLES[row.mySubmission.status]}
                      >
                        {row.mySubmission.status}
                        {row.mySubmission.grade !== null
                          ? ` · ${row.mySubmission.grade}/${row.total_marks}`
                          : ""}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {row.subject} · {row.total_marks} marks
                    {isTeacher ? ` · ${row.submissionCount} submissions` : ""}
                  </p>
                </div>
                <span
                  className={`flex items-center gap-1.5 text-sm ${deadlineTone(row.deadline)}`}
                >
                  <CalendarClock className="size-4" />
                  {formatDeadline(row.deadline)}
                </span>
              </div>

              {row.description ? (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {row.description}
                </p>
              ) : null}

              {row.attachments.length ? (
                <div className="flex flex-wrap gap-2">
                  {row.attachments.map((a) => (
                    <a
                      key={a.url}
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md border border-border px-2.5 py-1 text-xs text-primary hover:bg-primary-soft"
                    >
                      {a.name}
                    </a>
                  ))}
                </div>
              ) : null}

              <div className="flex justify-end">
                {isTeacher ? <TeacherActions assignment={row} /> : <SubmitDialog assignment={row} />}
              </div>
            </Card>
          ))}
        </div>
      )}

      {data && data.total > PAGE_SIZE ? (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages} · {data.total} assignments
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
