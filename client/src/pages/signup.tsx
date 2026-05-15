import { useState } from "react";
import { Link, useLocation } from "wouter";
import { AppShell, Wordmark } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";

export default function Signup() {
  const [, setLocation] = useLocation();
  const { refresh } = useAuth();
  const [role, setRole] = useState<"agent" | "seller">("agent");
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    phone: "",
    brokerage: "",
    licenseNumber: "",
  });
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiPost("/api/auth/register", { ...form, role });
      await refresh();
      setLocation("/dashboard");
    } catch (err: any) {
      toast({ message: err.message || "Signup failed", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto py-10">
        <div className="text-center mb-8">
          <Wordmark size="lg" />
          <p className="text-sm text-[var(--ink-soft)]/70 mt-3">
            Create your account. You can invite the other side once you're in.
          </p>
        </div>

        <form onSubmit={handle} className="card p-8 space-y-4">
          <div>
            <div className="label-meta mb-2">I'm a…</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole("agent")}
                className={cn(
                  "px-4 py-3 rounded border text-sm transition",
                  role === "agent"
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                    : "border-[var(--rule)] hover:border-[var(--ink)]",
                )}
              >
                Listing agent
              </button>
              <button
                type="button"
                onClick={() => setRole("seller")}
                className={cn(
                  "px-4 py-3 rounded border text-sm transition",
                  role === "seller"
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                    : "border-[var(--rule)] hover:border-[var(--ink)]",
                )}
              >
                Seller
              </button>
            </div>
          </div>

          <Field label="Full name">
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} required />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} required />
          </Field>
          <Field label="Password" hint="At least 8 characters">
            <Input
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              minLength={8}
              required
            />
          </Field>
          <Field label="Phone">
            <Input type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>

          {role === "agent" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Brokerage">
                <Input value={form.brokerage} onChange={(e) => set("brokerage", e.target.value)} />
              </Field>
              <Field label="License #">
                <Input
                  value={form.licenseNumber}
                  onChange={(e) => set("licenseNumber", e.target.value)}
                />
              </Field>
            </div>
          )}

          <Button type="submit" disabled={submitting} className="w-full" size="lg">
            {submitting ? "Creating…" : "Create account"}
          </Button>
          <div className="text-center text-xs text-[var(--ink-soft)]/60 pt-2">
            Have an account?{" "}
            <Link href="/login" className="text-[var(--ink)] hover:underline">
              Sign in
            </Link>
            .
          </div>
        </form>
      </div>
    </AppShell>
  );
}
