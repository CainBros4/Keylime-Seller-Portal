import type { Express, Request, Response } from "express";
import path from "node:path";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "../db";
import { listings, documents, activities } from "@shared/schema";
import { upload, UPLOADS_DIR } from "../upload";

/**
 * Inbound email webhook for ingesting forwarded Dotloop / DocuSign / generic
 * signature-request emails as documents on a listing.
 *
 * Recommended provider: SendGrid Inbound Parse.
 *   1. Add an MX record for a subdomain (e.g. mail.listingdesk.app → mx.sendgrid.net @ priority 10)
 *   2. In SendGrid → Settings → Inbound Parse, add a host for that subdomain pointing to
 *      POST https://YOUR_APP_URL/api/inbound-email?secret=YOUR_SECRET
 *   3. Set INBOUND_WEBHOOK_SECRET env var to match
 *
 * Each listing exposes a unique forwarding address:
 *     docs+<token>@mail.listingdesk.app
 *
 * Forwarding a Dotloop signature email there pulls the PDF into Documents.
 *
 * Also compatible with Mailgun Routes (similar multipart payload) — only the
 * attachment field names differ slightly, which we handle.
 */

const INBOUND_DOMAIN = process.env.INBOUND_EMAIL_DOMAIN || "mail.listingdesk.app";
const INBOUND_SECRET = process.env.INBOUND_WEBHOOK_SECRET;

export function inboundEmailAddress(token: string): string {
  return `docs+${token}@${INBOUND_DOMAIN}`;
}

/**
 * Extract a recipient address from SendGrid's "to" field, which may look like:
 *   "Listings <docs+abc123@mail.listingdesk.app>"
 *   "docs+abc123@mail.listingdesk.app"
 *   '"Listings" <docs+abc123@mail.listingdesk.app>, other@x.com'
 */
function extractToken(toField: string): string | null {
  if (!toField) return null;
  // try every email-shaped substring
  const re = /docs\+([a-z0-9_-]+)@/gi;
  const m = re.exec(toField);
  if (m && m[1]) return m[1].toLowerCase();
  return null;
}

function categorizeFromSubject(subject: string): string {
  const s = (subject || "").toLowerCase();
  if (s.includes("dotloop") || s.includes("signature") || s.includes("docusign")) return "contract";
  if (s.includes("listing agreement")) return "listing_agreement";
  if (s.includes("disclosure")) return "seller_disclosure";
  if (s.includes("addendum")) return "addendum";
  if (s.includes("counter")) return "counter_offer";
  if (s.includes("repair")) return "repair_request";
  if (s.includes("inspection")) return "inspection_report";
  if (s.includes("closing disclosure") || s.includes(" cd ")) return "closing_disclosure";
  return "other";
}

export function registerInboundEmailRoutes(app: Express) {
  // GET — convenience endpoint so a curl can verify the URL works
  app.get("/api/inbound-email", (_req, res) => {
    res.json({ ok: true, message: "POST forwarded emails here (SendGrid Inbound Parse format)" });
  });

  // The actual webhook. SendGrid posts multipart/form-data with N attachment fields.
  // upload.any() captures every file regardless of field name.
  app.post("/api/inbound-email", upload.any(), async (req: Request, res: Response) => {
    try {
      // Optional shared-secret check
      if (INBOUND_SECRET) {
        const provided = (req.query.secret as string) || req.headers["x-inbound-secret"];
        if (provided !== INBOUND_SECRET) {
          console.warn("[inbound-email] rejected: bad secret");
          return res.status(401).json({ ok: false, error: "Unauthorized" });
        }
      }

      const toField = (req.body.to as string) || (req.body.recipient as string) || ""; // Mailgun uses "recipient"
      const fromField = (req.body.from as string) || (req.body.sender as string) || "";
      const subject = (req.body.subject as string) || "(no subject)";

      const token = extractToken(toField);
      if (!token) {
        console.warn(`[inbound-email] could not extract token from "${toField}"`);
        return res.status(400).json({ ok: false, error: "No listing token in recipient address" });
      }

      const [listing] = await db.select().from(listings).where(eq(listings.inboundEmailToken, token));
      if (!listing) {
        console.warn(`[inbound-email] unknown token: ${token}`);
        return res.status(404).json({ ok: false, error: "Listing not found for that token" });
      }

      const files = (req.files as Express.Multer.File[]) || [];
      const pdfAttachments = files.filter(
        (f) =>
          f.mimetype === "application/pdf" ||
          f.originalname.toLowerCase().endsWith(".pdf") ||
          f.mimetype.startsWith("image/") ||
          f.mimetype.includes("officedocument") ||
          f.mimetype.includes("msword"),
      );

      if (pdfAttachments.length === 0) {
        // Still log activity but no docs created
        await db.insert(activities).values({
          id: nanoid(),
          listingId: listing.id,
          userId: null,
          actorName: fromField || "Inbound email",
          action: "inbound_email_no_attachments",
          description: `Received email "${subject}" but no attachments to import.`,
        });
        // Clean up any captured non-attachment files (e.g. .eml previews)
        for (const f of files) {
          try {
            fs.unlinkSync(f.path);
          } catch {}
        }
        return res.json({ ok: true, attachmentsImported: 0 });
      }

      // Pick a system "uploader" — use the listing's agent if present, else creator
      const uploaderId = listing.agentId || listing.creatorId;
      if (!uploaderId) {
        // Defensive: shouldn't happen — clean up
        for (const f of pdfAttachments) {
          try {
            fs.unlinkSync(f.path);
          } catch {}
        }
        return res.status(400).json({ ok: false, error: "Listing has no owner to attribute upload to" });
      }

      const category = categorizeFromSubject(subject);
      const baseTitle = subject.replace(/^(fwd:|fw:|re:)\s*/i, "").trim() || "Inbound email";
      const isDotloop = /dotloop/i.test(subject) || /dotloop/i.test(fromField);

      for (const f of pdfAttachments) {
        const fileUrl = `/uploads/${path.basename(f.path)}`;
        const title =
          pdfAttachments.length > 1 ? `${baseTitle} — ${f.originalname}` : baseTitle;

        await db.insert(documents).values({
          id: nanoid(),
          listingId: listing.id,
          title,
          category: category as any,
          fileUrl,
          fileName: f.originalname,
          fileSize: f.size,
          mimeType: f.mimetype,
          needsSellerSig: isDotloop, // assume Dotloop forwards need a seller sig
          needsAgentSig: false,
          notes: `Imported via email from ${fromField}`,
          uploadedBy: uploaderId,
        });
      }

      await db.insert(activities).values({
        id: nanoid(),
        listingId: listing.id,
        userId: null,
        actorName: fromField || "Inbound email",
        action: "inbound_email_imported",
        description: `Imported ${pdfAttachments.length} attachment${pdfAttachments.length > 1 ? "s" : ""} from "${baseTitle}"`,
      });

      return res.json({ ok: true, attachmentsImported: pdfAttachments.length, listingId: listing.id });
    } catch (err: any) {
      console.error("[inbound-email] error:", err);
      // Always 2xx to avoid SendGrid retry storms on programmer errors
      return res.json({ ok: false, error: err?.message || "Internal error" });
    }
  });
}
