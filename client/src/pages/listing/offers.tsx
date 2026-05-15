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
import { formatCurrency, formatDate, parseCurrencyToCents } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

const STATUS_TONES: Record<string, "olive" | "clay" | "rust" | "neutral" | "ink"> = {
  received: "clay",
  countered: "clay",
  accepted: "olive",
  rejected: "rust",
  expired: "neutral",
  withdrawn: "neutral",
};

export default function Offers({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: offers } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/offers`],
    queryFn: () => apiGet(`/api/listings/${listingId}/offers`),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiPatch(`/api/offers/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/offers`] }),
  });

  const del = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/offers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/offers`] }),
  });

  const sortedOffers = (offers || []).slice().sort((a, b) => b.offerAmount - a.offerAmount);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="display text-2xl font-medium">Offers</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">All offers, side by side. Compare and respond.</p>
        </div>
        {user?.role === "agent" && <NewOfferDialog listingId={listingId} />}
      </div>

      {(!offers || offers.length === 0) && (
        <Card>
          <CardBody className="text-center py-10">
            <div className="display text-lg mb-1">No offers yet</div>
            <p className="text-sm text-[var(--ink-soft)]/70">When offers come in, they'll be sorted here.</p>
          </CardBody>
        </Card>
      )}

      {sortedOffers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Side-by-side</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--ink-soft)]/60">
                  <th className="px-6 py-3">Buyer</th>
                  <th className="px-3 py-3 text-right">Price</th>
                  <th className="px-3 py-3">Financing</th>
                  <th className="px-3 py-3 text-right">EMD</th>
                  <th className="px-3 py-3">Closing</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {sortedOffers.map((o) => (
                  <tr key={o.id} className="border-t border-[var(--rule)]">
                    <td className="px-6 py-3">
                      <div className="font-medium">{o.buyerName}</div>
                      {o.buyerAgentName && (
                        <div className="text-xs text-[var(--ink-soft)]/60">{o.buyerAgentName}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-medium">{formatCurrency(o.offerAmount)}</td>
                    <td className="px-3 py-3 capitalize">{o.financing}</td>
                    <td className="px-3 py-3 text-right">{o.earnestMoney ? formatCurrency(o.earnestMoney) : "—"}</td>
                    <td className="px-3 py-3">{formatDate(o.closingDate)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={STATUS_TONES[o.status] || "neutral"}>{o.status}</Badge>
                    </td>
                    <td className="px-6 py-3 text-right">
                      {user?.role === "agent" && (
                        <div className="flex gap-1 justify-end">
                          <Select
                            value={o.status}
                            onChange={(e) => updateStatus.mutate({ id: o.id, status: e.target.value })}
                            className="text-xs py-1 h-8 w-auto"
                          >
                            <option value="received">received</option>
                            <option value="countered">countered</option>
                            <option value="accepted">accepted</option>
                            <option value="rejected">rejected</option>
                            <option value="expired">expired</option>
                            <option value="withdrawn">withdrawn</option>
                          </Select>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (confirm(`Delete offer from ${o.buyerName}?`)) del.mutate(o.id);
                            }}
                          >
                            ×
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Per-offer detail */}
      {sortedOffers.map((o) => (
        <Card key={`d-${o.id}`}>
          <CardHeader className="flex items-baseline justify-between flex-wrap gap-2">
            <CardTitle className="text-base">
              {o.buyerName} · {formatCurrency(o.offerAmount)}
            </CardTitle>
            <Badge tone={STATUS_TONES[o.status] || "neutral"}>{o.status}</Badge>
          </CardHeader>
          <CardBody className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
            <Stat label="Earnest money" value={o.earnestMoney ? formatCurrency(o.earnestMoney) : "—"} />
            <Stat label="Down payment" value={o.downPayment ? formatCurrency(o.downPayment) : "—"} />
            <Stat label="Financing" value={<span className="capitalize">{o.financing}</span>} />
            <Stat label="Inspection period" value={o.inspectionPeriodDays ? `${o.inspectionPeriodDays}d` : "—"} />
            <Stat
              label="Financing contingency"
              value={o.financingContingencyDays ? `${o.financingContingencyDays}d` : "—"}
            />
            <Stat label="Appraisal contingency" value={o.appraisalContingency ? "Yes" : "Waived"} />
            <Stat label="Closing date" value={formatDate(o.closingDate)} />
            <Stat label="Occupancy" value={o.preferredOccupancy || "—"} />
            <Stat
              label="Seller concessions"
              value={o.sellerConcessions ? formatCurrency(o.sellerConcessions) : "—"}
            />
          </CardBody>
          {o.notes && (
            <CardBody className="border-t border-[var(--rule)] pt-3">
              <div className="label-meta mb-1">Notes</div>
              <p className="text-sm text-[var(--ink-soft)] whitespace-pre-wrap">{o.notes}</p>
            </CardBody>
          )}
        </Card>
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <div className="label-meta">{label}</div>
      <div className="mt-0.5">{value}</div>
    </div>
  );
}

function NewOfferDialog({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    buyerName: "",
    buyerAgentName: "",
    buyerAgentBrokerage: "",
    buyerAgentPhone: "",
    buyerAgentEmail: "",
    offerAmount: "",
    financing: "conventional",
    earnestMoney: "",
    downPayment: "",
    inspectionPeriodDays: "",
    financingContingencyDays: "",
    appraisalContingency: true,
    closingDate: "",
    preferredOccupancy: "",
    sellerConcessions: "",
    notes: "",
  });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost(`/api/listings/${listingId}/offers`, {
        buyerName: form.buyerName,
        buyerAgentName: form.buyerAgentName || undefined,
        buyerAgentBrokerage: form.buyerAgentBrokerage || undefined,
        buyerAgentPhone: form.buyerAgentPhone || undefined,
        buyerAgentEmail: form.buyerAgentEmail || undefined,
        offerAmount: parseCurrencyToCents(form.offerAmount),
        financing: form.financing,
        earnestMoney: form.earnestMoney ? parseCurrencyToCents(form.earnestMoney) : undefined,
        downPayment: form.downPayment ? parseCurrencyToCents(form.downPayment) : undefined,
        inspectionPeriodDays: form.inspectionPeriodDays ? Number(form.inspectionPeriodDays) : undefined,
        financingContingencyDays: form.financingContingencyDays ? Number(form.financingContingencyDays) : undefined,
        appraisalContingency: form.appraisalContingency,
        closingDate: form.closingDate ? new Date(form.closingDate).toISOString() : undefined,
        preferredOccupancy: form.preferredOccupancy || undefined,
        sellerConcessions: form.sellerConcessions ? parseCurrencyToCents(form.sellerConcessions) : undefined,
        notes: form.notes || undefined,
      });
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/offers`] });
      setOpen(false);
    } catch (err: any) {
      toast({ message: err.message, variant: "error" });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Log offer</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Log offer</DialogTitle>
        </DialogHeader>
        <form onSubmit={handle} className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Buyer name">
              <Input value={form.buyerName} onChange={(e) => setForm({ ...form, buyerName: e.target.value })} required />
            </Field>
            <Field label="Offer amount">
              <Input
                placeholder="$849,000"
                value={form.offerAmount}
                onChange={(e) => setForm({ ...form, offerAmount: e.target.value })}
                required
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Buyer agent">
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
          </div>
          <Field label="Financing">
            <Select value={form.financing} onChange={(e) => setForm({ ...form, financing: e.target.value })}>
              <option value="cash">Cash</option>
              <option value="conventional">Conventional</option>
              <option value="fha">FHA</option>
              <option value="va">VA</option>
              <option value="usda">USDA</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Earnest money">
              <Input
                placeholder="$10,000"
                value={form.earnestMoney}
                onChange={(e) => setForm({ ...form, earnestMoney: e.target.value })}
              />
            </Field>
            <Field label="Down payment">
              <Input
                placeholder="$170,000"
                value={form.downPayment}
                onChange={(e) => setForm({ ...form, downPayment: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Inspection (days)">
              <Input
                type="number"
                value={form.inspectionPeriodDays}
                onChange={(e) => setForm({ ...form, inspectionPeriodDays: e.target.value })}
              />
            </Field>
            <Field label="Financing (days)">
              <Input
                type="number"
                value={form.financingContingencyDays}
                onChange={(e) => setForm({ ...form, financingContingencyDays: e.target.value })}
              />
            </Field>
            <Field label="Closing date">
              <Input
                type="date"
                value={form.closingDate}
                onChange={(e) => setForm({ ...form, closingDate: e.target.value })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.appraisalContingency}
              onChange={(e) => setForm({ ...form, appraisalContingency: e.target.checked })}
            />
            Appraisal contingency
          </label>
          <Field label="Seller concessions">
            <Input
              placeholder="$0"
              value={form.sellerConcessions}
              onChange={(e) => setForm({ ...form, sellerConcessions: e.target.value })}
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
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
