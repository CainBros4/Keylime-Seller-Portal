import type { Express, Request, Response } from "express";
import { passport } from "../auth";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { db } from "../db";
import { users, invites, listingSellers, listings } from "@shared/schema";
import { eq, and, gt } from "drizzle-orm";
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  phone: z.string().optional(),
  brokerage: z.string().optional(),
  licenseNumber: z.string().optional(),
  role: z.enum(["agent", "seller"]).optional(),
});

const acceptInviteSchema = z.object({
  token: z.string(),
  password: z.string().min(8),
  phone: z.string().optional(),
});

const colorPalette = ["#b27330", "#6b7a3e", "#a85a3c", "#56633a", "#8e5825", "#3f5a4b", "#7a3e6b", "#3a566b"];
const pickColor = () => colorPalette[Math.floor(Math.random() * colorPalette.length)];

export function registerAuthRoutes(app: Express) {
  // ===== Register a new agent =====
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });

    const email = parsed.data.email.toLowerCase();
    const [existing] = await db.select().from(users).where(eq(users.email, email));
    if (existing) return res.status(409).json({ message: "An account with that email already exists" });

    const hash = await bcrypt.hash(parsed.data.password, 10);
    const id = nanoid();
    const role = parsed.data.role ?? "agent";
    const [user] = await db
      .insert(users)
      .values({
        id,
        email,
        passwordHash: hash,
        name: parsed.data.name,
        phone: parsed.data.phone,
        role,
        brokerage: role === "agent" ? parsed.data.brokerage : undefined,
        licenseNumber: role === "agent" ? parsed.data.licenseNumber : undefined,
        avatarColor: pickColor(),
      })
      .returning();

    req.login(user, (err) => {
      if (err) return res.status(500).json({ message: "Could not start session" });
      const { passwordHash, ...safe } = user;
      res.json(safe);
    });
  });

  // ===== Login =====
  app.post("/api/auth/login", (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: info?.message || "Invalid credentials" });
      req.login(user, (err2) => {
        if (err2) return next(err2);
        const { passwordHash, ...safe } = user;
        res.json(safe);
      });
    })(req, res, next);
  });

  // ===== Logout =====
  app.post("/api/auth/logout", (req, res) => {
    req.logout(() => {
      req.session.destroy(() => res.json({ ok: true }));
    });
  });

  // ===== Who am I =====
  app.get("/api/auth/me", (req, res) => {
    if (!req.user) return res.status(401).json({ message: "Not authenticated" });
    const { passwordHash, ...safe } = req.user as any;
    res.json(safe);
  });

  // ===== Lookup invite by token =====
  app.get("/api/invites/:token", async (req, res) => {
    const [invite] = await db
      .select()
      .from(invites)
      .where(and(eq(invites.token, req.params.token), eq(invites.status, "pending")));
    if (!invite) return res.status(404).json({ message: "Invite not found or already used" });
    if (invite.expiresAt < new Date()) return res.status(410).json({ message: "Invite expired" });

    const [listing] = await db.select().from(listings).where(eq(listings.id, invite.listingId));
    const [agent] = await db.select().from(users).where(eq(users.id, invite.invitedBy));

    res.json({
      invite: { email: invite.email, name: invite.name, expiresAt: invite.expiresAt },
      listing: listing
        ? {
            address: `${listing.address1}, ${listing.city}, ${listing.state} ${listing.zip}`,
          }
        : null,
      agent: agent ? { name: agent.name, brokerage: agent.brokerage } : null,
    });
  });

  // ===== Accept invite =====
  app.post("/api/invites/accept", async (req, res, next) => {
    const parsed = acceptInviteSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });

    const [invite] = await db
      .select()
      .from(invites)
      .where(and(eq(invites.token, parsed.data.token), eq(invites.status, "pending")));

    if (!invite) return res.status(404).json({ message: "Invite not found or already used" });
    if (invite.expiresAt < new Date()) return res.status(410).json({ message: "Invite expired" });

    const email = invite.email.toLowerCase();
    let [user] = await db.select().from(users).where(eq(users.email, email));

    if (!user) {
      const hash = await bcrypt.hash(parsed.data.password, 10);
      [user] = await db
        .insert(users)
        .values({
          id: nanoid(),
          email,
          passwordHash: hash,
          name: invite.name,
          phone: parsed.data.phone,
          role: invite.role,
          avatarColor: pickColor(),
        })
        .returning();
    }

    // Attach to listing per invite role
    if (invite.role === "agent") {
      // Set this user as the agent of the listing (if no agent yet, or replacing seller-creator placeholder)
      const [existing] = await db.select().from(listings).where(eq(listings.id, invite.listingId));
      if (existing && !existing.agentId) {
        await db.update(listings).set({ agentId: user.id }).where(eq(listings.id, invite.listingId));
      }
    } else {
      // Seller: link via listing_sellers
      await db
        .insert(listingSellers)
        .values({ listingId: invite.listingId, userId: user.id })
        .onConflictDoNothing();
    }

    // Mark invite accepted
    await db
      .update(invites)
      .set({ status: "accepted", acceptedAt: new Date() })
      .where(eq(invites.id, invite.id));

    req.login(user, (err) => {
      if (err) return next(err);
      const { passwordHash, ...safe } = user;
      res.json({ user: safe, listingId: invite.listingId });
    });
  });
}
