import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardBody, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, parseCurrencyToCents, formatCurrency } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

const STATUSES = [
  { value: "pre_listing", label: "Pre-listing" },
  { value: "coming_soon", label: "Coming soon" },
  { value: "active", label: "Active" },
  { value: "under_contract", label: "Under contract" },
  { value: "pending", label: "Pending" },
  { value: "closed", label: "Closed" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "expired", label: "Expired" },
];

function toDateInput(v: any): string {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export default function Settings({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: detail } = useQuery<any>({
    queryKey: ["/api/listings", listingId],
    queryFn: () => apiGet(`/api/listings/${listingId}`),
  });

  const [form, setForm] = useState<any>(null);

  useEffect(() => {
    if (detail?.listing) {
      setForm({
        ...detail.listing,
        listPriceDisplay: detail.listing.listPrice ? formatCurrency(detail.listing.listPrice) : "",
        mortgagePayoffDisplay: detail.listing.mortgagePayoff ? formatCurrency(detail.listing.mortgagePayoff) : "",
        hoaDuesDisplay: detail.listing.hoaDues ? formatCurrency(detail.listing.hoaDues) : "",
      });
    }
  }, [detail]);

  const save = useMutation({
    mutationFn: (payload: any) => apiPatch(`/api/listings/${listingId}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/listings", listingId] });
      toast({ message: "Saved.", variant: "success" });
    },
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  if (!form) return <div className="text-sm text-[var(--ink-soft)]/60">Loading…</div>;

  function set(k: string, v: any) {
    setForm((f: any) => ({ ...f, [k]: v }));
  }

  function handleSave() {
    if (user?.role !== "agent") return;
    const payload: any = {
      address1: form.address1,
      address2: form.address2,
      city: form.city,
      state: form.state,
      zip: form.zip,
      status: form.status,
      mlsNumber: form.mlsNumber,
      beds: form.beds ? Number(form.beds) : null,
      baths: form.baths ? Number(form.baths) : null,
      sqft: form.sqft ? Number(form.sqft) : null,
      lotSize: form.lotSize,
      yearBuilt: form.yearBuilt ? Number(form.yearBuilt) : null,
      propertyType: form.propertyType,
      zillowUrl: form.zillowUrl || null,
      redfinUrl: form.redfinUrl || null,
      realtorUrl: form.realtorUrl || null,
      mlsUrl: form.mlsUrl || null,
      hoaName: form.hoaName,
      notes: form.notes,
      coverPhotoUrl: form.coverPhotoUrl,
      listPrice: form.listPriceDisplay ? parseCurrencyToCents(form.listPriceDisplay) : null,
      mortgagePayoff: form.mortgagePayoffDisplay ? parseCurrencyToCents(form.mortgagePayoffDisplay) : null,
      hoaDues: form.hoaDuesDisplay ? parseCurrencyToCents(form.hoaDuesDisplay) : null,
      effectiveDate: form.effectiveDate ? new Date(form.effectiveDate).toISOString() : null,
      inspectionEndDate: form.inspectionEndDate ? new Date(form.inspectionEndDate).toISOString() : null,
      appraisalDueDate: form.appraisalDueDate ? new Date(form.appraisalDueDate).toISOString() : null,
      loanContingencyDate: form.loanContingencyDate ? new Date(form.loanContingencyDate).toISOString() : null,
      titleCommitmentDate: form.titleCommitmentDate ? new Date(form.titleCommitmentDate).toISOString() : null,
      closingDate: form.closingDate ? new Date(form.closingDate).toISOString() : null,
    };
    save.mutate(payload);
  }

  const readonly = user?.role !== "agent";

  return (
    <div className="space-y-5">
      <div>
        <h2 className="display text-2xl font-medium">Settings</h2>
        <p className="text-sm text-[var(--ink-soft)]/70">
          {readonly ? "Listing details." : "Edit listing details, status, and key transaction dates."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status & price</CardTitle>
        </CardHeader>
        <CardBody className="grid sm:grid-cols-2 gap-3">
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value)} disabled={readonly}>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="MLS #">
            <Input value={form.mlsNumber || ""} onChange={(e) => set("mlsNumber", e.target.value)} disabled={readonly} />
          </Field>
          <Field label="List price">
            <Input
              value={form.listPriceDisplay}
              onChange={(e) => set("listPriceDisplay", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Mortgage payoff">
            <Input
              value={form.mortgagePayoffDisplay}
              onChange={(e) => set("mortgagePayoffDisplay", e.target.value)}
              disabled={readonly}
            />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Address</CardTitle>
        </CardHeader>
        <CardBody className="space-y-3">
          <Field label="Street">
            <Input value={form.address1 || ""} onChange={(e) => set("address1", e.target.value)} disabled={readonly} />
          </Field>
          <div className="grid grid-cols-6 gap-3">
            <Field label="City" className="col-span-3">
              <Input value={form.city || ""} onChange={(e) => set("city", e.target.value)} disabled={readonly} />
            </Field>
            <Field label="State" className="col-span-1">
              <Input
                value={form.state || ""}
                onChange={(e) => set("state", e.target.value.toUpperCase())}
                maxLength={2}
                disabled={readonly}
              />
            </Field>
            <Field label="ZIP" className="col-span-2">
              <Input value={form.zip || ""} onChange={(e) => set("zip", e.target.value)} disabled={readonly} />
            </Field>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Property</CardTitle>
        </CardHeader>
        <CardBody className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field label="Beds">
            <Input
              type="number"
              value={form.beds ?? ""}
              onChange={(e) => set("beds", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Baths">
            <Input
              type="number"
              step="0.5"
              value={form.baths ?? ""}
              onChange={(e) => set("baths", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Sqft">
            <Input
              type="number"
              value={form.sqft ?? ""}
              onChange={(e) => set("sqft", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Year built">
            <Input
              type="number"
              value={form.yearBuilt ?? ""}
              onChange={(e) => set("yearBuilt", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Lot size">
            <Input
              value={form.lotSize || ""}
              onChange={(e) => set("lotSize", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Property type">
            <Input
              value={form.propertyType || ""}
              onChange={(e) => set("propertyType", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="HOA name">
            <Input
              value={form.hoaName || ""}
              onChange={(e) => set("hoaName", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="HOA dues / mo">
            <Input
              value={form.hoaDuesDisplay}
              onChange={(e) => set("hoaDuesDisplay", e.target.value)}
              disabled={readonly}
            />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Syndication links</CardTitle>
        </CardHeader>
        <CardBody className="space-y-3">
          <Field label="Zillow URL">
            <Input
              value={form.zillowUrl || ""}
              onChange={(e) => set("zillowUrl", e.target.value)}
              disabled={readonly}
              placeholder="https://www.zillow.com/…"
            />
          </Field>
          <Field label="Redfin URL">
            <Input
              value={form.redfinUrl || ""}
              onChange={(e) => set("redfinUrl", e.target.value)}
              disabled={readonly}
              placeholder="https://www.redfin.com/…"
            />
          </Field>
          <Field label="Realtor.com URL">
            <Input
              value={form.realtorUrl || ""}
              onChange={(e) => set("realtorUrl", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="MLS link">
            <Input value={form.mlsUrl || ""} onChange={(e) => set("mlsUrl", e.target.value)} disabled={readonly} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Key transaction dates</CardTitle>
        </CardHeader>
        <CardBody className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Field label="Effective date">
            <Input
              type="date"
              value={toDateInput(form.effectiveDate)}
              onChange={(e) => set("effectiveDate", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Inspection ends">
            <Input
              type="date"
              value={toDateInput(form.inspectionEndDate)}
              onChange={(e) => set("inspectionEndDate", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Appraisal due">
            <Input
              type="date"
              value={toDateInput(form.appraisalDueDate)}
              onChange={(e) => set("appraisalDueDate", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Loan contingency">
            <Input
              type="date"
              value={toDateInput(form.loanContingencyDate)}
              onChange={(e) => set("loanContingencyDate", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Title commitment">
            <Input
              type="date"
              value={toDateInput(form.titleCommitmentDate)}
              onChange={(e) => set("titleCommitmentDate", e.target.value)}
              disabled={readonly}
            />
          </Field>
          <Field label="Closing date">
            <Input
              type="date"
              value={toDateInput(form.closingDate)}
              onChange={(e) => set("closingDate", e.target.value)}
              disabled={readonly}
            />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Listing notes</CardTitle>
        </CardHeader>
        <CardBody>
          <Textarea
            rows={4}
            value={form.notes || ""}
            onChange={(e) => set("notes", e.target.value)}
            disabled={readonly}
            placeholder="Description, strategy notes, anything you want here."
          />
        </CardBody>
      </Card>

      {!readonly && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sellers</CardTitle>
          </CardHeader>
          <CardBody className="space-y-3">
            {detail?.sellers?.map((s: any) => (
              <div key={s.id} className="flex justify-between items-center">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-[var(--ink-soft)]/70">{s.email}</div>
                </div>
                <Badge tone="olive">Active</Badge>
              </div>
            ))}
            {detail?.pendingInvites?.map((i: any) => (
              <div key={i.id} className="flex justify-between items-center">
                <div>
                  <div className="font-medium">{i.name}</div>
                  <div className="text-xs text-[var(--ink-soft)]/70">{i.email}</div>
                </div>
                <Badge tone="clay">Pending invite</Badge>
              </div>
            ))}
            <InviteSellerDialog listingId={listingId} />
          </CardBody>
        </Card>
      )}

      {!readonly && (
        <div className="flex justify-end gap-2 sticky bottom-4 py-4">
          <Button onClick={handleSave} size="lg">
            Save changes
          </Button>
        </div>
      )}
    </div>
  );
}

// Quick local Badge import that lives here for the seller list
import { Badge } from "@/components/ui/badge";

function InviteSellerDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: "", name: "" });
  const send = useMutation({
    mutationFn: () => apiPost(`/api/listings/${listingId}/invite`, form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/listings", listingId] });
      toast({ message: "Invite sent.", variant: "success" });
      setOpen(false);
      setForm({ email: "", name: "" });
    },
    onError: (err: any) => toast({ message: err.message, variant: "error" }),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          + Invite seller
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite seller</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
          className="space-y-3"
        >
          <Field label="Seller name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="Email" hint="They'll get a link to set a password and join the portal.">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit">Send invite</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
