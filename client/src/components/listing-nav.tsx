import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

interface NavItem {
  key: string;
  label: string;
  badge?: number | string;
}

const NAV_ITEMS: NavItem[] = [
  { key: "overview", label: "Overview" },
  { key: "documents", label: "Documents" },
  { key: "timeline", label: "Timeline" },
  { key: "messages", label: "Messages" },
  { key: "marketing", label: "Photos & marketing" },
  { key: "showings", label: "Showings" },
  { key: "offers", label: "Offers" },
  { key: "vendors", label: "Team & vendors" },
  { key: "net-sheet", label: "Net sheet" },
  { key: "settings", label: "Settings" },
];

export function ListingNav({
  listingId,
  active,
  unreadMessages,
}: {
  listingId: string;
  active: string;
  unreadMessages?: number;
}) {
  return (
    <aside className="md:w-[220px] md:shrink-0">
      <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible -mx-2 px-2 md:mx-0 md:px-0 pb-2 md:pb-0">
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === active;
          const badge = item.key === "messages" ? unreadMessages : item.badge;
          return (
            <Link
              key={item.key}
              href={`/listings/${listingId}/${item.key}`}
              className={cn(
                "flex items-center justify-between px-3 py-2 rounded text-sm transition shrink-0 md:shrink",
                isActive
                  ? "bg-[var(--ink)] text-[var(--paper)]"
                  : "text-[var(--ink-soft)] hover:bg-[var(--paper-deep)]",
              )}
            >
              <span>{item.label}</span>
              {!!badge && (
                <span
                  className={cn(
                    "inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-medium",
                    isActive ? "bg-[var(--paper)] text-[var(--ink)]" : "bg-[var(--clay)] text-[var(--paper)]",
                  )}
                >
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
