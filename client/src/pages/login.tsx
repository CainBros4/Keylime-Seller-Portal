import { useState } from "react";
import { Link, useLocation } from "wouter";
import { AppShell, Wordmark } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { toast } from "@/components/ui/toaster";

export default function Login() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      setLocation("/dashboard");
    } catch (err: any) {
      toast({ message: err.message || "Login failed", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-md mx-auto py-10">
        <div className="text-center mb-8">
          <Wordmark size="lg" />
          <p className="text-sm text-[var(--ink-soft)]/70 mt-3">Sign in to your listing portal.</p>
        </div>

        <form onSubmit={handle} className="card p-8 space-y-4">
          <Field label="Email">
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </Field>
          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Button type="submit" disabled={submitting} className="w-full" size="lg">
            {submitting ? "Signing in…" : "Sign in"}
          </Button>
          <div className="text-center text-xs text-[var(--ink-soft)]/60 pt-2">
            No account yet?{" "}
            <Link href="/signup" className="text-[var(--ink)] hover:underline">
              Set one up
            </Link>
            .
          </div>
          <div className="text-center text-[10px] text-[var(--ink-soft)]/50 pt-1">
            Sellers: open the email invite from your agent — no signup needed.
          </div>
        </form>
      </div>
    </AppShell>
  );
}
