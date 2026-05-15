import type { Express, Request, Response } from "express";
import { nanoid } from "nanoid";
import { eq, and, or, inArray, desc, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import {
  listings,
  listingSellers,
  users,
  invites,
  milestones,
  tasks,
  activities,
  netSheets,
  messages,
  messageReads,
} from "@shared/schema";
import { requireAuth, requireAgent, canAccessListing, isListingAgent } from "../auth";
import { DEFAULT_MILESTONES, DEFAULT_TASKS } from "../templates";
import { sellerInviteEmail } from "../email";

const createListingSchema = z.object({
  address1: z.string().min(2),
  address2: z.string().optional(),
  city: z.string().min(2),
  state: z.string().min(2).max(2),
  zip: z.string().min(5),
  listPrice: z.number().int().nullable().optional(),
  beds: z.number().int().nullable().optional(),
  baths: z.number().nullable().optional(),
  sqft: z.number().int().nullable().optional(),
  propertyType: z.string().optional(),
  yearBuilt: z.number().int().nullable().optional(),
  hoaName: z.string().optional(),
  hoaDues: z.number().int().nullable().optional(),
  // Optional invite-the-other-party at create time
  inviteEmail: z.string().email().optional(),
  inviteName: z.string().min(2).optional(),
});

const inviteSellerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
});

function addDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

async function logActivity(opts: {
  listingId: string;
  userId: string | null;
  actorName: string;
  action: string;
  description: string;
  targetType?: string;
  targetId?: string;
}) {
  await db.insert(activities).values({
    id: nanoid(),
    listingId: opts.listingId,
    userId: opts.userId ?? undefined,
    actorName: opts.actorName,
    action: opts.action,
    description: opts.description,
    targetType: opts.targetType,
    targetId: opts.targetId,
  });
}

