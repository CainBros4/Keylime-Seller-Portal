import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatCurrency, parseCurrencyToCents } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

function computeNet(n: any) {
  const sale = n.salePrice || 0;
  const commission =
    Math.round(sale * ((Number(n.commissionListPct) + Number(n.commissionBuyerPct)) / 100));
  const costs =
    commission +
    (n.mortgagePayoff || 0) +
    (n.titleInsurance || 0) +
    (n.docStamps || 0) +
    (n.hoaProrations || 0) +
    (n.taxProrations || 0) +
    (n.homeWarranty || 0) +
    (n.repairs || 0) +
    (n.sellerConcessions || 0) +
    (n.otherFees || 0);
  return { commission, costs, net: sale - costs };
}

export default function NetSheet({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: sheets } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/net-sheets`],
    queryFn: () => apiGet(`/api/listings/${listingId}/net-sheets`),
  });

  const create = useMutation({
    mutationFn: (data: any) => apiPost(`/api/listings/${listingId}/net-sheets`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/net-sheets`] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="display text-2xl font-medium">Net sheet</h2>
          <p className="text-sm text-[var(--ink-soft)]/70">
            Estimate seller proceeds. Auto-calc'd with FL doc stamps and standard owner's title insurance.
          </p>
        </div>
        {user?.role === "agent" && (
          <Button
            onClick={() => {
              const label = prompt('Scenario label (e.g., "At list price")');
              if (!label) return;
              const sp = prompt("Sale price (e.g., $849,000)");
              const cents = sp ? parseCurrencyToCents(sp) : null;
              if (!cents) return;
              create.mutate({ label, salePrice: cents });
            }}
          >
            + Scenario
          </Button>
        )}
      </div>

      {(!sheets || sheets.length === 0) && (
        <Card>
          <CardBody className="text-center py-10 text-sm text-[var(--ink-soft)]/70">No scenarios yet.</CardBody>
        </Card>
      )}

      <div className="space-y-4">
        {sheets?.map((s) => (
          <NetSheetRow key={s.id} listingId={listingId} sheet={s} />
        ))}
      </div>
    </div>
  );
}

function NetSheetRow({ listingId, sheet }: { listingId: string; sheet: any }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [draft, setDraft] = useState<any>(sheet);

  const save = useMutation({
    mutationFn: () => apiPatch(`/api/net-sheets/${sheet.id}`, draft),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/net-sheets`] });
      toast({ message: "Saved.", variant: "success" });
    },
  });

  const del = useMutation({
    mutationFn: () => apiDelete(`/api/net-sheets/${sheet.id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/net-sheets`] }),
  });

  const isAgent = user?.role === "agent";
  const { commission, costs, net } = computeNet(draft);

  function setField(k: string, v: any) {
    setDraft({ ...draft, [k]: v });
  }
  function setCents(k: string, raw: string) {
    setField(k, raw === "" ? 0 : parseCurrencyToCents(raw) || 0);
  }

  return (
    <Card>
      <CardHeader className="flex items-baseline justify-between flex-wrap gap-2">
        <CardTitle className="text-base">
          {sheet.label}
          {sheet.isPrimary && (
            <Badge tone="clay" className="ml-2">
              Primary
            </Badge>
          )}
        </CardTitle>
        {isAgent && (
          <div className="flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => save.mutate()}>
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (confirm(`Delete scenario "${sheet.label}"?`)) del.mutate();
              }}
            >
              Delete
            </Button>
          </div>
        )}
      </CardHeader>
      <CardBody>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <CentsRow label="Sale price" value={draft.salePrice} onChange={(v) => setCents("salePrice", v)} editable={isAgent} bold />
            <div className="divider-rule my-1" />
            <CentsRow
              label={`Commission — listing ${draft.commissionListPct ?? 3}%`}
              value={Math.round(draft.salePrice * (Number(draft.commissionListPct) / 100))}
              editable={false}
            />
            <CentsRow
              label={`Commission — buyer ${draft.commissionBuyerPct ?? 3}%`}
              value={Math.round(draft.salePrice * (Number(draft.commissionBuyerPct) / 100))}
              editable={false}
            />
            {isAgent && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                <Field label="List commission %">
                  <Input
                    type="number"
                    step="0.25"
                    value={draft.commissionListPct ?? 3}
                    onChange={(e) => setField("commissionListPct", Number(e.target.value))}
                  />
                </Field>
                <Field label="Buyer commission %">
                  <Input
                    type="number"
                    step="0.25"
                    value={draft.commissionBuyerPct ?? 3}
                    onChange={(e) => setField("commissionBuyerPct", Number(e.target.value))}
                  />
                </Field>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <CentsRow
              label="Doc stamps (FL: $7 / $1,000)"
              value={draft.docStamps}
              onChange={(v) => setCents("docStamps", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Owner's title insurance"
              value={draft.titleInsurance}
              onChange={(v) => setCents("titleInsurance", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Mortgage payoff"
              value={draft.mortgagePayoff}
              onChange={(v) => setCents("mortgagePayoff", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Tax prorations"
              value={draft.taxProrations}
              onChange={(v) => setCents("taxProrations", v)}
              editable={isAgent}
            />
            <CentsRow
              label="HOA prorations"
              value={draft.hoaProrations}
              onChange={(v) => setCents("hoaProrations", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Home warranty"
              value={draft.homeWarranty}
              onChange={(v) => setCents("homeWarranty", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Repairs"
              value={draft.repairs}
              onChange={(v) => setCents("repairs", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Seller concessions"
              value={draft.sellerConcessions}
              onChange={(v) => setCents("sellerConcessions", v)}
              editable={isAgent}
            />
            <CentsRow
              label="Other fees"
              value={draft.otherFees}
              onChange={(v) => setCents("otherFees", v)}
              editable={isAgent}
            />
          </div>
        </div>

        <div className="border-t border-[var(--ink)] mt-6 pt-4 flex justify-between items-baseline">
          <div className="label-meta">Estimated net to seller</div>
          <div className="display text-3xl font-semibold" style={{ color: net >= 0 ? "var(--olive)" : "var(--rust)" }}>
            {formatCurrency(net)}
          </div>
        </div>
        <div className="text-xs text-[var(--ink-soft)]/60 mt-1 text-right">
          Total costs {formatCurrency(costs)} · Total commission {formatCurrency(commission)}
        </div>
      </CardBody>
    </Card>
  );
}

function CentsRow({
  label,
  value,
  onChange,
  editable,
  bold,
}: {
  label: string;
  value: number;
  onChange?: (raw: string) => void;
  editable?: boolean;
  bold?: boolean;
}) {
  if (editable && onChange) {
    return (
      <div className="flex items-center justify-between gap-3">
        <span className={`text-sm ${bold ? "font-medium" : "text-[var(--ink-soft)]"}`}>{label}</span>
        <Input
          className="!w-32 text-right"
          defaultValue={value ? formatCurrency(value) : ""}
          onBlur={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }
  return (
    <div className="flex justify-between text-sm">
      <span className={bold ? "font-medium" : "text-[var(--ink-soft)]"}>{label}</span>
      <span className={bold ? "font-medium" : ""}>{formatCurrency(value)}</span>
    </div>
  );
}
