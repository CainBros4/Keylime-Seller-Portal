import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout";
import { ListingNav } from "@/components/listing-nav";
import { StatusPill } from "@/components/ui/badge";
import { apiGet } from "@/lib/api";
import { formatAddress, formatCurrency } from "@/lib/utils";

import Overview from "./listing/overview";
import Documents from "./listing/documents";
import Timeline from "./listing/timeline";
import Messages from "./listing/messages";
import Marketing from "./listing/marketing";
import Showings from "./listing/showings";
import Offers from "./listing/offers";
import Vendors from "./listing/vendors";
import NetSheet from "./listing/net-sheet";
import Settings from "./listing/settings";

const SECTIONS: Record<string, React.ComponentType<{ listingId: string }>> = {
  overview: Overview,
  documents: Documents,
  timeline: Timeline,
  messages: Messages,
  marketing: Marketing,
  showings: Showings,
  offers: Offers,
  vendors: Vendors,
  "net-sheet": NetSheet,
  settings: Settings,
};

export default function ListingShell() {
  const params = useParams<{ id: string; section?: string }>();
  const listingId = params.id;
  const section = params.section || "overview";

  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/listings", listingId],
    queryFn: () => apiGet(`/api/listings/${listingId}`),
  });

  const Section = SECTIONS[section] || Overview;

  return (
    <AppShell>
      {isLoading && <div className="text-sm text-[var(--ink-soft)]/60">Loading listing…</div>}

      {data && (
        <>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <Link href="/dashboard" className="label-meta hover:text-[var(--ink)] transition">
                ← All listings
              </Link>
              <h1 className="display text-3xl md:text-4xl font-medium tracking-tight mt-1 leading-tight">
                {data.listing.address1}
              </h1>
              <div className="text-sm text-[var(--ink-soft)]/70 mt-1">
                {data.listing.city}, {data.listing.state} {data.listing.zip}
                {data.listing.mlsNumber && (
                  <span className="ml-3 text-[var(--ink-soft)]/50">MLS · {data.listing.mlsNumber}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="label-meta">List price</div>
                <div className="display text-2xl font-semibold mt-0.5">{formatCurrency(data.listing.listPrice)}</div>
              </div>
              <StatusPill status={data.listing.status} />
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-6 md:gap-8">
            <ListingNav listingId={listingId} active={section} />
            <div className="flex-1 min-w-0">
              <Section listingId={listingId} />
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
