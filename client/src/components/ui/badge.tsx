import React from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "olive" | "clay" | "rust" | "ink";

const tones: Record<Tone, string> = {
  neutral: "bg-[var(--paper-deep)] text-[var(--ink-soft)] border-[var(--rule)]",
  olive: "bg-[var(--olive)]/10 text-[var(--olive)] border-[var(--olive)]/30",
  clay: "bg-[var(--clay)]/10 text-[var(--clay)] border-[var(--clay)]/30",
  rust: "bg-[var(--rust)]/10 text-[var(--rust)] border-[var(--rust)]/30",
  ink: "bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: Tone }> = {
    pre_listing: { label: "Pre-listing", tone: "neutral" },
    coming_soon: { label: "Coming soon", tone: "clay" },
    active: { label: "Active", tone: "olive" },
    under_contract: { label: "Under contract", tone: "clay" },
    pending: { label: "Pending", tone: "clay" },
    closed: { label: "Closed", tone: "ink" },
    withdrawn: { label: "Withdrawn", tone: "neutral" },
    expired: { label: "Expired", tone: "rust" },
  };
  const entry = map[status] || { label: status, tone: "neutral" as Tone };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}
