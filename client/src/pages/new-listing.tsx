import { useState } from "react";
import { useLocation } from "wouter";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardBody, CardFooter, CardDescription } from "@/components/ui/card";
import { apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { parseCurrencyToCents } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

export default function NewListing() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    address1: "",
    address2: "",
    city: "",
    state: "FL",
    zip: "",
    listPrice: "",
    beds: "",
    baths: "",
    sqft: "",
    propertyType: "Single Family",
    yearBuilt: "",
    hoaName: "",
    hoaDues: "",
    inviteEmail: "",
    inviteName: "",
  });

  const isAgent = user?.role === "agent";
  const otherParty = isAgent ? "seller" : "agent";
  const OtherParty = otherParty[0].toUpperCase() + otherParty.slice(1);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: any = {
        address1: form.address1,
        address2: form.address2 || undefined,
        city: form.city,
        state: form.state.toUpperCase(),
        zip: form.zip,
        listPrice: form.listPrice ? parseCurrencyToCents(form.listPrice) : null,
        beds: form.beds ? parseInt(form.beds, 10) : null,
        baths: form.baths ? parseFloat(form.baths) : null,
        sqft: form.sqft ? parseInt(form.sqft, 10) : null,
        propertyType: form.propertyType || undefined,
        yearBuilt: form.yearBuilt ? parseInt(form.yearBuilt, 10) : null,
        hoaName: form.hoaName || undefined,
        hoaDues: form.hoaDues ? parseCurrencyToCents(form.hoaDues) : null,
      };
      if (form.inviteEmail && form.inviteName) {
        payload.inviteEmail = form.inviteEmail;
        payload.inviteName = form.inviteName;
      }
      const result = await apiPost("/api/listings", payload);
      toast({ message: "Listing created.", variant: "success" });
      setLocation(`/listings/${result.id}/overview`);
    } catch (err: any) {
      toast({ message: err.message || "Could not create listing", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <div className="label-meta">New listing</div>
          <h1 className="display text-4xl font-medium tracking-tight mt-1">Start a new listing</h1>
          <p className="text-sm text-[var(--ink-soft)]/70 mt-2">
            We'll seed your timeline with the full Florida pre-listing → closing milestones. You can{" "}
            {isAgent ? "invite the seller" : "invite your agent"} now or anytime from settings.
          </p>
        </div>

        <Card>
          <form onSubmit={handle}>
            <CardHeader>
              <CardTitle>Property</CardTitle>
              <CardDescription>The address. Everything else can wait.</CardDescription>
            </CardHeader>
            <CardBody className="space-y-4">
              <Field label="Street address">
                <Input value={form.address1} onChange={(e) => set("address1", e.target.value)} required />
              </Field>
              <Field label="Unit / suite (optional)">
                <Input value={form.address2} onChange={(e) => set("address2", e.target.value)} />
              </Field>
              <div className="grid grid-cols-6 gap-3">
                <Field label="City" className="col-span-3">
                  <Input value={form.city} onChange={(e) => set("city", e.target.value)} required />
                </Field>
                <Field label="State" className="col-span-1">
                  <Input
                    value={form.state}
                    onChange={(e) => set("state", e.target.value.toUpperCase())}
                    maxLength={2}
                    required
                  />
                </Field>
                <Field label="ZIP" className="col-span-2">
                  <Input value={form.zip} onChange={(e) => set("zip", e.target.value)} required />
                </Field>
              </div>

              <div className="divider-rule my-2" />

              <Field label="List price (optional)" hint="You can set it later from the listing page.">
                <Input
                  placeholder="$849,000"
                  value={form.listPrice}
                  onChange={(e) => set("listPrice", e.target.value)}
                />
              </Field>

              <div className="grid grid-cols-4 gap-3">
                <Field label="Beds">
                  <Input type="number" value={form.beds} onChange={(e) => set("beds", e.target.value)} />
                </Field>
                <Field label="Baths">
                  <Input
                    type="number"
                    step="0.5"
                    value={form.baths}
                    onChange={(e) => set("baths", e.target.value)}
                  />
                </Field>
                <Field label="Sqft">
                  <Input type="number" value={form.sqft} onChange={(e) => set("sqft", e.target.value)} />
                </Field>
                <Field label="Year built">
                  <Input
                    type="number"
                    value={form.yearBuilt}
                    onChange={(e) => set("yearBuilt", e.target.value)}
                  />
                </Field>
              </div>

              <Field label="Property type">
                <Select value={form.propertyType} onChange={(e) => set("propertyType", e.target.value)}>
                  <option>Single Family</option>
                  <option>Condo</option>
                  <option>Townhouse</option>
                  <option>Multi-Family</option>
                  <option>Land</option>
                  <option>Other</option>
                </Select>
              </Field>

              <div className="divider-rule my-2" />

              <div className="grid grid-cols-2 gap-3">
                <Field label="HOA name (if any)">
                  <Input value={form.hoaName} onChange={(e) => set("hoaName", e.target.value)} />
                </Field>
                <Field label="HOA dues / mo">
                  <Input
                    placeholder="$0"
                    value={form.hoaDues}
                    onChange={(e) => set("hoaDues", e.target.value)}
                  />
                </Field>
              </div>
            </CardBody>

            <CardHeader className="border-t border-[var(--rule)] mt-4">
              <CardTitle>Share with your {otherParty} (optional)</CardTitle>
              <CardDescription>
                We'll email them a link to join this portal. They'll set their password on arrival.
              </CardDescription>
            </CardHeader>
            <CardBody className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label={`${OtherParty} name`}>
                  <Input
                    value={form.inviteName}
                    onChange={(e) => set("inviteName", e.target.value)}
                    placeholder={isAgent ? "Avery Holloway" : "Jordan Mercer"}
                  />
                </Field>
                <Field label={`${OtherParty} email`}>
                  <Input
                    type="email"
                    value={form.inviteEmail}
                    onChange={(e) => set("inviteEmail", e.target.value)}
                    placeholder={isAgent ? "seller@example.com" : "agent@example.com"}
                  />
                </Field>
              </div>
              <p className="text-xs text-[var(--ink-soft)]/60">
                {isAgent
                  ? "Leave blank if you'd rather invite later."
                  : "Your agent will become the listing's primary owner once they accept."}
              </p>
            </CardBody>

            <CardFooter className="flex justify-between">
              <Button type="button" variant="ghost" onClick={() => setLocation("/dashboard")}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving…" : "Create listing"}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
