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

export const VENDOR_ROLES = [
  { value: "photographer", label: "Photographer" },
  { value: "drone", label: "Drone" },
  { value: "matterport_3d", label: "3D / Matterport" },
  { value: "stager", label: "Stager" },
  { value: "cleaner", label: "Cleaner" },
  { value: "landscaper", label: "Landscaper" },
  { value: "painter", label: "Painter" },
  { value: "handyman", label: "Handyman" },
  { value: "pest_inspector", label: "Pest / WDO inspector" },
  { value: "home_inspector", label: "Home inspector" },
  { value: "roof_inspector", label: "Roof inspector" },
  { value: "hvac", label: "HVAC" },
  { value: "plumber", label: "Plumber" },
  { value: "electrician", label: "Electrician" },
  { value: "pool_service", label: "Pool service" },
  { value: "title_company", label: "Title company" },
  { value: "closing_attorney", label: "Closing attorney" },
  { value: "surveyor", label: "Surveyor" },
  { value: "appraiser", label: "Appraiser" },
  { value: "lender", label: "Lender" },
  { value: "home_warranty", label: "Home warranty" },
  { value: "mover", label: "Mover" },
  { value: "junk_removal", label: "Junk removal" },
  { value: "sign_install", label: "Sign install" },
  { value: "lockbox", label: "Lockbox" },
  { value: "other", label: "Other" },
];

export const ROLE_LABEL: Record<string, string> = Object.fromEntries(VENDOR_ROLES.map((r) => [r.value, r.label]));

const STATUS_TONE: Record<string, "olive" | "clay" | "rust" | "neutral"> = {
  recommended: "neutral",
  contacted: "clay",
  scheduled: "clay",
  completed: "olive",
  declined: "rust",
};

export default function Vendors({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data: vendors } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/vendors`],
    queryFn: () => apiGet(`/api/listings/${listingId}/vendors`),
  });

  const { data: rolodex } = useQuery<any[]>({
    queryKey: ["/api/vendors/rolodex"],
    queryFn: () => apiGet("/api/vendors/rolodex"),
    enabled: user?.role === "agent",
  });

  const del = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/vendors/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/vendors`] }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiPatch(`/api/vendors/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/vendors`] }),
  });

  const fromRolodex = useMutation({
    mutationFn: (rolodexId: string) =>
      apiPost(`/api/listings/${listingId}/vendors/from-rolodex/${rolodexId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/vendors`] });
      toast({ message: "Added to listing.", variant: "success" });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="display text-2xl font-medium">Team & vendors</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">
            Everyone working on this listing — photographer, stager, title, the lot.
          </p>
        </div>
        {user?.role === "agent" && (
          <div className="flex gap-2">
            {rolodex && rolodex.length > 0 && (
              <FromRolodexDialog rolodex={rolodex} onPick={(id) => fromRolodex.mutate(id)} />
            )}
            <NewVendorDialog listingId={listingId} />
          </div>
        )}
      </div>

      {(!vendors || vendors.length === 0) && (
        <Card>
          <CardBody className="text-center py-10">
            <div className="display text-lg mb-1">No team members yet</div>
            <p className="text-sm text-[var(--ink-soft)]/70">
              {user?.role === "agent"
                ? "Add vendors from your rolodex or create new ones."
                : "Your agent will add the team here."}
            </p>
          </CardBody>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-3">
        {vendors?.map((v) => (
          <Card key={v.id}>
            <CardBody className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="label-meta">{ROLE_LABEL[v.role] || v.role}</div>
                  <div className="display text-lg font-semibold mt-0.5">{v.companyName}</div>
                  {v.contactName && <div className="text-sm text-[var(--ink-soft)]">{v.contactName}</div>}
                </div>
                <Badge tone={STATUS_TONE[v.status] || "neutral"}>{v.status || "—"}</Badge>
              </div>

              <div className="text-xs text-[var(--ink-soft)]/70 space-y-0.5 pt-1">
                {v.phone && (
                  <div>
                    <a href={`tel:${v.phone}`} className="hover:underline">
                      {v.phone}
                    </a>
                  </div>
                )}
                {v.email && (
                  <div>
                    <a href={`mailto:${v.email}`} className="hover:underline">
                      {v.email}
                    </a>
                  </div>
                )}
                {v.website && (
                  <div>
                    <a href={v.website} target="_blank" rel="noreferrer" className="hover:underline">
                      {v.website}
                    </a>
                  </div>
                )}
                {v.scheduledAt && <div>Scheduled {formatDateTime(v.scheduledAt)}</div>}
              </div>

              {v.notes && (
                <p className="text-sm text-[var(--ink-soft)] mt-2 italic border-l-2 border-[var(--rule)] pl-2">
                  {v.notes}
                </p>
              )}

              {user?.role === "agent" && (
                <div className="flex justify-end gap-1 pt-2">
                  <Select
                    value={v.status || "recommended"}
                    onChange={(e) => updateStatus.mutate({ id: v.id, status: e.target.value })}
                    className="text-xs py-1 h-8 w-auto"
                  >
                    <option value="recommended">recommended</option>
                    <option value="contacted">contacted</option>
                    <option value="scheduled">scheduled</option>
                    <option value="completed">completed</option>
                    <option value="declined">declined</option>
                  </Select>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (confirm(`Remove ${v.companyName}?`)) del.mutate(v.id);
                    }}
                  >
                    ×
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}

function NewVendorDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    role: "photographer",
    companyName: "",
    contactName: "",
    phone: "",
    email: "",
    website: "",
    status: "recommended",
    scheduledAt: "",
    notes: "",
  });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost(`/api/listings/${listingId}/vendors`, {
        ...form,
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : undefined,
      });
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/vendors`] });
      setOpen(false);
      setForm({
        role: "photographer",
        companyName: "",
        contactName: "",
        phone: "",
        email: "",
        website: "",
        status: "recommended",
        scheduledAt: "",
        notes: "",
      });
    } catch (err: any) {
      toast({ message: err.message, variant: "error" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>+ Vendor</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add vendor</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role">
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {VENDOR_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="recommended">recommended</option>
                <option value="contacted">contacted</option>
                <option value="scheduled">scheduled</option>
                <option value="completed">completed</option>
                <option value="declined">declined</option>
              </Select>
            </Field>
          </div>
          <Field label="Company">
            <Input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} required />
          </Field>
          <Field label="Contact name">
            <Input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone">
              <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
          </div>
          <Field label="Website">
            <Input type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
          </Field>
          <Field label="Scheduled (optional)">
            <Input
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
            />
          </Field>
          <Field label="Notes">
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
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

function FromRolodexDialog({ rolodex, onPick }: { rolodex: any[]; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost">From rolodex</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Pull from rolodex</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto space-y-1.5 pr-1">
          {rolodex.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                onPick(v.id);
                setOpen(false);
              }}
              className="w-full text-left p-3 rounded border border-[var(--rule)] hover:border-[var(--ink)] hover:bg-[var(--paper-deep)] transition"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{v.companyName}</span>
                <span className="label-meta">{ROLE_LABEL[v.role] || v.role}</span>
              </div>
              {v.contactName && <div className="text-xs text-[var(--ink-soft)]/70">{v.contactName}</div>}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