export function registerListingRoutes(app: Express) {
  // ===== List my listings (agent: my own; seller: linked listings) =====
  app.get("/api/listings", requireAuth, async (req, res) => {
    const user = req.user as any;
    let rows;
    if (user.role === "agent") {
      rows = await db
        .select()
        .from(listings)
        .where(or(eq(listings.agentId, user.id), eq(listings.creatorId, user.id)))
        .orderBy(desc(listings.updatedAt));
    } else {
      const links = await db.select().from(listingSellers).where(eq(listingSellers.userId, user.id));
      const ids = links.map((l) => l.listingId);
      const createdByUser = await db.select().from(listings).where(eq(listings.creatorId, user.id));
      const createdIds = createdByUser.map((l) => l.id);
      const allIds = Array.from(new Set([...ids, ...createdIds]));
      if (allIds.length === 0) return res.json([]);
      rows = await db
        .select()
        .from(listings)
        .where(inArray(listings.id, allIds))
        .orderBy(desc(listings.updatedAt));
    }

    // attach unread counts
    const result = await Promise.all(
      rows.map(async (l) => {
        const [readRow] = await db
          .select()
          .from(messageReads)
          .where(and(eq(messageReads.listingId, l.id), eq(messageReads.userId, user.id)));
        const cutoff = readRow?.lastReadAt ?? new Date(0);
        const [{ count }] = await db
          .select({ count: sql<number>`count(*)` })
          .from(messages)
          .where(
            and(
              eq(messages.listingId, l.id),
              sql`${messages.createdAt} > ${Math.floor(cutoff.getTime() / 1000)}`,
              sql`${messages.senderId} != ${user.id}`
            )
          );
        return { ...l, unreadCount: Number(count) || 0 };
      })
    );

    res.json(result);
  });

  // ===== Get one listing (with sellers, agent) =====
  app.get("/api/listings/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const ok = await canAccessListing(user.id, req.params.id);
    if (!ok) return res.status(404).json({ message: "Not found" });

    const [listing] = await db.select().from(listings).where(eq(listings.id, req.params.id));
    if (!listing) return res.status(404).json({ message: "Not found" });

    const agent = listing.agentId
      ? (await db.select().from(users).where(eq(users.id, listing.agentId)))[0]
      : null;
    const sellerLinks = await db
      .select()
      .from(listingSellers)
      .where(eq(listingSellers.listingId, listing.id));
    const sellerIds = sellerLinks.map((s) => s.userId);
    const sellers = sellerIds.length
      ? await db.select().from(users).where(inArray(users.id, sellerIds))
      : [];

    const pendingInvites = await db
      .select()
      .from(invites)
      .where(and(eq(invites.listingId, listing.id), eq(invites.status, "pending")));

    res.json({
      listing,
      agent: agent ? sanitize(agent) : null,
      sellers: sellers.map(sanitize),
      pendingInvites: pendingInvites.map((i) => ({ id: i.id, email: i.email, name: i.name, expiresAt: i.expiresAt })),
    });
  });

  // ===== Create a new listing (agent only) =====
  app.post("/api/listings", requireAuth, async (req, res) => {
    const parsed = createListingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });

    const user = req.user as any;
    const id = nanoid();
    const { inviteEmail, inviteName, ...listingData } = parsed.data;
    const isAgentCreator = user.role === "agent";
    const inboundEmailToken = nanoid(16).toLowerCase();

    const [created] = await db
      .insert(listings)
      .values({
        id,
        agentId: isAgentCreator ? user.id : null,
        creatorId: user.id,
        inboundEmailToken,
        ...listingData,
        initialListPrice: listingData.listPrice ?? null,
      })
      .returning();

    // If a seller created the listing, attach them as a seller too
    if (!isAgentCreator) {
      await db.insert(listingSellers).values({ listingId: id, userId: user.id });
    }

    // Seed default milestones
    const now = new Date();
    for (let i = 0; i < DEFAULT_MILESTONES.length; i++) {
      const m = DEFAULT_MILESTONES[i];
      await db.insert(milestones).values({
        id: nanoid(),
        listingId: id,
        title: m.title,
        description: m.description,
        phase: m.phase,
        dueDate: addDays(now, m.dayOffset),
        assignee: m.assignee,
        isCritical: m.isCritical ?? false,
        sortOrder: i,
      });
    }

    // Seed default tasks
    for (const t of DEFAULT_TASKS) {
      await db.insert(tasks).values({
        id: nanoid(),
        listingId: id,
        title: t.title,
        description: t.description,
        assignee: t.assignee,
        createdBy: user.id,
      });
    }

    // Seed a default net sheet (using list price if set, else $0)
    await db.insert(netSheets).values({
      id: nanoid(),
      listingId: id,
      label: "List Price Scenario",
      salePrice: created.listPrice ?? 0,
      isPrimary: true,
      docStamps: Math.round((created.listPrice ?? 0) * 0.007),
      titleInsurance: Math.round((created.listPrice ?? 0) * 0.00575),
    });

    await logActivity({
      listingId: id,
      userId: user.id,
      actorName: user.name,
      action: "created_listing",
      description: `Created listing ${created.address1}`,
    });

    // If they supplied an invite, fire it now
    if (inviteEmail && inviteName) {
      const inviteRole = isAgentCreator ? "seller" : "agent";
      const inviteToken = nanoid(32);
      const expiresAt = addDays(new Date(), 14);
      await db.insert(invites).values({
        id: nanoid(),
        listingId: id,
        email: inviteEmail.toLowerCase(),
        name: inviteName,
        role: inviteRole,
        token: inviteToken,
        invitedBy: user.id,
        expiresAt,
      });
      const url = `${process.env.APP_URL || "http://localhost:5000"}/invite/${inviteToken}`;
      try {
        await sellerInviteEmail({
          to: inviteEmail,
          name: inviteName,
          inviterName: user.name,
          listingAddress: created.address1,
          url,
        });
      } catch (e) {
        console.warn("[invite] email send failed:", e);
      }
    }

    res.json(created);
  });

  // ===== Update a listing =====
  app.patch("/api/listings/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const isAgent = await isListingAgent(user.id, req.params.id);
    if (!isAgent) return res.status(403).json({ message: "Agents only" });

    const allowed: any = {};
    const editable = [
      "address1",
      "address2",
      "city",
      "state",
      "zip",
      "status",
      "listPrice",
      "mlsNumber",
      "beds",
      "baths",
      "sqft",
      "lotSize",
      "yearBuilt",
      "propertyType",
      "zillowUrl",
      "redfinUrl",
      "realtorUrl",
      "mlsUrl",
      "effectiveDate",
      "inspectionEndDate",
      "appraisalDueDate",
      "loanContingencyDate",
      "titleCommitmentDate",
      "closingDate",
      "mortgagePayoff",
      "hoaDues",
      "hoaName",
      "notes",
      "coverPhotoUrl",
    ];
    for (const key of editable) {
      if (key in req.body) allowed[key] = req.body[key];
    }
    // Parse dates
    for (const dk of [
      "effectiveDate",
      "inspectionEndDate",
      "appraisalDueDate",
      "loanContingencyDate",
      "titleCommitmentDate",
      "closingDate",
    ]) {
      if (allowed[dk] != null && typeof allowed[dk] === "string") {
        allowed[dk] = new Date(allowed[dk]);
      } else if (allowed[dk] === "") {
        allowed[dk] = null;
      }
    }
    allowed.updatedAt = new Date();

    const [updated] = await db.update(listings).set(allowed).where(eq(listings.id, req.params.id)).returning();

    if ("listPrice" in req.body) {
      await logActivity({
        listingId: req.params.id,
        userId: user.id,
        actorName: user.name,
        action: "updated_price",
        description: `Updated list price to $${((updated.listPrice ?? 0) / 100).toLocaleString()}`,
      });
    }
    if ("status" in req.body) {
      await logActivity({
        listingId: req.params.id,
        userId: user.id,
        actorName: user.name,
        action: "updated_status",
        description: `Status changed to "${updated.status}"`,
      });
    }

    res.json(updated);
  });

  // ===== Invite seller or agent =====
  app.post("/api/listings/:id/invite", requireAuth, async (req, res) => {
    const user = req.user as any;
    const canManage = await isListingAgent(user.id, req.params.id);
    if (!canManage) return res.status(403).json({ message: "Only the listing's primary owner can invite" });

    const inviteSchema = z.object({
      email: z.string().email(),
      name: z.string().min(2),
      role: z.enum(["seller", "agent"]).optional(),
    });
    const parsed = inviteSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

    const [listing] = await db.select().from(listings).where(eq(listings.id, req.params.id));
    if (!listing) return res.status(404).json({ message: "Not found" });

    // Default invite role: if the inviter is an agent, invite a seller; if the
    // inviter is a seller (creator with no agent yet), invite an agent.
    const inviteRole = parsed.data.role ?? (user.role === "agent" ? "seller" : "agent");

    const token = nanoid(40);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 14);

    await db.insert(invites).values({
      id: nanoid(),
      listingId: req.params.id,
      email: parsed.data.email.toLowerCase(),
      name: parsed.data.name,
      role: inviteRole,
      token,
      invitedBy: user.id,
      expiresAt,
    });

    const inviteUrl = `${process.env.APP_URL || "http://localhost:5000"}/invite/${token}`;
    try {
      await sellerInviteEmail({
        to: parsed.data.email,
        name: parsed.data.name,
        inviterName: user.name,
        listingAddress: `${listing.address1}, ${listing.city}, ${listing.state} ${listing.zip}`,
        url: inviteUrl,
        role: inviteRole,
      });
    } catch (e) {
      console.error("Email send failed:", e);
    }

    await logActivity({
      listingId: req.params.id,
      userId: user.id,
      actorName: user.name,
      action: `invited_${inviteRole}`,
      description: `Invited ${parsed.data.name} (${parsed.data.email}) as ${inviteRole}`,
    });

    res.json({ ok: true, token, inviteUrl, role: inviteRole });
  });

  // ===== Activity feed =====
  app.get("/api/listings/:id/activity", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(activities)
      .where(eq(activities.listingId, req.params.id))
      .orderBy(desc(activities.createdAt))
      .limit(50);
    res.json(rows);
  });

  // ===== Inbound email forwarding address =====
  app.get("/api/listings/:id/inbound-email", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const [listing] = await db.select().from(listings).where(eq(listings.id, req.params.id));
    if (!listing) return res.status(404).json({ message: "Not found" });

    // Backfill a token if this listing pre-dates the feature
    let token = listing.inboundEmailToken;
    if (!token) {
      token = nanoid(16).toLowerCase();
      await db.update(listings).set({ inboundEmailToken: token }).where(eq(listings.id, listing.id));
    }
    const domain = process.env.INBOUND_EMAIL_DOMAIN || "mail.listingdesk.app";
    res.json({ address: `docs+${token}@${domain}`, token, domain });
  });
}

function sanitize(u: any) {
  const { passwordHash, ...rest } = u;
  return rest;
}

export { logActivity, addDays };
