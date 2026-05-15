import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";
import type { Request, Response, NextFunction } from "express";
import { db } from "./db";
import { users, listings, listingSellers } from "@shared/schema";
import { eq, and } from "drizzle-orm";

passport.use(
  new LocalStrategy({ usernameField: "email" }, async (email, password, done) => {
    try {
      const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
      if (!user || !user.passwordHash) return done(null, false, { message: "Invalid email or password" });
      const match = await bcrypt.compare(password, user.passwordHash);
      if (!match) return done(null, false, { message: "Invalid email or password" });
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);

passport.serializeUser((user: any, done) => done(null, user.id));
passport.deserializeUser(async (id: string, done) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    done(null, user || null);
  } catch (err) {
    done(err);
  }
});

export { passport };

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated() || !req.user) return res.status(401).json({ message: "Not authenticated" });
  next();
}

export function requireAgent(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated() || !req.user) return res.status(401).json({ message: "Not authenticated" });
  const user = req.user as any;
  if (user.role !== "agent") return res.status(403).json({ message: "Agents only" });
  next();
}

/**
 * Verify the current user can access this listing.
 * Returns the listing if authorized, otherwise null.
 * Agents must own it. Sellers must be linked via listing_sellers.
 */
export async function canAccessListing(userId: string, listingId: string): Promise<boolean> {
  const [listing] = await db.select().from(listings).where(eq(listings.id, listingId));
  if (!listing) return false;
  if (listing.agentId === userId) return true;
  if (listing.creatorId === userId) return true;
  const [link] = await db
    .select()
    .from(listingSellers)
    .where(and(eq(listingSellers.listingId, listingId), eq(listingSellers.userId, userId)));
  return !!link;
}

/**
 * Verify the user has agent-level permissions on this listing.
 * Either: they ARE the assigned agent, or they're the creator and no agent has joined yet.
 */
export async function isListingAgent(userId: string, listingId: string): Promise<boolean> {
  const [listing] = await db.select().from(listings).where(eq(listings.id, listingId));
  if (!listing) return false;
  if (listing.agentId === userId) return true;
  if (!listing.agentId && listing.creatorId === userId) return true;
  return false;
}
