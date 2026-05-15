import type { Express, Request, Response } from "express";
import { nanoid } from "nanoid";
import { eq, and, isNull, desc, asc, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { vendors, showings, offers, netSheets, listings } from "@shared/schema";
import { requireAuth, requireAgent, canAccessListing, isListingAgent } from "../auth";
import { logActivity } from "./listings";

export function registerTransactionRoutes(app: Express) {
  // ==================================================================
  // VENDORS — per-listing + global rolodex
  // ==================================================================

  // Global rolodex (agent's saved vendors, not tied to a listing)
  app.get("/api/vendors/rolodex", requireAgent, async (req, res) => {
    const user = req.user as any;
    const rows = await db
      .select()
      .from(vendors)
      .where(and(eq(vendors.agentId, user.id), isNull(vendors.listingId)))
      .orderBy(asc(vendors.role), asc(vendors.companyName));
    res.json(rows);
  });

  app.post("/api/vendors/rolodex", requireAgent, async (req, res) => {
    const user = req.user as any;
    const [v] = await db
      .insert(vendors)
      .values({
        id: nanoid(),
        agentId: user.id,
        listingId: null,
        companyName: req.body.companyName,
        contactName: req.body.contactName,
        role: req.body.role,
        email: req.body.email,
        phone: req.body.phone,
        website: req.body.website,
        notes: req.body.notes,
      })
      .returning();
    res.json(v);
  });

  // Per-listing vendors (visible to seller)
  app.get("/api/listings/:id/vendors", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(vendors)
      .where(eq(vendors.listingId, req.params.id))
      .orderBy(asc(vendors.role), asc(vendors.companyName));
    res.json(rows);
  });

  app.post("/api/listings/:id/vendors", requireAgent, async (req, res) => {
    const user = req.user as any;
    if (!(await isListingAgent(user.id, req.params.id))) return res.status(403).json({ message: "Not your listing" });

    const [v] = await db
      .insert(vendors)
      .values({
        id: nanoid(),
        agentId: user.id,
        listingId: req.params.id,
        companyName: req.body.companyName,
        contactName: req.body.contactName,
        role: req.body.role,
        email: req.body.email,
        phone: req.body.phone,
        website: req.body.website,
        notes: req.body.notes,
        status: req.body.status || "recommended",
        scheduledAt: req.body.scheduledAt ? new Date(req.body.scheduledAt) : null,
        costCents: req.body.costCents,
        fromRolodexId: req.body.fromRolodexId || null,
      })
      .returning();

    await logActivity({
      listingId: req.params.id,
      userId: user.id,
      actorName: user.name,
      action: "added_vendor",
      description: `Added ${v.companyName} (${v.role})`,
      targetType: "vendor",
      targetId: v.id,
    });

    res.json(v);
  });

  // Add from rolodex to listing (clone)
  app.post("/api/listings/:id/vendors/from-rolodex/:rolodexId", requireAgent, async (req, res) => {
    const user = req.user as any;
    if (!(await isListingAgent(user.id, req.params.id))) return res.status(403).json({ message: "Not your listing" });
    const [src] = await db
      .select()
      .from(vendors)
      .where(and(eq(vendors.id, req.params.rolodexId), eq(vendors.agentId, user.id)));
    if (!src) return res.status(404).json({ message: "Rolodex entry not found" });

    const [v] = await db
      .insert(vendors)
      .values({
        id: nanoid(),
        agentId: user.id,
        listingId: req.params.id,
        companyName: src.companyName,
        contactName: src.contactName,
        role: src.role,
        email: src.email,
        phone: src.phone,
        website: src.website,
        notes: src.notes,
        status: "recommended",
        fromRolodexId: src.id,
      })
      .returning();
    res.json(v);
  });

  app.patch("/api/vendors/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [v] = await db.select().from(vendors).where(eq(vendors.id, req.params.id));
    if (!v) return res.status(404).json({ message: "Not found" });
    if (v.agentId !== user.id) return res.status(403).json({ message: "Not your entry" });

    const update: any = {};
    for (const k of ["companyName", "contactName", "role", "email", "phone", "website", "notes", "status", "costCents"]) {
      if (k in req.body) update[k] = req.body[k];
    }
    if ("scheduledAt" in req.body) update.scheduledAt = req.body.scheduledAt ? new Date(req.body.scheduledAt) : null;

    const [updated] = await db.update(vendors).set(update).where(eq(vendors.id, v.id)).returning();
    res.json(updated);
  });

  app.delete("/api/vendors/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [v] = await db.select().from(vendors).where(eq(vendors.id, req.params.id));
    if (!v) return res.status(404).json({ message: "Not found" });
    if (v.agentId !== user.id) return res.status(403).json({ message: "Not your entry" });
    await db.delete(vendors).where(eq(vendors.id, v.id));
    res.json({ ok: true });
  });

  // ==================================================================
  // SHOWINGS
  // ==================================================================
  app.get("/api/listings/:id/showings", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(showings)
      .where(eq(showings.listingId, req.params.id))
      .orderBy(desc(showings.scheduledAt));
    res.json(rows);
  });

  app.post("/api/listings/:id/showings", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });

    const [s] = await db
      .insert(showings)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        scheduledAt: new Date(req.body.scheduledAt),
        durationMin: req.body.durationMin || 30,
        buyerAgentName: req.body.buyerAgentName,
        buyerAgentBrokerage: req.body.buyerAgentBrokerage,
        buyerAgentEmail: req.body.buyerAgentEmail,
        buyerAgentPhone: req.body.buyerAgentPhone,
        status: req.body.status || "requested",
        isOpenHouse: !!req.body.isOpenHouse,
      })
      .returning();

    await logActivity({
      listingId: req.params.id,
      userId: user.id,
      actorName: user.name,
      action: "showing_added",
      description: s.isOpenHouse
        ? `Open house scheduled for ${new Date(s.scheduledAt).toLocaleString()}`
        : `Showing requested: ${s.buyerAgentName || "buyer agent"} @ ${new Date(s.scheduledAt).toLocaleString()}`,
      targetType: "showing",
      targetId: s.id,
    });

    res.json(s);
  });

  app.patch("/api/showings/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [s] = await db.select().from(showings).where(eq(showings.id, req.params.id));
    if (!s) return res.status(404).json({ message: "Not found" });
    if (!(await canAccessListing(user.id, s.listingId))) return res.status(404).json({ message: "Not found" });

    const update: any = {};
    for (const k of [
      "status",
      "feedback",
      "feedbackRating",
      "feedbackPriceOpinion",
      "feedbackInterest",
      "attendeesCount",
      "buyerAgentName",
      "buyerAgentEmail",
      "buyerAgentPhone",
      "buyerAgentBrokerage",
    ]) {
      if (k in req.body) update[k] = req.body[k];
    }
    if ("scheduledAt" in req.body) update.scheduledAt = new Date(req.body.scheduledAt);

    const [updated] = await db.update(showings).set(update).where(eq(showings.id, s.id)).returning();
    res.json(updated);
  });

  app.delete("/api/showings/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [s] = await db.select().from(showings).where(eq(showings.id, req.params.id));
    if (!s) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, s.listingId))) return res.status(403).json({ message: "Agents only" });
    await db.delete(showings).where(eq(showings.id, s.id));
    res.json({ ok: true });
  });

  // ==================================================================
  // OFFERS
  // ==================================================================
  app.get("/api/listings/:id/offers", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(offers)
      .where(eq(offers.listingId, req.params.id))
      .orderBy(desc(offers.offerAmount));
    res.json(rows);
  });

  app.post("/api/listings/:id/offers", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await isListingAgent(user.id, req.params.id))) return res.status(403).json({ message: "Agents only" });

    const [o] = await db
      .insert(offers)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        buyerName: req.body.buyerName,
        buyerAgentName: req.body.buyerAgentName,
        buyerAgentBrokerage: req.body.buyerAgentBrokerage,
        buyerAgentPhone: req.body.buyerAgentPhone,
        buyerAgentEmail: req.body.buyerAgentEmail,
        offerAmount: req.body.offerAmount,
        financing: req.body.financing,
        earnestMoney: req.body.earnestMoney,
        downPayment: req.body.downPayment,
        inspectionPeriodDays: req.body.inspectionPeriodDays,
        financingContingencyDays: req.body.financingContingencyDays,
        appraisalContingency: req.body.appraisalContingency !== false,
        closingDate: req.body.closingDate ? new Date(req.body.closingDate) : null,
        preferredOccupancy: req.body.preferredOccupancy,
        sellerConcessions: req.body.sellerConcessions,
        notes: req.body.notes,
      })
      .returning();

    await logActivity({
      listingId: req.params.id,
      userId: user.id,
      actorName: user.name,
      action: "offer_received",
      description: `New offer: ${o.buyerName} — $${(o.offerAmount / 100).toLocaleString()} (${o.financing})`,
      targetType: "offer",
      targetId: o.id,
    });

    res.json(o);
  });

  app.patch("/api/offers/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [o] = await db.select().from(offers).where(eq(offers.id, req.params.id));
    if (!o) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, o.listingId))) return res.status(403).json({ message: "Agents only" });

    const update: any = { updatedAt: new Date() };
    for (const k of [
      "buyerName",
      "buyerAgentName",
      "buyerAgentBrokerage",
      "buyerAgentEmail",
      "buyerAgentPhone",
      "offerAmount",
      "financing",
      "earnestMoney",
      "downPayment",
      "inspectionPeriodDays",
      "financingContingencyDays",
      "appraisalContingency",
      "preferredOccupancy",
      "sellerConcessions",
      "status",
      "notes",
    ]) {
      if (k in req.body) update[k] = req.body[k];
    }
    if ("closingDate" in req.body) update.closingDate = req.body.closingDate ? new Date(req.body.closingDate) : null;

    const [updated] = await db.update(offers).set(update).where(eq(offers.id, o.id)).returning();

    if (req.body.status && req.body.status !== o.status) {
      await logActivity({
        listingId: o.listingId,
        userId: user.id,
        actorName: user.name,
        action: "offer_status_changed",
        description: `Offer from ${o.buyerName}: ${o.status} → ${updated.status}`,
        targetType: "offer",
        targetId: o.id,
      });
    }

    res.json(updated);
  });

  app.delete("/api/offers/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [o] = await db.select().from(offers).where(eq(offers.id, req.params.id));
    if (!o) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, o.listingId))) return res.status(403).json({ message: "Agents only" });
    await db.delete(offers).where(eq(offers.id, o.id));
    res.json({ ok: true });
  });

  // ==================================================================
  // NET SHEETS
  // ==================================================================
  app.get("/api/listings/:id/net-sheets", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(netSheets)
      .where(eq(netSheets.listingId, req.params.id))
      .orderBy(desc(netSheets.isPrimary), desc(netSheets.updatedAt));
    res.json(rows);
  });

  app.post("/api/listings/:id/net-sheets", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await isListingAgent(user.id, req.params.id))) return res.status(403).json({ message: "Agents only" });

    const salePrice = Number(req.body.salePrice) || 0;
    const [n] = await db
      .insert(netSheets)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        label: req.body.label || "Scenario",
        salePrice,
        mortgagePayoff: Number(req.body.mortgagePayoff) || 0,
        commissionListPct: Number(req.body.commissionListPct) || 3.0,
        commissionBuyerPct: Number(req.body.commissionBuyerPct) || 3.0,
        titleInsurance: Number(req.body.titleInsurance) || Math.round(salePrice * 0.00575),
        docStamps: Number(req.body.docStamps) || Math.round(salePrice * 0.007),
        hoaProrations: Number(req.body.hoaProrations) || 0,
        taxProrations: Number(req.body.taxProrations) || 0,
        homeWarranty: Number(req.body.homeWarranty) || 0,
        repairs: Number(req.body.repairs) || 0,
        sellerConcessions: Number(req.body.sellerConcessions) || 0,
        otherFees: Number(req.body.otherFees) || 0,
        isPrimary: !!req.body.isPrimary,
      })
      .returning();
    res.json(n);
  });

  app.patch("/api/net-sheets/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [n] = await db.select().from(netSheets).where(eq(netSheets.id, req.params.id));
    if (!n) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, n.listingId))) return res.status(403).json({ message: "Agents only" });

    const update: any = { updatedAt: new Date() };
    for (const k of [
      "label",
      "salePrice",
      "mortgagePayoff",
      "commissionListPct",
      "commissionBuyerPct",
      "titleInsurance",
      "docStamps",
      "hoaProrations",
      "taxProrations",
      "homeWarranty",
      "repairs",
      "sellerConcessions",
      "otherFees",
      "isPrimary",
    ]) {
      if (k in req.body) update[k] = req.body[k];
    }
    const [updated] = await db.update(netSheets).set(update).where(eq(netSheets.id, n.id)).returning();
    res.json(updated);
  });

  app.delete("/api/net-sheets/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [n] = await db.select().from(netSheets).where(eq(netSheets.id, req.params.id));
    if (!n) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, n.listingId))) return res.status(403).json({ message: "Agents only" });
    await db.delete(netSheets).where(eq(netSheets.id, n.id));
    res.json({ ok: true });
  });
}
