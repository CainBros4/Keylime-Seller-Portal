import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardHeader, CardTitle, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiGet } from "@/lib/api";
import { formatCurrency, formatDate, relativeTime } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

export default function Overview({ listingId }: { listingId: string }) {
  const { user } = useAuth();
  const { data: detail } = useQuery<any>({
    queryKey: ["/api/listings", listingId],
    queryFn: () => apiGet(`/api/listings/${listingId}`),
  });
  const { data: milestones } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/milestones`],
    queryFn: () => apiGet(`/api/listings/${listingId}/milestones`),
  });
  const { data: activity } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/activity`],
    queryFn: () => apiGet(`/api/listings/${listingId}/activity`),
  });
  const { data: documents } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/documents`],
    queryFn: () => apiGet(`/api/listings/${listingId}/documents`),
  });
  const { data: showings } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/showings`],
    queryFn: () => apiGet(`/api/listings/${listingId}/showings`),
  });
  const { data: offers } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/offers`],
    queryFn: () => apiGet(`/api/listings/${listingId}/offers`),
  });

  const upcoming =
    milestones
      ?.filter((m) => !m.completedAt && m.dueDate)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 6) || [];

  const pendingDocs = documents?.filter((d) => d.needsSellerSig && !d.sellerSignedAt) || [];
  const upcomingShowings = showings?.filter((s) => new Date(s.scheduledAt).getTime() > Date.now()) || [];
  const activeOffers = offers?.filter((o) => ["received", "countered"].includes(o.status)) || [];

  return (
    <div className="space-y-6">
      {/* The three-question dashboard */}
      <div className="grid sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Next milestone"
          big={upcoming[0]?.title || "Nothing pending"}
          sub={upcoming[0]?.dueDate ? `Due ${formatDate(upcoming[0].dueDate)}` : undefined}
        />
        <SummaryCard
          label="Documents to sign"
          big={`${pendingDocs.length}`}
          sub={pendingDocs.length > 0 ? "Action needed" : "All caught up"}
          tone={pendingDocs.length > 0 ? "clay" : "olive"}
        />
        <SummaryCard
          label={user?.role === "agent" ? "Active offers" : "Showings booked"}
          big={
            user?.role === "agent"
              ? `${activeOffers.length}`
              : `${upcomingShowings.length}`
          }
          sub={
            user?.role === "agent"
              ? activeOffers.length === 0
                ? "None right now"
                : "Review tab"
              : upcomingShowings.length === 0
                ? "None scheduled"
                : `Next ${formatDate(upcomingShowings[0]?.scheduledAt)}`
          }
        />
      </div>

      {/* Property details + portal team */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Property</CardTitle>
          </CardHeader>
          <CardBody className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
            <Stat label="Beds" value={detail?.listing.beds ?? "—"} />
            <Stat label="Baths" value={detail?.listing.baths ?? "—"} />
            <Stat label="Sqft" value={detail?.listing.sqft?.toLocaleString() ?? "—"} />
            <Stat label="Year built" value={detail?.listing.yearBuilt ?? "—"} />
            <Stat label="Property type" value={detail?.listing.propertyType ?? "—"} />
            <Stat label="Lot" value={detail?.listing.lotSize ?? "—"} />
            <Stat label="HOA" value={detail?.listing.hoaName || "None"} />
            <Stat label="Listed" value={formatDate(detail?.listing.createdAt)} />
          </CardBody>
          {detail?.listing.notes && (
            <CardBody className="border-t border-[var(--rule)] pt-4">
              <p className="text-sm leading-relaxed text-[var(--ink-soft)]">{detail.listing.notes}</p>
            </CardBody>
          )}

          {/* External listing links */}
          {(detail?.listing.zillowUrl ||
            detail?.listing.redfinUrl ||
            detail?.listing.realtorUrl ||
            detail?.listing.mlsUrl) && (
            <CardBody className="border-t border-[var(--rule)] pt-4">
              <div className="label-meta mb-2">How the home appears to buyers</div>
              <div className="flex flex-wrap gap-2">
                {detail.listing.zillowUrl && <ExtLink href={detail.listing.zillowUrl} label="Zillow" />}
                {detail.listing.redfinUrl && <ExtLink href={detail.listing.redfinUrl} label="Redfin" />}
                {detail.listing.realtorUrl && <ExtLink href={detail.listing.realtorUrl} label="Realtor.com" />}
                {detail.listing.mlsUrl && <ExtLink href={detail.listing.mlsUrl} label="MLS" />}
              </div>
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your team</CardTitle>
          </CardHeader>
          <CardBody className="space-y-3">
            {detail?.agent && (
              <Person
                role="Listing agent"
                name={detail.agent.name}
                detail={detail.agent.brokerage}
                email={detail.agent.email}
                phone={detail.agent.phone}
              />
            )}
            {detail?.sellers?.map((s: any) => (
              <Person
                key={s.id}
                role="Seller"
                name={s.name}
                detail={s.email}
                email={s.email}
                phone={s.phone}
              />
            ))}
            {detail?.pendingInvites?.length > 0 && (
              <div className="border-t border-[var(--rule)] pt-3 space-y-2">
                <div className="label-meta">Pending invites</div>
                {detail.pendingInvites.map((inv: any) => (
                  <div key={inv.id} className="text-sm">
                    <span className="font-medium">{inv.name}</span>{" "}
                    <span className="text-[var(--ink-soft)]/60">· {inv.email}</span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Upcoming + activity */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>What's next</CardTitle>
          </CardHeader>
          <CardBody>
            {upcoming.length === 0 && (
              <p className="text-sm text-[var(--ink-soft)]/60">No upcoming milestones with dates.</p>
            )}
            <ul className="space-y-3">
              {upcoming.map((m) => (
                <li key={m.id} className="flex items-start gap-3">
                  <div
                    className="mt-1 w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: m.isCritical ? "var(--rust)" : "var(--clay)" }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{m.title}</div>
                    <div className="text-xs text-[var(--ink-soft)]/60 flex gap-2">
                      <span>Due {formatDate(m.dueDate)}</span>
                      <span>·</span>
                      <span className="capitalize">{m.assignee}</span>
                      {m.isCritical && (
                        <>
                          <span>·</span>
                          <Badge tone="rust">Critical</Badge>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Link
              href={`/listings/${listingId}/timeline`}
              className="text-xs text-[var(--clay)] mt-4 inline-block hover:underline"
            >
              View full timeline →
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity</CardTitle>
          </CardHeader>
          <CardBody>
            {(activity?.length || 0) === 0 && (
              <p className="text-sm text-[var(--ink-soft)]/60">Nothing yet. Activity will show up as things happen.</p>
            )}
            <ul className="space-y-3">
              {activity?.slice(0, 8).map((a: any) => (
                <li key={a.id} className="text-sm">
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium">{a.actorName || "Someone"}</span>
                    <span className="text-[var(--ink-soft)]/70">{a.description}</span>
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)]/50 uppercase tracking-wider mt-0.5">
                    {relativeTime(a.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  big,
  sub,
  tone,
}: {
  label: string;
  big: string;
  sub?: string;
  tone?: "olive" | "clay" | "rust";
}) {
  return (
    <div className="card p-5">
      <div className="label-meta mb-2">{label}</div>
      <div
        className="display text-2xl font-semibold leading-tight"
        style={{
          color:
            tone === "olive"
              ? "var(--olive)"
              : tone === "clay"
                ? "var(--clay)"
                : tone === "rust"
                  ? "var(--rust)"
                  : "var(--ink)",
        }}
      >
        {big}
      </div>
      {sub && <div className="text-xs text-[var(--ink-soft)]/70 mt-1">{sub}</div>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <div className="label-meta">{label}</div>
      <div className="text-sm mt-0.5">{value}</div>
    </div>
  );
}

function Person({
  role,
  name,
  detail,
  email,
  phone,
}: {
  role: string;
  name: string;
  detail?: string;
  email?: string;
  phone?: string;
}) {
  return (
    <div>
      <div className="label-meta">{role}</div>
      <div className="font-medium text-sm mt-0.5">{name}</div>
      {detail && <div className="text-xs text-[var(--ink-soft)]/70">{detail}</div>}
      <div className="text-xs text-[var(--ink-soft)]/70 mt-1 space-x-2">
        {email && (
          <a href={`mailto:${email}`} className="hover:underline">
            {email}
          </a>
        )}
        {phone && (
          <a href={`tel:${phone}`} className="hover:underline">
            {phone}
          </a>
        )}
      </div>
    </div>
  );
}

function ExtLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-xs px-2.5 py-1.5 border border-[var(--rule)] rounded hover:border-[var(--ink)] hover:bg-[var(--paper-deep)] transition"
    >
      {label} ↗
    </a>
  );
}
