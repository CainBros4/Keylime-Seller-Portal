import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardBody, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { formatBytes, formatDate, relativeTime } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

const CATEGORIES: { value: string; label: string }[] = [
  { value: "listing_agreement", label: "Listing agreement" },
  { value: "seller_disclosure", label: "Seller's disclosure" },
  { value: "lead_paint", label: "Lead-based paint disclosure" },
  { value: "hoa", label: "HOA / estoppel" },
  { value: "mortgage_payoff", label: "Mortgage payoff letter" },
  { value: "title", label: "Title docs" },
  { value: "survey", label: "Survey" },
  { value: "permits", label: "Permits" },
  { value: "inspection_report", label: "Inspection report" },
  { value: "offer", label: "Offer" },
  { value: "contract", label: "Purchase contract" },
  { value: "addendum", label: "Addendum" },
  { value: "counter_offer", label: "Counter offer" },
  { value: "repair_request", label: "Repair request" },
  { value: "repair_addendum", label: "Repair addendum" },
  { value: "closing_disclosure", label: "Closing disclosure (CD)" },
  { value: "wire_instructions", label: "Wire instructions" },
  { value: "marketing", label: "Marketing material" },
  { value: "photos", label: "Photos" },
  { value: "other", label: "Other" },
];

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]));

export default function Documents({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: docs, isLoading } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/documents`],
    queryFn: () => apiGet(`/api/listings/${listingId}/documents`),
  });

  const { data: inbound } = useQuery<{ address: string }>({
    queryKey: [`/api/listings/${listingId}/inbound-email`],
    queryFn: () => apiGet(`/api/listings/${listingId}/inbound-email`),
  });

  const signMutation = useMutation({
    mutationFn: (docId: string) => apiPost(`/api/documents/${docId}/sign`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/documents`] });
      toast({ message: "Signed.", variant: "success" });
    },
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (docId: string) => apiDelete(`/api/documents/${docId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/documents`] });
      toast({ message: "Document deleted.", variant: "success" });
    },
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  // group by category
  const grouped = (docs || []).reduce<Record<string, any[]>>((acc, d) => {
    (acc[d.category] = acc[d.category] || []).push(d);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="display text-2xl font-medium">Documents</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">Every paper trail, in one place.</p>
        </div>
        <UploadDialog listingId={listingId} />
      </div>

      {inbound && user?.role === "agent" && <InboundEmailCard address={inbound.address} />}

      {isLoading && <p className="text-sm text-[var(--ink-soft)]/60">Loading…</p>}
      {docs && docs.length === 0 && (
        <Card>
          <CardBody className="text-center py-10">
            <div className="display text-xl mb-1">Nothing here yet</div>
            <p className="text-sm text-[var(--ink-soft)]/70">Upload your first document above.</p>
          </CardBody>
        </Card>
      )}

      {Object.keys(grouped)
        .sort((a, b) => CATEGORIES.findIndex((c) => c.value === a) - CATEGORIES.findIndex((c) => c.value === b))
        .map((cat) => (
          <Card key={cat}>
            <CardHeader>
              <CardTitle className="text-base">{CATEGORY_LABEL[cat] || cat}</CardTitle>
            </CardHeader>
            <div>
              {grouped[cat].map((d: any) => (
                <DocRow
                  key={d.id}
                  doc={d}
                  user={user!}
                  onSign={() => signMutation.mutate(d.id)}
                  onDelete={() => {
                    if (confirm(`Delete "${d.title}"?`)) deleteMutation.mutate(d.id);
                  }}
                />
              ))}
            </div>
          </Card>
        ))}
    </div>
  );
}

