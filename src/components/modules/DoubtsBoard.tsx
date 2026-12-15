import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowBigUp,
  CheckCircle2,
  Flag,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { reportContent } from "@/lib/admin.functions";
import {
  acceptAnswer,
  addReply,
  createDoubt,
  deleteDoubt,
  deleteReply,
  listDoubtSubjects,
  listDoubts,
  listReplies,
  setDoubtStatus,
  toggleUpvote,
  type DoubtRow,
  type ReplyRow,
} from "@/lib/doubts.functions";
import { CardsSkeleton, EmptyState, ErrorState, LoadingState } from "@/components/common/states";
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
  open: "bg-primary-soft text-primary",
  resolved: "bg-success/15 text-success",
  closed: "bg-muted text-muted-foreground",
};

const ROLE_STYLES: Record<string, string> = {
  student: "bg-muted text-muted-foreground",
  teacher: "bg-primary-soft text-primary",
  admin: "bg-warning/15 text-warning-foreground",
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

function AuthorLine({ name, role, at }: { name: string; role: string; at: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{name}</span>
      <Badge variant="secondary" className={ROLE_STYLES[role]}>
        {role}
      </Badge>
      <span>{timeAgo(at)}</span>
    </div>
  );
}

export function DoubtsBoard() {
  const queryClient = useQueryClient();
  const fetchDoubts = useServerFn(listDoubts);
  const fetchSubjects = useServerFn(listDoubtSubjects);
  const create = useServerFn(createDoubt);
  const remove = useServerFn(deleteDoubt);
  const setStatus = useServerFn(setDoubtStatus);

  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("all");
  const [status, setStatus_] = useState<"all" | "open" | "resolved" | "closed" | "unanswered">(
    "all",
  );
  const [sort, setSort] = useState<"newest" | "oldest" | "active">("newest");
  const [page, setPage] = useState(1);
  const [askOpen, setAskOpen] = useState(false);
  const [openDoubt, setOpenDoubt] = useState<DoubtRow | null>(null);

  const filters = { page, pageSize: PAGE_SIZE, search, subject, status, sort };

  const doubtsQuery = useQuery({
    queryKey: ["doubts", filters],
    queryFn: () => fetchDoubts({ data: filters }),
  });

  const subjectsQuery = useQuery({
    queryKey: ["doubt-subjects"],
    queryFn: () => fetchSubjects(),
  });

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["doubts"] });
    void queryClient.invalidateQueries({ queryKey: ["doubt-subjects"] });
  }

  const createMutation = useMutation({
    mutationFn: (input: {
      title: string;
      description: string;
      subject: string;
      attachments: never[];
    }) => create({ data: input }),
    onSuccess: () => {
      toast.success("Your doubt has been posted.");
      setAskOpen(false);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      toast.success("Post deleted.");
      setOpenDoubt(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: (input: {
      id: string;
      status?: "open" | "resolved" | "closed";
      is_pinned?: boolean;
    }) => setStatus({ data: input }),
    onSuccess: () => refresh(),
    onError: (e: Error) => toast.error(e.message),
  });

  const total = doubtsQuery.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = useMemo(() => doubtsQuery.data?.rows ?? [], [doubtsQuery.data]);

  return (
    <div className="space-y-5">
      <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search doubts by title or details…"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Select
            value={subject}
            onValueChange={(v) => {
              setSubject(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Subject" />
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

          <Select
            value={status}
            onValueChange={(v) => {
              setStatus_(v as typeof status);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
              <SelectItem value="unanswered">Unanswered</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="active">Recently active</SelectItem>
              <SelectItem value="oldest">Oldest</SelectItem>
            </SelectContent>
          </Select>

          <Button onClick={() => setAskOpen(true)} className="gap-2">
            <Plus className="size-4" />
            Ask a doubt
          </Button>
        </div>
      </Card>

      {doubtsQuery.isLoading ? (
        <CardsSkeleton count={4} />
      ) : doubtsQuery.isError ? (
        <ErrorState
          title="Couldn't load the community"
          description="Something went wrong while fetching discussions."
          onRetry={() => void doubtsQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No doubts yet"
          description="Be the first to start a discussion — ask a question and get answers from peers and teachers."
          action={
            <Button onClick={() => setAskOpen(true)} className="gap-2">
              <Plus className="size-4" />
              Ask a doubt
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card
              key={row.id}
              className="cursor-pointer p-4 transition-colors hover:border-primary/40"
              onClick={() => setOpenDoubt(row)}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {row.is_pinned ? <Pin className="size-3.5 text-primary" /> : null}
                    <p className="font-medium text-foreground">{row.title}</p>
                    <Badge variant="secondary" className={STATUS_STYLES[row.status]}>
                      {row.status}
                    </Badge>
                    {row.accepted_reply_id ? (
                      <CheckCircle2 className="size-4 text-success" />
                    ) : null}
                  </div>
                  <p className="line-clamp-2 max-w-2xl text-sm text-muted-foreground">
                    {row.description}
                  </p>
                  <AuthorLine name={row.author.name} role={row.author.role} at={row.created_at} />
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  {row.subject ? <Badge variant="outline">{row.subject}</Badge> : null}
                  <span className="flex items-center gap-1">
                    <MessageSquare className="size-4" />
                    {row.replyCount}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {pageCount > 1 ? (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {pageCount} · {total} discussions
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
              disabled={page >= pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <AskDialog
        open={askOpen}
        onOpenChange={setAskOpen}
        pending={createMutation.isPending}
        onSubmit={(values) => createMutation.mutate({ ...values, attachments: [] })}
      />

      <ThreadDialog
        doubt={openDoubt}
        onOpenChange={(open) => !open && setOpenDoubt(null)}
        onDelete={(id) => deleteMutation.mutate(id)}
        onStatus={(input) => statusMutation.mutate(input)}
        onChanged={refresh}
      />
    </div>
  );
}

function AskDialog({
  open,
  onOpenChange,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onSubmit: (values: { title: string; description: string; subject: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [error, setError] = useState("");

  function submit() {
    if (title.trim().length < 6) return setError("Title must be at least 6 characters.");
    if (description.trim().length < 10)
      return setError("Please describe your doubt (10+ characters).");
    if (!subject.trim()) return setError("Subject is required.");
    setError("");
    onSubmit({ title: title.trim(), description: description.trim(), subject: subject.trim() });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setTitle("");
          setDescription("");
          setSubject("");
          setError("");
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ask a doubt</DialogTitle>
          <DialogDescription>
            Share the context so peers and teachers can help you faster.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="doubt-title">Title</Label>
            <Input
              id="doubt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="How do I solve integration by parts?"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doubt-subject">Subject</Label>
            <Input
              id="doubt-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Mathematics"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doubt-description">Details</Label>
            <Textarea
              id="doubt-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={6}
              placeholder="Explain what you tried and where you're stuck."
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Posting…" : "Post doubt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ThreadDialog({
  doubt,
  onOpenChange,
  onDelete,
  onStatus,
  onChanged,
}: {
  doubt: DoubtRow | null;
  onOpenChange: (open: boolean) => void;
  onDelete: (id: string) => void;
  onStatus: (input: {
    id: string;
    status?: "open" | "resolved" | "closed";
    is_pinned?: boolean;
  }) => void;
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const fetchReplies = useServerFn(listReplies);
  const reply = useServerFn(addReply);
  const vote = useServerFn(toggleUpvote);
  const accept = useServerFn(acceptAnswer);
  const removeReply = useServerFn(deleteReply);

  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<ReplyRow | null>(null);

  const repliesQuery = useQuery({
    queryKey: ["doubt-replies", doubt?.id],
    queryFn: () => fetchReplies({ data: { doubtId: doubt!.id } }),
    enabled: Boolean(doubt),
  });

  function refreshThread() {
    void queryClient.invalidateQueries({ queryKey: ["doubt-replies", doubt?.id] });
    onChanged();
  }

  const replyMutation = useMutation({
    mutationFn: (input: { body: string; parentId: string | null }) =>
      reply({ data: { doubtId: doubt!.id, body: input.body, parentId: input.parentId } }),
    onSuccess: () => {
      setBody("");
      setReplyTo(null);
      refreshThread();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const voteMutation = useMutation({
    mutationFn: (replyId: string) => vote({ data: { replyId } }),
    onSuccess: () => refreshThread(),
    onError: (e: Error) => toast.error(e.message),
  });

  const acceptMutation = useMutation({
    mutationFn: (replyId: string | null) =>
      accept({ data: { doubtId: doubt!.id, replyId } }),
    onSuccess: () => {
      toast.success("Answer updated.");
      refreshThread();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteReplyMutation = useMutation({
    mutationFn: (id: string) => removeReply({ data: { id } }),
    onSuccess: () => refreshThread(),
    onError: (e: Error) => toast.error(e.message),
  });

  const data = repliesQuery.data;
  const canAccept = Boolean(data && (data.isAsker || data.role !== "student"));

  const tree = useMemo(() => {
    const all = data?.replies ?? [];
    const roots = all.filter((r) => !r.parent_id);
    const childrenOf = (id: string) => all.filter((r) => r.parent_id === id);
    const sorted = [...roots].sort((a, b) => {
      if (a.isAccepted !== b.isAccepted) return a.isAccepted ? -1 : 1;
      return b.upvotes - a.upvotes;
    });
    return sorted.map((root) => ({ root, children: childrenOf(root.id) }));
  }, [data]);

  if (!doubt) return null;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] gap-0 overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6">{doubt.title}</DialogTitle>
          <DialogDescription className="sr-only">Doubt discussion thread</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className={STATUS_STYLES[doubt.status]}>
              {doubt.status}
            </Badge>
            {doubt.subject ? <Badge variant="outline">{doubt.subject}</Badge> : null}
            <AuthorLine name={doubt.author.name} role={doubt.author.role} at={doubt.created_at} />
            {!doubt.canEdit ? <ReportButton targetType="doubt" targetId={doubt.id} /> : null}
          </div>

          <p className="whitespace-pre-wrap text-sm text-foreground">{doubt.description}</p>

          {doubt.canModerate ? (
            <div className="flex flex-wrap gap-2 border-y border-border py-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onStatus({
                    id: doubt.id,
                    status: doubt.status === "closed" ? "open" : "closed",
                  })
                }
              >
                {doubt.status === "closed" ? "Reopen discussion" : "Close discussion"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onStatus({ id: doubt.id, is_pinned: !doubt.is_pinned })}
              >
                {doubt.is_pinned ? "Unpin" : "Pin"}
              </Button>
              {doubt.canEdit ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-2 text-destructive"
                  onClick={() => onDelete(doubt.id)}
                >
                  <Trash2 className="size-4" />
                  Delete
                </Button>
              ) : null}
            </div>
          ) : null}

          {repliesQuery.isLoading ? (
            <LoadingState label="Loading replies…" />
          ) : repliesQuery.isError ? (
            <ErrorState
              title="Couldn't load replies"
              onRetry={() => void repliesQuery.refetch()}
            />
          ) : tree.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No replies yet. Share the first answer.
            </p>
          ) : (
            <div className="space-y-3">
              {tree.map(({ root, children }) => (
                <div key={root.id} className="space-y-2">
                  <ReplyCard
                    reply={root}
                    canAccept={canAccept}
                    onVote={() => voteMutation.mutate(root.id)}
                    onAccept={() => acceptMutation.mutate(root.isAccepted ? null : root.id)}
                    onReply={() => setReplyTo(root)}
                    onDelete={() => deleteReplyMutation.mutate(root.id)}
                  />
                  {children.map((child) => (
                    <div key={child.id} className="ml-6">
                      <ReplyCard
                        reply={child}
                        canAccept={false}
                        onVote={() => voteMutation.mutate(child.id)}
                        onDelete={() => deleteReplyMutation.mutate(child.id)}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {doubt.status === "closed" ? (
            <p className="text-sm text-muted-foreground">This discussion is closed for replies.</p>
          ) : (
            <div className="space-y-2 pb-2">
              {replyTo ? (
                <p className="text-xs text-muted-foreground">
                  Replying to {replyTo.author.name} ·{" "}
                  <button className="underline" onClick={() => setReplyTo(null)}>
                    cancel
                  </button>
                </p>
              ) : null}
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                placeholder="Write a helpful answer…"
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={replyMutation.isPending || body.trim().length < 2}
                  onClick={() =>
                    replyMutation.mutate({
                      body: body.trim(),
                      parentId: replyTo ? replyTo.id : null,
                    })
                  }
                >
                  {replyMutation.isPending ? "Posting…" : "Post reply"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReplyCard({
  reply,
  canAccept,
  onVote,
  onAccept,
  onReply,
  onDelete,
}: {
  reply: ReplyRow;
  canAccept: boolean;
  onVote: () => void;
  onAccept?: () => void;
  onReply?: () => void;
  onDelete: () => void;
}) {
  return (
    <Card
      className={`space-y-2 p-3 ${reply.isAccepted ? "border-success/50 bg-success/5" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <AuthorLine name={reply.author.name} role={reply.author.role} at={reply.created_at} />
        {reply.isAccepted ? (
          <Badge variant="secondary" className="gap-1 bg-success/15 text-success">
            <CheckCircle2 className="size-3.5" />
            Accepted
          </Badge>
        ) : null}
      </div>
      <p className="whitespace-pre-wrap text-sm text-foreground">{reply.body}</p>
      <div className="flex flex-wrap items-center gap-1">
        <Button
          size="sm"
          variant={reply.hasVoted ? "secondary" : "ghost"}
          className="h-8 gap-1"
          onClick={onVote}
        >
          <ArrowBigUp className="size-4" />
          {reply.upvotes}
        </Button>
        {onReply ? (
          <Button size="sm" variant="ghost" className="h-8" onClick={onReply}>
            Reply
          </Button>
        ) : null}
        {canAccept && onAccept ? (
          <Button size="sm" variant="ghost" className="h-8" onClick={onAccept}>
            {reply.isAccepted ? "Unaccept" : "Accept answer"}
          </Button>
        ) : null}
        {reply.canEdit ? (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        ) : null}
        {!reply.canEdit ? <ReportButton targetType="reply" targetId={reply.id} /> : null}
      </div>
    </Card>
  );
}

function ReportButton({ targetType, targetId }: { targetType: "doubt" | "reply"; targetId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const report = useServerFn(reportContent);
  const m = useMutation({
    mutationFn: () => report({ data: { targetType, targetId, reason } }),
    onSuccess: () => {
      toast.success("Thanks — an admin will review this.");
      setOpen(false);
      setReason("");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <>
      <Button size="sm" variant="ghost" className="h-8 gap-1 text-muted-foreground" onClick={() => setOpen(true)}>
        <Flag className="size-3.5" />
        Report
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Report {targetType === "doubt" ? "post" : "reply"}</DialogTitle>
            <DialogDescription>Tell admins what's wrong with this content.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="e.g. Spam, offensive language, sharing answers…"
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={reason.trim().length < 5 || m.isPending} onClick={() => m.mutate()}>
              {m.isPending ? "Sending…" : "Send report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
