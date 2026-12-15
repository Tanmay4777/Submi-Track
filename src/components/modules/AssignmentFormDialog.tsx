import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  createAssignment,
  updateAssignment,
  type AssignmentRow,
  type Attachment,
} from "@/lib/assignments.functions";
import { Button } from "@/components/ui/button";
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

type FormState = {
  title: string;
  description: string;
  subject: string;
  deadline: string;
  total_marks: string;
  status: "draft" | "published" | "archived";
  attachments: Attachment[];
};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function emptyState(): FormState {
  return {
    title: "",
    description: "",
    subject: "",
    deadline: "",
    total_marks: "100",
    status: "draft",
    attachments: [],
  };
}

export function AssignmentFormDialog({
  assignment,
  trigger,
}: {
  assignment?: AssignmentRow;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const create = useServerFn(createAssignment);
  const update = useServerFn(updateAssignment);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      assignment
        ? {
            title: assignment.title,
            description: assignment.description,
            subject: assignment.subject,
            deadline: toLocalInput(assignment.deadline),
            total_marks: String(assignment.total_marks),
            status: assignment.status,
            attachments: assignment.attachments ?? [],
          }
        : emptyState(),
    );
  }, [open, assignment]);

  const mutation = useMutation({
    mutationFn: async (payload: FormState) => {
      const body = {
        title: payload.title.trim(),
        description: payload.description.trim(),
        subject: payload.subject.trim(),
        attachments: payload.attachments,
        deadline: payload.deadline ? new Date(payload.deadline).toISOString() : null,
        total_marks: Number(payload.total_marks),
        status: payload.status,
      };
      return assignment
        ? update({ data: { ...body, id: assignment.id } })
        : create({ data: body });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["assignment-subjects"] });
      toast.success(assignment ? "Assignment updated" : "Assignment created");
      setOpen(false);
    },
    onError: (error: Error) => toast.error(error.message || "Could not save the assignment."),
  });

  function validate(state: FormState) {
    const next: Record<string, string> = {};
    if (state.title.trim().length < 3) next['title'] = "Title must be at least 3 characters.";
    if (!state.subject.trim()) next['subject'] = "Subject is required.";
    const marks = Number(state.total_marks);
    if (!Number.isInteger(marks) || marks < 1 || marks > 1000)
      next['total_marks'] = "Enter whole marks between 1 and 1000.";
    if (state.deadline && Number.isNaN(new Date(state.deadline).getTime()))
      next['deadline'] = "Enter a valid deadline.";
    for (const a of state.attachments) {
      if (!a.name.trim() || !/^https?:\/\//i.test(a.url.trim()))
        next['attachments'] = "Each attachment needs a label and a valid http(s) link.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{assignment ? "Edit assignment" : "New assignment"}</DialogTitle>
          <DialogDescription>
            Drafts stay private to you. Publish when students should see it.
          </DialogDescription>
        </DialogHeader>

        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (validate(form)) mutation.mutate(form);
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Thermodynamics lab report"
            />
            {errors['title'] ? <p className="text-xs text-destructive">{errors['title']}</p> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="PHY 204"
              />
              {errors['subject'] ? <p className="text-xs text-destructive">{errors['subject']}</p> : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="marks">Total marks</Label>
              <Input
                id="marks"
                type="number"
                min={1}
                max={1000}
                value={form.total_marks}
                onChange={(e) => setForm({ ...form, total_marks: e.target.value })}
              />
              {errors['total_marks'] ? (
                <p className="text-xs text-destructive">{errors['total_marks']}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="deadline">Deadline</Label>
              <Input
                id="deadline"
                type="datetime-local"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              />
              {errors['deadline'] ? (
                <p className="text-xs text-destructive">{errors['deadline']}</p>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as FormState["status"] })}
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              rows={5}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Instructions, rubric notes, required sections…"
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label>Attachments</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setForm({ ...form, attachments: [...form.attachments, { name: "", url: "" }] })
                }
              >
                <Plus className="size-4" /> Add link
              </Button>
            </div>
            {form.attachments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No attachments yet — add links to briefs, datasets or templates.
              </p>
            ) : null}
            {form.attachments.map((a, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  aria-label={`Attachment ${i + 1} label`}
                  placeholder="Label"
                  value={a.name}
                  onChange={(e) => {
                    const value = e.target.value;
                    const next = form.attachments.map((item, j) =>
                      j === i ? { name: value, url: item.url } : item,
                    );
                    setForm({ ...form, attachments: next });
                  }}

                  className="sm:max-w-[12rem]"
                />
                <Input
                  aria-label={`Attachment ${i + 1} URL`}
                  placeholder="https://…"
                  value={a.url}
                  onChange={(e) => {
                    const value = e.target.value;
                    const next = form.attachments.map((item, j) =>
                      j === i ? { name: item.name, url: value } : item,
                    );
                    setForm({ ...form, attachments: next });
                  }}

                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove attachment"
                  onClick={() =>
                    setForm({ ...form, attachments: form.attachments.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            {errors['attachments'] ? (
              <p className="text-xs text-destructive">{errors['attachments']}</p>
            ) : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : assignment ? "Save changes" : "Create assignment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
