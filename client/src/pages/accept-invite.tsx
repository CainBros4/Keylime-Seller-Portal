import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppShell, Wordmark } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { apiGet, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { toast } from "@/components/ui/toaster";

export default function AcceptInvite() {
  const params = useParams<{ token: string }>();
  const [, setLocation] = useLocation();
  const { refresh } = useAuth();
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["/api/invites", params.token],
    queryFn: () => apiGet(`/api/invites/${params.token}`),
  });

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiPost("/api/invites/accept", {
        token: params.token,
        password,
        phone: phone || undefined,
      });
      await refresh();
      toast({ message: "Welcome aboard.", variant: "success" });
      setLocation("/dashboard");
    } catch (err: any) {
      toast({ message: err.message || "Could not accept invite", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto py-10">
        <div className="text-center mb-8">
          <Wordmark size="lg" />
        </div>

        {isLoading && <p className="text-center text-sm text-[var(--ink-soft)]/70">Looking up your invite…</p>}
        {isError && (
          <div className="card p-8 text-center">
            <h2 className="display text-xl font-semibold mb-2">Invite issue</h2>
            <p className="text-sm text-[var(--ink-soft)]/70">{(error as any)?.message || "Could not find this invite."}</p>
          </div>
        )}

        {data && (
          <form onSubmit={handle} className="card p-8 space-y-4">
            <div className="text-center mb-2">
              <div className="label-meta mb-1">Invited by</div>
              <div className="display text-2xl font-semibold">
                {data.agent?.name}
                {data.agent?.brokerage && (
                  <span className="text-sm font-normal block text-[var(--ink-soft)]/70 mt-1">
                    {data.agent.brokerage}
                  </span>
                )}
              </div>
              {data.listing?.address && (
                <div className="text-sm text-[var(--ink-soft)]/70 mt-3">For {data.listing.address}</div>
              )}
            </div>

            <Field label="Email">
              <Input value={data.invite.email} disabled />
            </Field>
            <Field label="Create a password" hint="At least 8 characters">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </Field>
            <Field label="Phone (optional)" hint="So your agent can reach you quickly.">
              <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Button type="submit" disabled={submitting} className="w-full" size="lg">
              {submitting ? "Setting up…" : "Accept & enter portal"}
            </Button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
