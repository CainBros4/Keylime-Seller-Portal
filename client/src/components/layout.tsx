import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--rule)] bg-[var(--paper-soft)]/70 backdrop-blur sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2.5 group">
            <Wordmark />
          </Link>

          {user && (
            <nav className="hidden md:flex items-center gap-1 text-sm">
              <Link href="/dashboard" className="px-3 py-1.5 rounded hover:bg-[var(--paper-deep)] transition">
                Listings
              </Link>
              {user.role === "agent" && (
                <Link href="/rolodex" className="px-3 py-1.5 rounded hover:bg-[var(--paper-deep)] transition">
                  Rolodex
                </Link>
              )}
            </nav>
          )}

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden sm:flex items-center gap-2">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-medium text-[var(--paper)]"
                    style={{ background: user.avatarColor || "var(--clay)" }}
                  >
                    {initials(user.name)}
                  </div>
                  <div className="text-xs leading-tight">
                    <div className="font-medium">{user.name}</div>
                    <div className="text-[var(--ink-soft)]/60 capitalize">{user.role}</div>
                  </div>
                </div>
                <button
                  onClick={() => logout()}
                  className="text-xs text-[var(--ink-soft)]/70 hover:text-[var(--ink)] transition"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <Link href="/login" className="px-3 py-1.5 rounded hover:bg-[var(--paper-deep)]">
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="px-3 py-1.5 rounded btn-primary text-[var(--paper)] text-sm font-medium"
                >
                  Start
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-5 sm:px-8 py-8 animate-in">{children}</main>

      <footer className="border-t border-[var(--rule)] mt-16">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-soft)]/60">
          <div>© ListingDesk · A workspace between seller and agent.</div>
          <div className="flex items-center gap-4">
            <span>Made for Florida brokerages</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const cls = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";
  return (
    <div className={`display font-semibold tracking-tight ${cls}`}>
      <span>Listing</span>
      <span style={{ color: "var(--clay)" }}>Desk</span>
    </div>
  );
}
