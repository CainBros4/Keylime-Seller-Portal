import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout";
import { Card, CardBody } from "@/components/ui/card";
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
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { toast } from "@/components/ui/toaster";
import { VENDOR_ROLES, ROLE_LABEL } from "./listing/vendors";

export default function Rolodex() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  // Redirect non-agents
  if (user && user.role !== "agent") {
    setLocation("/dashboard");
    return null;
  }

  const { data: rolodex, isLoading } = useQuery<any[]>({
    queryKey: ["/api/vendors/rolodex"],
    queryFn: () => apiGet("/api/vendors/rolodex"),
  });

  const del = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/vendors/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/vendors/rolodex"] }),
  });

  const filtered = useMemo(() => {
    if (!rolodex) return [];
    const q = search.toLowerCase();
    return rolodex.filter((v) => {
      if (roleFilter && v.role !== roleFilter) return false;
      if (!q) return true;
      return (
        v.companyName?.toLowerCase().includes(q) ||
        v.contactName?.toLowerCase().includes(q) ||
        v.email?.toLowerCase().includes(q) ||
        v.phone?.includes(q)
      );
    });
  }, [rolodex, search, roleFilter]);

  // Group by role
  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const v of filtered) {
      (map[v.role] = map[v.role] || []).push(v);
    }
    return map;
  }, [filtered]);

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-5">
        <div className="flex items-end justify-between flex-wrap gap-3">
          <div>
            <h1 className="display text-3xl font-medium">Vendor rolodex</h1>
            <p className="text-sm text-[var(--ink-soft)]/70 mt-1">
              Your trusted bench — photographers, stagers, inspectors, title companies. Add them once, reuse on every
              listing.
            </p>
          </div>
          <NewRolodexDialog />
        </div>

        <div className="flex gap-2 flex-wrap">
          <Input
            placeholder="Search by company, contact, email, phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[260px]"
          />
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-auto">
            <option value="">All roles</option>
            {VENDOR_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        </div>

        {isLoading && <p className="text-sm text-[var(--ink-soft)]/60">Loading…</p>}

        {rolodex && rolodex.length === 0 && (
          <Card>
            <CardBody className="text-center py-14">
              <div className="display text-xl mb-1">Your rolodex is empty</div>
              <p className="text-sm text-[var(--ink-soft)]/70">
                Add a vendor above to start building your trusted bench.
              </p>
            </CardBody>
          </Card>
        )}

        {Object.keys(grouped)
          .sort((a, b) => VENDOR_ROLES.findIndex((r) => r.value === a) - VENDOR_ROLES.findIndex((r) => r.value === b))
          .map((role) => (
            <section key={role}>
              <div className="flex items-baseline justify-between mb-2">
                <h2 className="display text-lg font-medium">{ROLE_LABEL[role] || role}</h2>
                <Badge tone="neutral">{grouped[role].length}</Badge>
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                {grouped[role].map((v) => (
                  <RolodexCard
                    key={v.id}
                    vendor={v}
                    onDelete={() => {
                      if (confirm(`Remove ${v.companyName}?`)) del.mutate(v.id);
                    }}
                  />
                ))}
              </div>
            </section>
          ))}
      </div>
    </AppShell>
  );
}

function RolodexCard({ vendor, onDelete }: { vendor: any; onDelete: () => void }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  return (
    <Card>
      <CardBody className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="display text-lg font-semibold">{vendor.companyName}</div>
            {vendor.contactName && <div className="text-sm text-[var(--ink-soft)]">{vendor.contactName}</div>}
          </div>
        </div>
        <div className="text-xs text-[var(--ink-soft)]/70 space-y-0.5">
          {vendor.phone && (
            <div>
              <a href={`tel:${vendor.phone}`} className="hover:underline">
                {vendor.phone}
              </a>
            </div>
          )}
          {vendor.email && (
            <div>
              <a href={`mailto:${vendor.email}`} className="hover:underline">
                {vendor.email}
              </a>
            </div>
          )}
          {vendor.website && (
            <div>
              <a href={vendor.website} target="_blank" rel="noreferrer" className="hover:underline">
                {vendor.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
            </div>
          )}
        </div>
        {vendor.notes && (
          <p className="text-xs text-[var(--ink-soft)] italic border-l-2 border-[var(--rule)] pl-2 mt-2">
            {vendor.notes}
          </p>
        )}
        <div className="flex justify-end gap-1 pt-2">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </CardBody>
      {editing && (
        <EditRolodexDialog
          vendor={vendor}
          onClose={() => setEditing(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["/api/vendors/rolodex"] })}
        />
      )}
    </Card>
  );
}

function NewRolodexDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    role: "photographer",
    companyName: "",
    contactName: "",
    phone: "",
    email: "",
    website: "",
    notes: "",
  });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost("/api/vendors/rolodex", form);
      qc.invalidateQueries({ queryKey: ["/api/vendors/rolodex"] });
      setOpen(false);
      setForm({
        role: "photographer",
        companyName: "",
        contactName: "",
        phone: "",
        email: "",
        website: "",
        notes: "",
      });
      toast({ message: "Saved to rolodex.", variant: "success" });
    } catch (err: any) {
      toast({ message: err.message, variant: "error" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>+ Add to rolodex</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add vendor to rolodex</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3">
          <Field label="Role">
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {VENDOR_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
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
          <Field label="Notes">
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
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

function EditRolodexDialog({
  vendor,
  onClose,
  onSaved,
}: {
  vendor: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    role: vendor.role || "other",
    companyName: vendor.companyName || "",
    contactName: vendor.contactName || "",
    phone: vendor.phone || "",
    email: vendor.email || "",
    website: vendor.website || "",
    notes: vendor.notes || "",
  });

  const save = useMutation({
    mutationFn: () => apiPatch(`/api/vendors/${vendor.id}`, form),
    onSuccess: () => {
      onSaved();
      onClose();
      toast({ message: "Updated.", variant: "success" });
    },
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {vendor.companyName}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-3"
        >
          <Field label="Role">
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {VENDOR_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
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
          <Field label="Notes">
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" onClick={onClose}>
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