function DocRow({
  doc,
  user,
  onSign,
  onDelete,
}: {
  doc: any;
  user: any;
  onSign: () => void;
  onDelete: () => void;
}) {
  const needsMySig =
    (user.role === "seller" && doc.needsSellerSig && !doc.sellerSignedAt) ||
    (user.role === "agent" && doc.needsAgentSig && !doc.agentSignedAt);

  return (
    <div className="px-6 py-4 border-t border-[var(--rule)] first:border-t-0 flex flex-wrap items-start gap-3">
      <div className="flex-1 min-w-[200px]">
        <a
          href={doc.fileUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium hover:text-[var(--clay)] transition"
          onClick={() => fetch(`/api/documents/${doc.id}/view`, { method: "POST", credentials: "include" })}
        >
          {doc.title}
        </a>
        <div className="text-xs text-[var(--ink-soft)]/60 mt-0.5 flex items-center gap-2 flex-wrap">
          <span>{doc.fileName}</span>
          {doc.fileSize && <span>· {formatBytes(doc.fileSize)}</span>}
          <span>· uploaded by {doc.uploaderName}</span>
          <span>· {relativeTime(doc.createdAt)}</span>
        </div>
        {doc.notes && <p className="text-xs text-[var(--ink-soft)]/70 mt-1.5">{doc.notes}</p>}
      </div>

      <div className="flex flex-col items-end gap-1.5">
        <div className="flex gap-1.5">
          {doc.needsSellerSig &&
            (doc.sellerSignedAt ? (
              <Badge tone="olive">Seller signed {formatDate(doc.sellerSignedAt)}</Badge>
            ) : (
              <Badge tone="clay">Awaiting seller</Badge>
            ))}
          {doc.needsAgentSig &&
            (doc.agentSignedAt ? (
              <Badge tone="olive">Agent signed</Badge>
            ) : (
              <Badge tone="clay">Awaiting agent</Badge>
            ))}
        </div>
        <div className="flex gap-1.5">
          {needsMySig && (
            <Button size="sm" onClick={onSign}>
              Sign
            </Button>
          )}
          {user.role === "agent" && (
            <Button size="sm" variant="ghost" onClick={onDelete}>
              Delete
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function UploadDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "other",
    notes: "",
    needsSellerSig: false,
    needsAgentSig: false,
  });

  if (user?.role !== "agent") return null;

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      toast({ message: "Choose a file first", variant: "error" });
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (form.title) fd.append("title", form.title);
      fd.append("category", form.category);
      if (form.notes) fd.append("notes", form.notes);
      fd.append("needsSellerSig", String(form.needsSellerSig));
      fd.append("needsAgentSig", String(form.needsAgentSig));
      await apiUpload(`/api/listings/${listingId}/documents`, fd);
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/documents`] });
      toast({ message: "Uploaded.", variant: "success" });
      setOpen(false);
      setForm({ title: "", category: "other", notes: "", needsSellerSig: false, needsAgentSig: false });
    } catch (err: any) {
      toast({ message: err.message || "Upload failed", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Upload document</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <Field label="File">
            <input ref={fileRef} type="file" required className="block w-full text-sm" />
          </Field>
          <Field label="Title (optional)" hint="Defaults to the filename.">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notes (optional)">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
            />
          </Field>
          <div className="flex gap-4 text-sm pt-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.needsSellerSig}
                onChange={(e) => setForm({ ...form, needsSellerSig: e.target.checked })}
              />
              Needs seller signature
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.needsAgentSig}
                onChange={(e) => setForm({ ...form, needsAgentSig: e.target.checked })}
              />
              Needs agent signature
            </label>
          </div>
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

function InboundEmailCard({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ message: "Could not copy. Long-press the address to copy manually.", variant: "error" });
    }
  }
  return (
    <Card>
      <CardBody className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-[var(--clay)]/10 text-[var(--clay)] text-sm">
            ✉
          </span>
          <span className="display text-base font-medium">Forward signature emails here</span>
        </div>
        <p className="text-sm text-[var(--ink-soft)]/80">
          Forward any Dotloop, DocuSign, or signature-request email to the address below and the attached
          PDFs land in this listing's documents automatically.
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <code className="bg-[var(--paper-deep)] px-3 py-2 rounded text-sm font-mono break-all flex-1 min-w-[260px]">
            {address}
          </code>
          <Button size="sm" variant="ghost" onClick={copy}>
            {copied ? "Copied ✓" : "Copy"}
          </Button>
        </div>
        <p className="text-xs text-[var(--ink-soft)]/60">
          Tip: in Gmail, open the Dotloop email and pick Forward → paste this address. The first time you forward
          may take a minute; subsequent imports are near-instant.
        </p>
      </CardBody>
    </Card>
  );
}
