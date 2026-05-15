import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, cn } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

const PHASES = [
  { key: "pre_listing", label: "Pre-listing" },
  { key: "active", label: "On market" },
  { key: "under_contract", label: "Under contract" },
  { key: "closing", label: "Closing" },
  { key: "post_closing", label: "After closing" },
];

export default function Timeline({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: milestones } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/milestones`],
    queryFn: () => apiGet(`/api/listings/${listingId}/milestones`),
  });
  const { data: tasks } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/tasks`],
    queryFn: () => apiGet(`/api/listings/${listingId}/tasks`),
  });

  const completeMs = useMutation({
    mutationFn: ({ id, completedAt }: { id: string; completedAt: string | null }) =>
      apiPatch(`/api/milestones/${id}`, { completedAt }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/milestones`] }),
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  const deleteMs = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/milestones/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/milestones`] }),
  });

  const completeTask = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      apiPatch(`/api/tasks/${id}`, { completedAt: done ? new Date().toISOString() : null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/tasks`] }),
  });

  const deleteTask = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/tasks/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/tasks`] }),
  });

  const grouped = (milestones || []).reduce<Record<string, any[]>>((acc, m) => {
    (acc[m.phase] = acc[m.phase] || []).push(m);
    return acc;
  }, {});

  function canToggleMilestone(m: any) {
    // Seller can mark complete only when assignee includes them
    if (user?.role === "agent") return true;
    return m.assignee === "seller" || m.assignee === "both";
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h2 className="display text-2xl font-medium">Timeline</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">Milestones for the entire transaction.</p>
        </div>
        {user?.role === "agent" && <NewMilestoneDialog listingId={listingId} />}
      </div>

      {PHASES.map((p) => (
        <Card key={p.key}>
          <CardHeader className="flex items-baseline justify-between">
            <CardTitle className="text-base">{p.label}</CardTitle>
            <span className="label-meta">{(grouped[p.key] || []).length} items</span>
          </CardHeader>
          {(grouped[p.key] || []).length === 0 ? (
            <CardBody>
              <p className="text-xs text-[var(--ink-soft)]/60">No milestones in this phase yet.</p>
            </CardBody>
          ) : (
            grouped[p.key].map((m) => (
              <div
                key={m.id}
                className="px-6 py-3 border-t border-[var(--rule)] flex items-start gap-3 hover:bg-[var(--paper-deep)]/40 transition group"
              >
                <button
                  onClick={() => {
                    if (!canToggleMilestone(m)) {
                      toast({ message: "Your agent owns this one.", variant: "default" });
                      return;
                    }
                    completeMs.mutate({
                      id: m.id,
                      completedAt: m.completedAt ? null : new Date().toISOString(),
                    });
                  }}
                  className={cn(
                    "mt-0.5 w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition",
                    m.completedAt
                      ? "bg-[var(--olive)] border-[var(--olive)]"
                      : "border-[var(--rule)] hover:border-[var(--ink)]",
                  )}
                  aria-label={m.completedAt ? "Mark incomplete" : "Mark complete"}
                >
                  {m.completedAt && <span className="text-[var(--paper)] text-xs">✓</span>}
                </button>
                <div className="flex-1 min-w-0">
                  <div
                    className={cn(
                      "text-sm font-medium",
                      m.completedAt && "line-through text-[var(--ink-soft)]/50",
                    )}
                  >
                    {m.title}
                    {m.isCritical && (
                      <Badge tone="rust" className="ml-2">
                        Critical
                      </Badge>
                    )}
                  </div>
                  {m.description && (
                    <p className="text-xs text-[var(--ink-soft)]/70 mt-0.5">{m.description}</p>
                  )}
                  <div className="text-[11px] text-[var(--ink-soft)]/60 mt-1 flex gap-2 flex-wrap">
                    {m.dueDate && <span>Due {formatDate(m.dueDate)}</span>}
                    <span className="capitalize">· {m.assignee}</span>
                    {m.completedAt && <span>· Completed {formatDate(m.completedAt)}</span>}
                  </div>
                </div>
                {user?.role === "agent" && (
                  <button
                    onClick={() => {
                      if (confirm(`Delete milestone "${m.title}"?`)) deleteMs.mutate(m.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-[10px] text-[var(--rust)] uppercase tracking-wider"
                  >
                    Delete
                  </button>
                )}
              </div>
            ))
          )}
        </Card>
      ))}

      <Card>
        <CardHeader className="flex items-baseline justify-between">
          <CardTitle className="text-base">Tasks</CardTitle>
          {user?.role === "agent" && <NewTaskDialog listingId={listingId} />}
        </CardHeader>
        {(tasks || []).length === 0 ? (
          <CardBody>
            <p className="text-xs text-[var(--ink-soft)]/60">No tasks.</p>
          </CardBody>
        ) : (
          (tasks || []).map((t) => (
            <div
              key={t.id}
              className="px-6 py-3 border-t border-[var(--rule)] flex items-center gap-3 group hover:bg-[var(--paper-deep)]/40 transition"
            >
              <input
                type="checkbox"
                checked={!!t.completedAt}
                onChange={(e) => completeTask.mutate({ id: t.id, done: e.target.checked })}
                className="w-4 h-4 accent-[var(--olive)]"
              />
              <div className="flex-1 min-w-0">
                <div
                  className={cn(
                    "text-sm",
                    t.completedAt && "line-through text-[var(--ink-soft)]/50",
                  )}
                >
                  {t.title}
                </div>
                {t.description && <div className="text-xs text-[var(--ink-soft)]/60 mt-0.5">{t.description}</div>}
              </div>
              <span className="text-[11px] text-[var(--ink-soft)]/60 capitalize">{t.assignee}</span>
              {user?.role === "agent" && (
                <button
                  onClick={() => {
                    if (confirm("Delete task?")) deleteTask.mutate(t.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-[10px] text-[var(--rust)] uppercase tracking-wider"
                >
                  Delete
                </button>
              )}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

function NewMilestoneDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    phase: "pre_listing",
    assignee: "agent",
    dueDate: "",
    isCritical: false,
  });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost(`/api/listings/${listingId}/milestones`, {
        ...form,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      });
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/milestones`] });
      setOpen(false);
      setForm({ title: "", description: "", phase: "pre_listing", assignee: "agent", dueDate: "", isCritical: false });
    } catch (err: any) {
      toast({ message: err.message, variant: "error" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">+ Milestone</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add milestone</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <Field label="Title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <Field label="Description (optional)">
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phase">
              <Select value={form.phase} onChange={(e) => setForm({ ...form, phase: e.target.value })}>
                {PHASES.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owner">
              <Select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}>
                <option value="agent">Agent</option>
                <option value="seller">Seller</option>
                <option value="both">Both</option>
                <option value="vendor">Vendor</option>
              </Select>
            </Field>
          </div>
          <Field label="Due date (optional)">
            <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isCritical}
              onChange={(e) => setForm({ ...form, isCritical: e.target.checked })}
            />
            Hard deadline (contractual)
          </label>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit">Add</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewTaskDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", assignee: "seller" });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost(`/api/listings/${listingId}/tasks`, form);
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/tasks`] });
      setOpen(false);
      setForm({ title: "", description: "", assignee: "seller" });
    } catch (err: any) {
      toast({ message: err.message, variant: "error" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          + Task
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add task</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <Field label="Title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <Field label="Description (optional)">
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Owner">
            <Select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}>
              <option value="seller">Seller</option>
              <option value="agent">Agent</option>
              <option value="both">Both</option>
            </Select>
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit">Add</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
