import type { Express, Request, Response } from "express";
import { nanoid } from "nanoid";
import { eq, and, desc, asc, gt, sql } from "drizzle-orm";
import { z } from "zod";
import path from "node:path";
import fs from "node:fs";
import { db } from "../db";
import {
  documents,
  documentViews,
  milestones,
  tasks,
  messages,
  messageReads,
  users,
  listings,
  marketingAssets,
} from "@shared/schema";
import { requireAuth, requireAgent, canAccessListing, isListingAgent } from "../auth";
import { upload, UPLOADS_DIR } from "../upload";
import { logActivity } from "./listings";

export function registerContentRoutes(app: Express) {
  // ==================================================================
  // DOCUMENTS
  // ==================================================================

  // List documents
  app.get("/api/listings/:id/documents", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });

    const docs = await db
      .select()
      .from(documents)
      .where(eq(documents.listingId, req.params.id))
      .orderBy(desc(documents.createdAt));

    // attach view info
    const result = await Promise.all(
      docs.map(async (d) => {
        const views = await db.select().from(documentViews).where(eq(documentViews.documentId, d.id));
        const uploader = (await db.select().from(users).where(eq(users.id, d.uploadedBy)))[0];
        return {
          ...d,
          uploaderName: uploader?.name || "Unknown",
          viewedBy: views.map((v) => ({ userId: v.userId, viewedAt: v.viewedAt })),
        };
      })
    );

    res.json(result);
  });

  // Upload a document
  app.post(
    "/api/listings/:id/documents",
    requireAuth,
    upload.single("file"),
    async (req: Request, res: Response) => {
      const user = req.user as any;
      if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
      if (!req.file) return res.status(400).json({ message: "No file uploaded" });

      const id = nanoid();
      const fileUrl = `/uploads/${req.file.filename}`;
      const [doc] = await db
        .insert(documents)
        .values({
          id,
          listingId: req.params.id,
          title: req.body.title || req.file.originalname,
          category: (req.body.category || "other") as any,
          fileUrl,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype,
          needsSellerSig: req.body.needsSellerSig === "true",
          needsAgentSig: req.body.needsAgentSig === "true",
          notes: req.body.notes || null,
          uploadedBy: user.id,
        })
        .returning();

      await logActivity({
        listingId: req.params.id,
        userId: user.id,
        actorName: user.name,
        action: "uploaded_document",
        description: `Uploaded "${doc.title}"`,
        targetType: "document",
        targetId: doc.id,
      });

      res.json(doc);
    }
  );

  // Update doc metadata (category, sig status, notes)
  app.patch("/api/documents/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [doc] = await db.select().from(documents).where(eq(documents.id, req.params.id));
    if (!doc) return res.status(404).json({ message: "Not found" });
    if (!(await canAccessListing(user.id, doc.listingId))) return res.status(404).json({ message: "Not found" });

    const allowed: any = {};
    for (const k of ["title", "category", "needsSellerSig", "needsAgentSig", "notes"]) {
      if (k in req.body) allowed[k] = req.body[k];
    }

    const [updated] = await db.update(documents).set(allowed).where(eq(documents.id, doc.id)).returning();
    res.json(updated);
  });

  // Mark signed
  app.post("/api/documents/:id/sign", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [doc] = await db.select().from(documents).where(eq(documents.id, req.params.id));
    if (!doc) return res.status(404).json({ message: "Not found" });
    if (!(await canAccessListing(user.id, doc.listingId))) return res.status(404).json({ message: "Not found" });

    const update: any = {};
    if (user.role === "seller" && doc.needsSellerSig && !doc.sellerSignedAt) {
      update.sellerSignedAt = new Date();
    } else if (user.role === "agent" && doc.needsAgentSig && !doc.agentSignedAt) {
      update.agentSignedAt = new Date();
    } else {
      return res.status(400).json({ message: "Nothing to sign for your role" });
    }

    const [updated] = await db.update(documents).set(update).where(eq(documents.id, doc.id)).returning();

    await logActivity({
      listingId: doc.listingId,
      userId: user.id,
      actorName: user.name,
      action: "signed_document",
      description: `${user.name} signed "${doc.title}"`,
      targetType: "document",
      targetId: doc.id,
    });

    res.json(updated);
  });

  // Track viewing
  app.post("/api/documents/:id/view", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [doc] = await db.select().from(documents).where(eq(documents.id, req.params.id));
    if (!doc) return res.status(404).json({ message: "Not found" });
    if (!(await canAccessListing(user.id, doc.listingId))) return res.status(404).json({ message: "Not found" });

    await db
      .insert(documentViews)
      .values({ documentId: doc.id, userId: user.id, viewedAt: new Date() })
      .onConflictDoUpdate({
        target: [documentViews.documentId, documentViews.userId],
        set: { viewedAt: new Date() },
      });

    res.json({ ok: true });
  });

  // Delete document
  app.delete("/api/documents/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [doc] = await db.select().from(documents).where(eq(documents.id, req.params.id));
    if (!doc) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, doc.listingId))) return res.status(403).json({ message: "Agents only" });

    await db.delete(documents).where(eq(documents.id, doc.id));
    // best-effort file removal
    try {
      const p = path.resolve(UPLOADS_DIR, path.basename(doc.fileUrl));
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {}
    res.json({ ok: true });
  });

  // ==================================================================
  // MILESTONES
  // ==================================================================
  app.get("/api/listings/:id/milestones", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(milestones)
      .where(eq(milestones.listingId, req.params.id))
      .orderBy(asc(milestones.sortOrder), asc(milestones.dueDate));
    res.json(rows);
  });

  const milestoneInput = z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    phase: z.enum(["pre_listing", "active", "under_contract", "closing", "post_closing"]).optional(),
    dueDate: z.string().optional().nullable(),
    assignee: z.enum(["agent", "seller", "both", "vendor"]).optional(),
    isCritical: z.boolean().optional(),
    notes: z.string().optional(),
  });

  app.post("/api/listings/:id/milestones", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await isListingAgent(user.id, req.params.id))) return res.status(403).json({ message: "Agents only" });
    const parsed = milestoneInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid input" });

    const [m] = await db
      .insert(milestones)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        title: parsed.data.title,
        description: parsed.data.description,
        phase: (parsed.data.phase as any) ?? "pre_listing",
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
        assignee: (parsed.data.assignee as any) ?? "agent",
        isCritical: parsed.data.isCritical ?? false,
        notes: parsed.data.notes,
      })
      .returning();
    res.json(m);
  });

  app.patch("/api/milestones/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [m] = await db.select().from(milestones).where(eq(milestones.id, req.params.id));
    if (!m) return res.status(404).json({ message: "Not found" });

    // Sellers can only mark complete on their own assigned milestones; agents can edit everything.
    const isAgent = await isListingAgent(user.id, m.listingId);
    const canTouch = await canAccessListing(user.id, m.listingId);
    if (!canTouch) return res.status(404).json({ message: "Not found" });
    if (!isAgent) {
      const onlyCompleting = Object.keys(req.body).every((k) => k === "completed");
      if (!onlyCompleting) return res.status(403).json({ message: "Agents only" });
      if (m.assignee !== "seller" && m.assignee !== "both") return res.status(403).json({ message: "Not your task" });
    }

    const update: any = { updatedAt: new Date() };
    if ("title" in req.body) update.title = req.body.title;
    if ("description" in req.body) update.description = req.body.description;
    if ("dueDate" in req.body) update.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    if ("assignee" in req.body) update.assignee = req.body.assignee;
    if ("isCritical" in req.body) update.isCritical = req.body.isCritical;
    if ("notes" in req.body) update.notes = req.body.notes;
    if ("phase" in req.body) update.phase = req.body.phase;
    if ("completed" in req.body) {
      update.completedAt = req.body.completed ? new Date() : null;
    }

    const [updated] = await db.update(milestones).set(update).where(eq(milestones.id, m.id)).returning();

    if ("completed" in req.body && req.body.completed) {
      await logActivity({
        listingId: m.listingId,
        userId: user.id,
        actorName: user.name,
        action: "completed_milestone",
        description: `${user.name} completed: ${m.title}`,
        targetType: "milestone",
        targetId: m.id,
      });
    }
    if ("dueDate" in req.body && isAgent) {
      await logActivity({
        listingId: m.listingId,
        userId: user.id,
        actorName: user.name,
        action: "updated_milestone_date",
        description: `Updated due date for "${m.title}"`,
        targetType: "milestone",
        targetId: m.id,
      });
    }

    res.json(updated);
  });

  app.delete("/api/milestones/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [m] = await db.select().from(milestones).where(eq(milestones.id, req.params.id));
    if (!m) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, m.listingId))) return res.status(403).json({ message: "Agents only" });
    await db.delete(milestones).where(eq(milestones.id, m.id));
    res.json({ ok: true });
  });

  // ==================================================================
  // TASKS
  // ==================================================================
  app.get("/api/listings/:id/tasks", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(tasks)
      .where(eq(tasks.listingId, req.params.id))
      .orderBy(asc(tasks.completedAt), asc(tasks.dueDate));
    res.json(rows);
  });

  app.post("/api/listings/:id/tasks", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const [t] = await db
      .insert(tasks)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        title: req.body.title,
        description: req.body.description,
        assignee: req.body.assignee || "seller",
        priority: req.body.priority || "normal",
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        createdBy: user.id,
      })
      .returning();
    res.json(t);
  });

  app.patch("/api/tasks/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [t] = await db.select().from(tasks).where(eq(tasks.id, req.params.id));
    if (!t) return res.status(404).json({ message: "Not found" });
    if (!(await canAccessListing(user.id, t.listingId))) return res.status(404).json({ message: "Not found" });

    const update: any = {};
    for (const k of ["title", "description", "assignee", "priority"]) {
      if (k in req.body) update[k] = req.body[k];
    }
    if ("dueDate" in req.body) update.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    if ("completed" in req.body) {
      update.completedAt = req.body.completed ? new Date() : null;
      update.completedBy = req.body.completed ? user.id : null;
    }

    const [updated] = await db.update(tasks).set(update).where(eq(tasks.id, t.id)).returning();
    res.json(updated);
  });

  app.delete("/api/tasks/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [t] = await db.select().from(tasks).where(eq(tasks.id, req.params.id));
    if (!t) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, t.listingId))) return res.status(403).json({ message: "Agents only" });
    await db.delete(tasks).where(eq(tasks.id, t.id));
    res.json({ ok: true });
  });

  // ==================================================================
  // CHAT
  // ==================================================================
  app.get("/api/listings/:id/messages", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });

    const since = req.query.since ? new Date(String(req.query.since)) : null;
    const rows = await db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.listingId, req.params.id),
          since ? gt(messages.createdAt, since) : sql`1=1`
        )
      )
      .orderBy(asc(messages.createdAt))
      .limit(500);

    // attach sender info
    const senderIds = Array.from(new Set(rows.map((m) => m.senderId)));
    const senders =
      senderIds.length > 0
        ? await db.select().from(users).where(sql`${users.id} IN ${senderIds}`)
        : [];
    const senderMap = new Map(senders.map((s) => [s.id, { name: s.name, role: s.role, avatarColor: s.avatarColor }]));
    res.json(rows.map((m) => ({ ...m, sender: senderMap.get(m.senderId) })));
  });

  app.post("/api/listings/:id/messages", requireAuth, upload.single("attachment"), async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });

    const body = (req.body.body || "").trim();
    if (!body && !req.file) return res.status(400).json({ message: "Empty message" });

    const [msg] = await db
      .insert(messages)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        senderId: user.id,
        body,
        attachmentUrl: req.file ? `/uploads/${req.file.filename}` : null,
        attachmentName: req.file ? req.file.originalname : null,
      })
      .returning();

    // Also mark this user as read up to now
    await db
      .insert(messageReads)
      .values({ listingId: req.params.id, userId: user.id, lastReadAt: new Date() })
      .onConflictDoUpdate({
        target: [messageReads.listingId, messageReads.userId],
        set: { lastReadAt: new Date() },
      });

    res.json({ ...msg, sender: { name: user.name, role: user.role, avatarColor: user.avatarColor } });
  });

  app.post("/api/listings/:id/messages/read", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    await db
      .insert(messageReads)
      .values({ listingId: req.params.id, userId: user.id, lastReadAt: new Date() })
      .onConflictDoUpdate({
        target: [messageReads.listingId, messageReads.userId],
        set: { lastReadAt: new Date() },
      });
    res.json({ ok: true });
  });

  // ==================================================================
  // MARKETING ASSETS (photos, etc.)
  // ==================================================================
  app.get("/api/listings/:id/marketing", requireAuth, async (req, res) => {
    const user = req.user as any;
    if (!(await canAccessListing(user.id, req.params.id))) return res.status(404).json({ message: "Not found" });
    const rows = await db
      .select()
      .from(marketingAssets)
      .where(eq(marketingAssets.listingId, req.params.id))
      .orderBy(asc(marketingAssets.sortOrder), asc(marketingAssets.createdAt));
    res.json(rows);
  });

  app.post("/api/listings/:id/marketing", requireAuth, upload.single("file"), async (req, res) => {
    const user = req.user as any;
    if (!(await isListingAgent(user.id, req.params.id))) return res.status(403).json({ message: "Agents only" });
    if (!req.file && !req.body.externalUrl) return res.status(400).json({ message: "File or externalUrl required" });

    const [a] = await db
      .insert(marketingAssets)
      .values({
        id: nanoid(),
        listingId: req.params.id,
        type: (req.body.type || "photo") as any,
        fileUrl: req.file ? `/uploads/${req.file.filename}` : "",
        fileName: req.file?.originalname,
        externalUrl: req.body.externalUrl || null,
        caption: req.body.caption,
        uploadedBy: user.id,
      })
      .returning();
    res.json(a);
  });

  app.post("/api/marketing/:id/approve", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [a] = await db.select().from(marketingAssets).where(eq(marketingAssets.id, req.params.id));
    if (!a) return res.status(404).json({ message: "Not found" });
    if (!(await canAccessListing(user.id, a.listingId))) return res.status(404).json({ message: "Not found" });
    if (user.role !== "seller") return res.status(403).json({ message: "Sellers approve photos" });

    const [updated] = await db
      .update(marketingAssets)
      .set({ approvedAt: new Date(), approvedBy: user.id })
      .where(eq(marketingAssets.id, a.id))
      .returning();

    await logActivity({
      listingId: a.listingId,
      userId: user.id,
      actorName: user.name,
      action: "approved_asset",
      description: `Approved ${a.type}`,
      targetType: "marketing_asset",
      targetId: a.id,
    });

    res.json(updated);
  });

  app.delete("/api/marketing/:id", requireAuth, async (req, res) => {
    const user = req.user as any;
    const [a] = await db.select().from(marketingAssets).where(eq(marketingAssets.id, req.params.id));
    if (!a) return res.status(404).json({ message: "Not found" });
    if (!(await isListingAgent(user.id, a.listingId))) return res.status(403).json({ message: "Agents only" });
    await db.delete(marketingAssets).where(eq(marketingAssets.id, a.id));
    res.json({ ok: true });
  });
}
