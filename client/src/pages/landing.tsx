import { Link } from "wouter";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <AppShell>
      <section className="grid md:grid-cols-12 gap-10 md:gap-12 items-center min-h-[60vh] py-10 md:py-16">
        <div className="md:col-span-7 space-y-6">
          <div className="label-meta">A shared workspace · seller × listing agent</div>
          <h1 className="display text-5xl md:text-7xl font-medium leading-[0.95] tracking-tight">
            Every document.
            <br />
            Every deadline.
            <br />
            <span style={{ color: "var(--clay)" }}>One quiet place.</span>
          </h1>
          <p className="text-lg text-[var(--ink-soft)]/85 max-w-xl leading-relaxed">
            ListingDesk is the private portal your sellers wish they had. Signed agreements live here. The
            photographer's number lives here. The closing countdown, the wire-fraud warning, the offer comparison —
            all of it, organized exactly once.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/signup">
              <Button size="lg">Set up your first listing →</Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="ghost">
                Sign in
              </Button>
            </Link>
          </div>
        </div>

        <aside className="md:col-span-5 relative">
          <div className="card p-7 grain relative">
            <div className="label-meta mb-4">412 Bayview Terrace · St. Petersburg, FL</div>
            <div className="space-y-3">
              {[
                { label: "Listing agreement", status: "signed", tone: "olive" },
                { label: "Seller's disclosure", status: "signed", tone: "olive" },
                { label: "Photography", status: "Thu · 4pm", tone: "clay" },
                { label: "Open house", status: "Sun · 1–3pm", tone: "clay" },
                { label: "Net at $849k", status: "$489,302", tone: "ink" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between py-2.5 border-b border-[var(--rule-soft)] last:border-0"
                >
                  <span className="text-sm">{row.label}</span>
                  <span
                    className="text-xs font-medium"
                    style={{
                      color:
                        row.tone === "olive"
                          ? "var(--olive)"
                          : row.tone === "clay"
                            ? "var(--clay)"
                            : "var(--ink)",
                    }}
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="absolute -bottom-4 -right-2 text-[10px] text-[var(--ink-soft)]/50 italic">illustrative</div>
        </aside>
      </section>

      <section className="py-20 border-t border-[var(--rule)]">
        <div className="label-meta mb-8">Why it works</div>
        <div className="grid md:grid-cols-3 gap-10">
          {[
            {
              title: "Sellers always know what's next",
              body: "Adjustable timeline, owned tasks, read-receipts on disclosures, and a chat thread that doesn't get buried under photos of grandkids.",
            },
            {
              title: "Agents stop chasing paperwork",
              body: "Listing agreement, disclosure, lead-paint, HOA estoppels, payoff letter, repair addenda — all signed in-portal, version-tracked, and waiting where the title company can find them.",
            },
            {
              title: "FL transaction, built in",
              body: "Doc stamps. Wire-fraud warnings. CD walk-through. Vendor rolodex. The whole closing schedule mapped out from day zero.",
            },
          ].map((b) => (
            <div key={b.title} className="space-y-3">
              <h3 className="display text-2xl font-semibold tracking-tight">{b.title}</h3>
              <p className="text-[var(--ink-soft)]/80 leading-relaxed">{b.body}</p>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
