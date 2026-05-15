import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatCurrency, formatAddress, formatDate } from "@/lib/utils";

interface ListingRow {
  id: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  status: string;
  listPrice: number | null;
  mlsNumber?: string;
  createdAt?: string;
  updatedAt?: string;
  unreadCount?: number;
  coverPhotoUrl?: string;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: listings, isLoading } = useQuery<ListingRow[]>({
    queryKey: ["/api/listings"],
    queryFn: () => apiGet("/api/listings"),
  });

  return (
    <AppShell>
      <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
        <div>
          <div className="label-meta">Welcome back, {user?.name.split(" ")[0]}</div>
          <h1 className="display text-4xl md:text-5xl font-medium tracking-tight mt-1">
            {user?.role === "agent" ? "Your listings" : "Your home"}
          </h1>
        </div>
        {user?.role === "agent" && (
          <Link href="/new-listing">
            <Button size="md">+ New listing</Button>
          </Link>
        )}
      </div>

      {isLoading && <div className="text-sm text-[var(--ink-soft)]/60">Loading…</div>}

      {listings && listings.length === 0 && (
        <Card className="p-10 text-center">
          <div className="display text-2xl mb-2">
            {user?.role === "agent" ? "No listings yet" : "Your portal is ready"}
          </div>
          <p className="text-[var(--ink-soft)]/70 max-w-md mx-auto">
            {user?.role === "agent"
              ? "Create your first listing to set up the timeline, invite your seller, and start the document checklist."
              : "Your agent will appear here once they've added your home."}
          </p>
          {user?.role === "agent" && (
            <Link href="/new-listing">
              <Button className="mt-5">Start a listing</Button>
            </Link>
          )}
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {listings?.map((l) => (
          <Link key={l.id} href={`/listings/${l.id}/overview`}>
            <Card className="hover:border-[var(--ink)] transition cursor-pointer h-full">
              <div className="px-6 pt-6 pb-4 flex justify-between items-start gap-4">
                <div className="min-w-0 flex-1">
                  <h2 className="display text-xl font-semibold tracking-tight leading-tight truncate">
                    {l.address1}
                  </h2>
                  <p className="text-sm text-[var(--ink-soft)]/70 mt-1 truncate">
                    {l.city}, {l.state} {l.zip}
                  </p>
                </div>
                <StatusPill status={l.status} />
              </div>
              <div className="px-6 pb-5 flex items-end justify-between gap-4">
                <div>
                  <div className="label-meta">List price</div>
                  <div className="display text-2xl font-semibold mt-1">{formatCurrency(l.listPrice)}</div>
                </div>
                <div className="text-right">
                  {!!l.unreadCount && l.unreadCount > 0 && (
                    <div className="mb-1 inline-flex items-center gap-1.5 text-xs text-[var(--clay)] font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--clay)]" />
                      {l.unreadCount} new message{l.unreadCount > 1 ? "s" : ""}
                    </div>
                  )}
                  {l.mlsNumber && (
                    <div className="text-xs text-[var(--ink-soft)]/60">MLS · {l.mlsNumber}</div>
                  )}
                  {l.createdAt && (
                    <div className="text-xs text-[var(--ink-soft)]/60">Listed {formatDate(l.createdAt)}</div>
                  )}
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
