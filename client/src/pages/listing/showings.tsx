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
import { formatDate, formatDateTime } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

export default function Showings({ listingId }: { listingId: string }) {
  const { user } = useAuth();
  const { data: rows } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/showings`],
    queryFn: () => apiGet(`/api/listings/${listingId}/showings`),
  });

  const upcoming = (rows || [])
    .filter((s) => new Date(s.scheduledAt).getTime() >= Date.now() - 1000 * 60 * 60)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const past = (rows || [])
    .filter((s) => new Date(s.scheduledAt).getTime() < Date.now() - 1000 * 60 * 60)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="display text-2xl font-medium">Showings</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">Booked tours and open houses with buyer feedback.</p>
        </div>
        {user?.role === "agent" && <NewShowingDialog listingId={listingId} />}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upcoming</CardTitle>
        </CardHeader>
        {upcoming.length === 0 ? (
          <CardBody>
            <p className="text-xs text-[var(--ink-soft)]/60">No upcoming showings.</p>
          </CardBody>
        ) : (
          upcoming.map((s) => <ShowingRow key={s.id} s={s} listingId={listingId} />)
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Past showings & feedback</CardTitle>
        </CardHeader>
        {past.length === 0 ? (
          <CardBody>
            <p className="text-xs text-[var(--ink-soft)]/60">Nothing yet.</p>
          </CardBody>
        ) : (
          past.map((s) => <ShowingRow key={s.id} s={s} listingId={listingId} past />)
        )}
      </Card>
    </div>
  );
}

function ShowingRow({ s, listingId, past }: { s: any; listingId: string; past?: boolean }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState({
    feedback: s.feedback || "",
    feedbackRating: s.feedbackRating || "",
    feedbackPriceOpinion: s.feedbackPriceOpinion || "",
    feedbackInterest: s.feedbackInterest || "",
    status: s.status,
  });

  const save = useMutation({
    mutationFn: () =>
      apiPatch(`/api/showings/${s.id}`, {
        ...feedback,
        feedbackRating: feedback.feedbackRating ? parseInt(feedback.feedbackRating as any, 10) : null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/showings`] });
      setEditing(false);
      toast({ message: "Saved.", variant: "success" });
    },
  });

  const del = useMutation({
    mutationFn: () => apiDelete(`/api/showings/${s.id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/showings`] }),
  });

  return (
    <div className="px-6 py-4 border-t border-[var(--rule)] first:border-t-0">
      <div className="flex justify-between items-start gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="font-medium text-sm">{formatDateTime(s.scheduledAt)}</div>
            {s.isOpenHouse && <Badge tone="clay">Open house</Badge>}
            <Badge tone={s.status === "completed" ? "olive" : s.status === "cancelled" ? "rust" : "neutral"}>
              {s.status}
            </Badge>
          </div>
          {s.buyerAgentName && (
            <div className="text-sm text-[var(--ink-soft)]/80 mt-1">
              {s.buyerAgentName}
              {s.buyerAgentBrokerage && <span className="text-[var(--ink-soft)]/60"> · {s.buyerAgentBrokerage}</span>}
            </div>
          )}
          {(s.buyerAgentPhone || s.buyerAgentEmail) && (
            <div className="text-xs text-[var(--ink-soft)]/60 mt-0.5 space-x-2">
              {s.buyerAgentPhone && <span>{s.buyerAgentPhone}</span>}
              {s.buyerAgentEmail && <span>{s.buyerAgentEmail}</span>}
            </div>
          )}
          {s.isOpenHouse && s.attendeesCount != null && (
            <div className="text-xs text-[var(--ink-soft)]/60 mt-1">{s.attendeesCount} attendees</div>
          )}
        </div>
        {user?.role === "agent" && (
          <div className="flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
              {past ? "Add feedback" : "Edit"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (confirm("Delete showing?")) del.mutate();
              }}
            >
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* Feedback summary (always visible if present) */}
      {(s.feedback || s.feedbackRating || s.feedbackPriceOpinion) && !editing && (
        <div className="mt-3 pl-3 border-l-2 border-[var(--clay)]/40 text-sm text-[var(--ink-soft)]">
          {s.feedbackRating && (
            <div className="text-xs text-[var(--ink-soft)]/70 mb-1">
              Rating: {s.feedbackRating}/5
              {s.feedbackPriceOpinion && ` · Price: ${s.feedbackPriceOpinion}`}
              {s.feedbackInterest && ` · Interest: ${s.feedbackInterest.replace("_", " ")}`}
            </div>
          )}
          {s.feedback && <p className="italic">"{s.feedback}"</p>}
        </div>
      )}

      {editing && (
        <div className="mt-3 space-y-3 p-4 bg-[var(--paper-deep)]/40 rounded">
          <Field label="Status">
            <Select value={feedback.status} onChange={(e) => setFeedback({ ...feedback, status: e.target.value })}>
              <option value="requested">Requested</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No show</option>
            </Select>
          </Field>
          <Field label="Feedback notes">
            <Textarea
              rows={3}
              value={feedback.feedback}
              onChange={(e) => setFeedback({ ...feedback, feedback: e.target.value })}
              placeholder="What did they say?"
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Rating (1–5)">
              <Input
                type="number"
                min={1}
                max={5}
                value={feedback.feedbackRating}
                onChange={(e) => setFeedback({ ...feedback, feedbackRating: e.target.value })}
              />
            </Field>
            <Field label="Price opinion">
              <Select
                value={feedback.feedbackPriceOpinion}
                onChange={(e) => setFeedback({ ...feedback, feedbackPriceOpinion: e.target.value })}
              >
                <option value="">—</option>
                <option value="overpriced">Overpriced</option>
                <option value="fair">Fair</option>
                <option value="underpriced">Underpriced</option>
              </Select>
            </Field>
            <Field label="Interest">
              <Select
                value={feedback.feedbackInterest}
                onChange={(e) => setFeedback({ ...feedback, feedbackInterest: e.target.value })}
              >
                <option value="">—</option>
                <option value="very_interested">Very</option>
                <option value="somewhat">Somewhat</option>
                <option value="not_interested">Not</option>
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => save.mutate()}>
              Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function NewShowingDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    scheduledAt: "",
    durationMin: 30,
    buyerAgentName: "",
    buyerAgentBrokerage: "",
    buyerAgentEmail: "",
    buyerAgentPhone: "",
    isOpenHouse: false,
  });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost(`/api/listings/${listingId}/showings`, {
        ...form,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        durationMin: Number(form.durationMin),
      });
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/showings`] });
      setOpen(false);
      setForm({
        scheduledAt: "",
        durationMin: 30,
        buyerAgentName: "",
        buyerAgentBrokerage: "",
        buyerAgentEmail: "",
        buyerAgentPhone: "",
        isOpenHouse: false,
      });
    } catch (err: any) {
      toast({ message: err.message, variant: "error" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Log a showing</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log showing</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="When">
              <Input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                required
              />
            </Field>
            <Field label="Duration (min)">
              <Input
                type="number"
                value={form.durationMin}
                onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isOpenHouse}
              onChange={(e) => setForm({ ...form, isOpenHouse: e.target.checked })}
            />
            This is an open house
          </label>
          {!form.isOpenHouse && (
            <>
              <Field label="Buyer agent name">
                <Input
                  value={form.buyerAgentName}
                  onChange={(e) => setForm({ ...form, buyerAgentName: e.target.value })}
                />
              </Field>
              <Field label="Brokerage">
                <Input
                  value={form.buyerAgentBrokerage}
                  onChange={(e) => setForm({ ...form, buyerAgentBrokerage: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Phone">
                  <Input
                    type="tel"
                    value={form.buyerAgentPhone}
                    onChange={(e) => setForm({ ...form, buyerAgentPhone: e.target.value })}
                  />
                </Field>
                <Field label="Email">
                  <Input
                    type="email"
                    value={form.buyerAgentEmail}
                    onChange={(e) => setForm({ ...form, buyerAgentEmail: e.target.value })}
                  />
                </Field>
              </div>
            </>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
