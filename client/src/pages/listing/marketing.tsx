import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { apiGet, apiUpload, apiPost, apiDelete } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, cn } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

const TYPES = [
  { value: "photo", label: "Photo" },
  { value: "drone_photo", label: "Drone photo" },
  { value: "video", label: "Video" },
  { value: "drone_video", label: "Drone video" },
  { value: "matterport", label: "3D / Matterport" },
  { value: "floor_plan", label: "Floor plan" },
  { value: "flyer", label: "Flyer" },
  { value: "social_post", label: "Social post" },
];

export default function Marketing({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data: assets } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/marketing`],
    queryFn: () => apiGet(`/api/listings/${listingId}/marketing`),
  });

  const approveMut = useMutation({
    mutationFn: (id: string) => apiPost(`/api/marketing/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/marketing`] });
      toast({ message: "Approved.", variant: "success" });
    },
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/marketing/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/marketing`] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h2 className="display text-2xl font-medium">Photos & marketing</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">
            {user?.role === "seller"
              ? "Review and approve photos before they go live on the MLS."
              : "Upload photos, videos, and marketing materials for seller review."}
          </p>
        </div>
        {user?.role === "agent" && <UploadDialog listingId={listingId} />}
      </div>

      {(!assets || assets.length === 0) && (
        <Card>
          <CardBody className="text-center py-12">
            <div className="display text-lg mb-1">No assets yet</div>
            <p className="text-sm text-[var(--ink-soft)]/70">
              Photos and marketing collateral will appear here as they're uploaded.
            </p>
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {assets?.map((a) => (
          <div
            key={a.id}
            className={cn(
              "card overflow-hidden group relative",
              !a.approvedAt && "ring-2 ring-[var(--clay)]/30",
            )}
          >
            <div className="aspect-[4/3] bg-[var(--paper-deep)] flex items-center justify-center overflow-hidden">
              {a.type === "photo" || a.type === "drone_photo" || a.type === "floor_plan" ? (
                <img src={a.fileUrl} alt={a.caption || ""} className="w-full h-full object-cover" />
              ) : a.externalUrl ? (
                <a
                  href={a.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs px-3 py-1.5 rounded border border-[var(--rule)] hover:border-[var(--ink)]"
                >
                  Open ↗
                </a>
              ) : (
                <a href={a.fileUrl} target="_blank" rel="noreferrer" className="text-3xl opacity-50">
                  ▶
                </a>
              )}
            </div>
            <div className="p-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <Badge tone="neutral">{TYPES.find((t) => t.value === a.type)?.label || a.type}</Badge>
                {a.approvedAt ? (
                  <Badge tone="olive">Approved</Badge>
                ) : (
                  <Badge tone="clay">Pending</Badge>
                )}
              </div>
              {a.caption && <p className="text-xs text-[var(--ink-soft)]/80">{a.caption}</p>}
              <div className="text-[10px] text-[var(--ink-soft)]/50 mt-1">Added {formatDate(a.createdAt)}</div>
              <div className="flex gap-2 mt-2">
                {!a.approvedAt && user?.role === "seller" && (
                  <Button size="sm" onClick={() => approveMut.mutate(a.id)}>
                    Approve
                  </Button>
                )}
                {user?.role === "agent" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (confirm("Delete this asset?")) deleteMut.mutate(a.id);
                    }}
                  >
                    Delete
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function UploadDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ type: "photo", caption: "", externalUrl: "" });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file && !form.externalUrl) {
      toast({ message: "Choose a file or paste an external URL.", variant: "error" });
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (file) fd.append("file", file);
      fd.append("type", form.type);
      if (form.caption) fd.append("caption", form.caption);
      if (form.externalUrl) fd.append("externalUrl", form.externalUrl);
      await apiUpload(`/api/listings/${listingId}/marketing`, fd);
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/marketing`] });
      toast({ message: "Uploaded.", variant: "success" });
      setOpen(false);
      setForm({ type: "photo", caption: "", externalUrl: "" });
    } catch (err: any) {
      toast({ message: err.message || "Upload failed", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Add asset</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add marketing asset</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <Field label="Type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Upload a file (optional)">
            <input ref={fileRef} type="file" accept="image/*,video/*,application/pdf" className="block w-full text-sm" />
          </Field>
          <Field
            label="OR external URL"
            hint="For Matterport, YouTube embeds, etc."
          >
            <Input
              type="url"
              value={form.externalUrl}
              onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
              placeholder="https://my.matterport.com/show/?m=…"
            />
          </Field>
          <Field label="Caption (optional)">
            <Input value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
