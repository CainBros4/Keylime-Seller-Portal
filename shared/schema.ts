import { sqliteTable, text, integer, real, primaryKey } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
import { z } from "zod";

// ===========================================================================
// Users — agents (with password login) and sellers (invited, magic-link)
// ===========================================================================
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for sellers who use magic link
  name: text("name").notNull(),
  phone: text("phone"),
  role: text("role", { enum: ["agent", "seller"] }).notNull(),
  brokerage: text("brokerage"), // agents
  licenseNumber: text("license_number"), // agents
  avatarColor: text("avatar_color"), // hex, used for chat bubble accents
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Listings — one per property; the "portal"
// ===========================================================================
export const listings = sqliteTable("listings", {
  id: text("id").primaryKey(),
  agentId: text("agent_id").references(() => users.id),
  creatorId: text("creator_id").references(() => users.id),
  inboundEmailToken: text("inbound_email_token").unique(),

  // address
  address1: text("address1").notNull(),
  address2: text("address2"),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zip: text("zip").notNull(),

  // listing details
  status: text("status", {
    enum: ["pre_listing", "coming_soon", "active", "under_contract", "pending", "closed", "withdrawn", "expired"],
  })
    .notNull()
    .default("pre_listing"),
  listPrice: integer("list_price"), // cents
  mlsNumber: text("mls_number"),

  beds: integer("beds"),
  baths: real("baths"),
  sqft: integer("sqft"),
  lotSize: text("lot_size"),
  yearBuilt: integer("year_built"),
  propertyType: text("property_type"), // single_family, condo, townhouse, etc.

  // external syndication
  zillowUrl: text("zillow_url"),
  redfinUrl: text("redfin_url"),
  realtorUrl: text("realtor_url"),
  mlsUrl: text("mls_url"),

  // key transaction dates (under contract)
  effectiveDate: integer("effective_date", { mode: "timestamp" }),
  inspectionEndDate: integer("inspection_end_date", { mode: "timestamp" }),
  appraisalDueDate: integer("appraisal_due_date", { mode: "timestamp" }),
  loanContingencyDate: integer("loan_contingency_date", { mode: "timestamp" }),
  titleCommitmentDate: integer("title_commitment_date", { mode: "timestamp" }),
  closingDate: integer("closing_date", { mode: "timestamp" }),

  // pricing context
  initialListPrice: integer("initial_list_price"), // cents — for tracking price changes
  mortgagePayoff: integer("mortgage_payoff"), // cents — for net sheet
  hoaDues: integer("hoa_dues"), // cents/month
  hoaName: text("hoa_name"),

  // listing strategy notes (agent-private if needed; for MVP both can see)
  notes: text("notes"),
  coverPhotoUrl: text("cover_photo_url"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// listingSellers — link sellers to listings (a couple can co-own)
// ===========================================================================
export const listingSellers = sqliteTable(
  "listing_sellers",
  {
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    addedAt: integer("added_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s','now'))`),
  },
  (t) => ({ pk: primaryKey({ columns: [t.listingId, t.userId] }) })
);

// ===========================================================================
// Seller invites — magic links for sellers to access the portal
// ===========================================================================
export const invites = sqliteTable("invites", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  name: text("name").notNull(),
  role: text("role", { enum: ["seller", "agent"] }).notNull().default("seller"),
  token: text("token").notNull().unique(),
  status: text("status", { enum: ["pending", "accepted", "revoked"] })
    .notNull()
    .default("pending"),
  invitedBy: text("invited_by")
    .notNull()
    .references(() => users.id),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  acceptedAt: integer("accepted_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Documents
// ===========================================================================
export const documents = sqliteTable("documents", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),

  title: text("title").notNull(),
  category: text("category", {
    enum: [
      "listing_agreement",
      "seller_disclosure",
      "lead_paint",
      "hoa",
      "mortgage_payoff",
      "title",
      "survey",
      "permits",
      "inspection_report",
      "offer",
      "contract",
      "addendum",
      "counter_offer",
      "repair_request",
      "repair_addendum",
      "closing_disclosure",
      "wire_instructions",
      "marketing",
      "photos",
      "other",
    ],
  })
    .notNull()
    .default("other"),

  fileUrl: text("file_url").notNull(),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),

  // signature workflow
  needsSellerSig: integer("needs_seller_sig", { mode: "boolean" }).notNull().default(false),
  needsAgentSig: integer("needs_agent_sig", { mode: "boolean" }).notNull().default(false),
  sellerSignedAt: integer("seller_signed_at", { mode: "timestamp" }),
  agentSignedAt: integer("agent_signed_at", { mode: "timestamp" }),

  // versioning
  version: integer("version").notNull().default(1),
  replacedBy: text("replaced_by"), // id of newer doc that supersedes this

  // metadata
  notes: text("notes"),
  uploadedBy: text("uploaded_by")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Document views — read receipts
// ===========================================================================
export const documentViews = sqliteTable(
  "document_views",
  {
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    viewedAt: integer("viewed_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s','now'))`),
  },
  (t) => ({ pk: primaryKey({ columns: [t.documentId, t.userId] }) })
);

// ===========================================================================
// Timeline / Milestones — adjustable by agent, visible to seller
// ===========================================================================
export const milestones = sqliteTable("milestones", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),

  title: text("title").notNull(),
  description: text("description"),
  phase: text("phase", {
    enum: ["pre_listing", "active", "under_contract", "closing", "post_closing"],
  })
    .notNull()
    .default("pre_listing"),
  dueDate: integer("due_date", { mode: "timestamp" }),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  assignee: text("assignee", { enum: ["agent", "seller", "both", "vendor"] })
    .notNull()
    .default("agent"),
  vendorId: text("vendor_id"), // if assignee==vendor
  sortOrder: integer("sort_order").notNull().default(0),
  isCritical: integer("is_critical", { mode: "boolean" }).notNull().default(false), // hard deadline (contractual)
  notes: text("notes"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Chat messages
// ===========================================================================
export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  senderId: text("sender_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  attachmentUrl: text("attachment_url"),
  attachmentName: text("attachment_name"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// Last-read marker for "unread count" per user per listing
export const messageReads = sqliteTable(
  "message_reads",
  {
    listingId: text("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    lastReadAt: integer("last_read_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(strftime('%s','now'))`),
  },
  (t) => ({ pk: primaryKey({ columns: [t.listingId, t.userId] }) })
);

// ===========================================================================
// Vendors — the rolodex. Can be agent-global or per-listing.
// ===========================================================================
export const vendors = sqliteTable("vendors", {
  id: text("id").primaryKey(),
  agentId: text("agent_id") // owner of the rolodex entry
    .notNull()
    .references(() => users.id),
  listingId: text("listing_id").references(() => listings.id, { onDelete: "cascade" }), // null = global rolodex

  companyName: text("company_name").notNull(),
  contactName: text("contact_name"),
  role: text("role", {
    enum: [
      "photographer",
      "drone",
      "matterport_3d",
      "stager",
      "cleaner",
      "landscaper",
      "painter",
      "handyman",
      "pest_inspector",
      "home_inspector",
      "roof_inspector",
      "hvac",
      "plumber",
      "electrician",
      "pool_service",
      "title_company",
      "closing_attorney",
      "surveyor",
      "appraiser",
      "lender",
      "home_warranty",
      "mover",
      "junk_removal",
      "sign_install",
      "lockbox",
      "other",
    ],
  }).notNull(),
  email: text("email"),
  phone: text("phone"),
  website: text("website"),
  notes: text("notes"),

  // engagement state (for per-listing)
  status: text("status", {
    enum: ["recommended", "contacted", "scheduled", "completed", "declined"],
  }),
  scheduledAt: integer("scheduled_at", { mode: "timestamp" }),
  costCents: integer("cost_cents"),

  // recommended-from-rolodex: link back to the global rolodex entry
  fromRolodexId: text("from_rolodex_id"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Showings (private showings booked by buyer agents)
// ===========================================================================
export const showings = sqliteTable("showings", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  scheduledAt: integer("scheduled_at", { mode: "timestamp" }).notNull(),
  durationMin: integer("duration_min").default(30),
  buyerAgentName: text("buyer_agent_name"),
  buyerAgentBrokerage: text("buyer_agent_brokerage"),
  buyerAgentEmail: text("buyer_agent_email"),
  buyerAgentPhone: text("buyer_agent_phone"),
  status: text("status", {
    enum: ["requested", "confirmed", "completed", "cancelled", "no_show"],
  })
    .notNull()
    .default("requested"),
  feedback: text("feedback"),
  feedbackRating: integer("feedback_rating"), // 1-5
  feedbackPriceOpinion: text("feedback_price_opinion", {
    enum: ["overpriced", "fair", "underpriced"],
  }),
  feedbackInterest: text("feedback_interest", {
    enum: ["very_interested", "somewhat", "not_interested"],
  }),
  isOpenHouse: integer("is_open_house", { mode: "boolean" }).notNull().default(false),
  attendeesCount: integer("attendees_count"), // for open houses

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Offers
// ===========================================================================
export const offers = sqliteTable("offers", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),

  buyerName: text("buyer_name").notNull(),
  buyerAgentName: text("buyer_agent_name"),
  buyerAgentBrokerage: text("buyer_agent_brokerage"),
  buyerAgentPhone: text("buyer_agent_phone"),
  buyerAgentEmail: text("buyer_agent_email"),

  offerAmount: integer("offer_amount").notNull(), // cents
  financing: text("financing", {
    enum: ["cash", "conventional", "fha", "va", "usda", "other"],
  }).notNull(),
  earnestMoney: integer("earnest_money"), // cents
  downPayment: integer("down_payment"), // cents

  inspectionPeriodDays: integer("inspection_period_days"),
  financingContingencyDays: integer("financing_contingency_days"),
  appraisalContingency: integer("appraisal_contingency", { mode: "boolean" }).notNull().default(true),

  closingDate: integer("closing_date", { mode: "timestamp" }),
  preferredOccupancy: text("preferred_occupancy"), // immediate, 30 day post-close, etc.

  // seller-paid concessions/closing-cost help, cents
  sellerConcessions: integer("seller_concessions"),

  status: text("status", {
    enum: ["received", "countered", "accepted", "rejected", "expired", "withdrawn"],
  })
    .notNull()
    .default("received"),

  documentId: text("document_id"), // link to uploaded offer pdf
  notes: text("notes"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Net sheet — calculated from listing fields + saved overrides
// ===========================================================================
export const netSheets = sqliteTable("net_sheets", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  label: text("label").notNull(), // e.g. "List price scenario", "Offer #1 — Jenkins"

  salePrice: integer("sale_price").notNull(), // cents
  mortgagePayoff: integer("mortgage_payoff").notNull().default(0),
  commissionListPct: real("commission_list_pct").notNull().default(3.0),
  commissionBuyerPct: real("commission_buyer_pct").notNull().default(3.0),
  titleInsurance: integer("title_insurance").notNull().default(0),
  docStamps: integer("doc_stamps").notNull().default(0), // FL: $7 per $1000 of sale price = .0070
  hoaProrations: integer("hoa_prorations").notNull().default(0),
  taxProrations: integer("tax_prorations").notNull().default(0),
  homeWarranty: integer("home_warranty").notNull().default(0),
  repairs: integer("repairs").notNull().default(0),
  sellerConcessions: integer("seller_concessions").notNull().default(0),
  otherFees: integer("other_fees").notNull().default(0),
  // computed: estimatedProceeds = salePrice - all above

  isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Tasks — granular to-dos. Sit alongside milestones for daily work.
// ===========================================================================
export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),

  title: text("title").notNull(),
  description: text("description"),
  assignee: text("assignee", { enum: ["agent", "seller", "both"] })
    .notNull()
    .default("seller"),
  dueDate: integer("due_date", { mode: "timestamp" }),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  completedBy: text("completed_by").references(() => users.id),
  priority: text("priority", { enum: ["low", "normal", "high"] })
    .notNull()
    .default("normal"),

  createdBy: text("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Activity log — audit trail; powers "what's been happening" feed
// ===========================================================================
export const activities = sqliteTable("activities", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id),
  actorName: text("actor_name").notNull(), // denormalized for resilience
  action: text("action").notNull(), // e.g., "uploaded_document", "completed_milestone"
  description: text("description").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Marketing assets — photos, videos, 3D tours; with seller approval
// ===========================================================================
export const marketingAssets = sqliteTable("marketing_assets", {
  id: text("id").primaryKey(),
  listingId: text("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  type: text("type", {
    enum: ["photo", "drone_photo", "video", "drone_video", "matterport", "floor_plan", "flyer", "social_post"],
  }).notNull(),
  fileUrl: text("file_url").notNull(),
  fileName: text("file_name"),
  caption: text("caption"),
  externalUrl: text("external_url"), // for matterport/youtube embeds
  approvedAt: integer("approved_at", { mode: "timestamp" }), // seller approval
  approvedBy: text("approved_by").references(() => users.id),
  sortOrder: integer("sort_order").notNull().default(0),
  uploadedBy: text("uploaded_by")
    .notNull()
    .references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(strftime('%s','now'))`),
});

// ===========================================================================
// Insert/Select Zod schemas (for API validation)
// ===========================================================================
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertListingSchema = createInsertSchema(listings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertMilestoneSchema = createInsertSchema(milestones).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertVendorSchema = createInsertSchema(vendors).omit({ id: true, createdAt: true });
export const insertShowingSchema = createInsertSchema(showings).omit({ id: true, createdAt: true });
export const insertOfferSchema = createInsertSchema(offers).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, createdAt: true });
export const insertNetSheetSchema = createInsertSchema(netSheets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// ===========================================================================
// TS types
// ===========================================================================
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type Milestone = typeof milestones.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type Showing = typeof showings.$inferSelect;
export type Offer = typeof offers.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type NetSheet = typeof netSheets.$inferSelect;
export type Invite = typeof invites.$inferSelect;
export type MarketingAsset = typeof marketingAssets.$inferSelect;

// ===========================================================================
// Roles & helpers
// ===========================================================================
export const VENDOR_ROLES = [
  { value: "photographer", label: "Photographer" },
  { value: "drone", label: "Drone / Aerial" },
  { value: "matterport_3d", label: "3D Tour (Matterport)" },
  { value: "stager", label: "Stager" },
  { value: "cleaner", label: "Cleaner" },
  { value: "landscaper", label: "Landscaper" },
  { value: "painter", label: "Painter" },
  { value: "handyman", label: "Handyman" },
  { value: "pest_inspector", label: "Pest / WDO Inspector" },
  { value: "home_inspector", label: "Home Inspector" },
  { value: "roof_inspector", label: "Roof Inspector" },
  { value: "hvac", label: "HVAC" },
  { value: "plumber", label: "Plumber" },
  { value: "electrician", label: "Electrician" },
  { value: "pool_service", label: "Pool Service" },
  { value: "title_company", label: "Title Company" },
  { value: "closing_attorney", label: "Closing Attorney" },
  { value: "surveyor", label: "Surveyor" },
  { value: "appraiser", label: "Appraiser" },
  { value: "lender", label: "Lender" },
  { value: "home_warranty", label: "Home Warranty" },
  { value: "mover", label: "Mover" },
  { value: "junk_removal", label: "Junk Removal" },
  { value: "sign_install", label: "Sign Install" },
  { value: "lockbox", label: "Lockbox" },
  { value: "other", label: "Other" },
] as const;

export const DOCUMENT_CATEGORIES = [
  { value: "listing_agreement", label: "Listing Agreement", phase: "pre_listing" },
  { value: "seller_disclosure", label: "Seller's Property Disclosure", phase: "pre_listing" },
  { value: "lead_paint", label: "Lead-Based Paint Disclosure", phase: "pre_listing" },
  { value: "hoa", label: "HOA Documents / Estoppel", phase: "pre_listing" },
  { value: "mortgage_payoff", label: "Mortgage Payoff Statement", phase: "pre_listing" },
  { value: "survey", label: "Survey", phase: "pre_listing" },
  { value: "permits", label: "Permit History", phase: "pre_listing" },
  { value: "title", label: "Title / Preliminary Title", phase: "pre_listing" },
  { value: "marketing", label: "Marketing Materials", phase: "active" },
  { value: "photos", label: "Listing Photos", phase: "active" },
  { value: "offer", label: "Offer", phase: "offers" },
  { value: "counter_offer", label: "Counter Offer", phase: "offers" },
  { value: "contract", label: "Executed Contract", phase: "under_contract" },
  { value: "addendum", label: "Addendum", phase: "under_contract" },
  { value: "inspection_report", label: "Inspection Report", phase: "under_contract" },
  { value: "repair_request", label: "Repair Request", phase: "under_contract" },
  { value: "repair_addendum", label: "Repair Addendum / Response", phase: "under_contract" },
  { value: "closing_disclosure", label: "Closing Disclosure (CD)", phase: "closing" },
  { value: "wire_instructions", label: "Wire Instructions", phase: "closing" },
  { value: "other", label: "Other", phase: "other" },
] as const;

export const PHASE_LABELS: Record<string, string> = {
  pre_listing: "Pre-Listing",
  active: "Active Listing",
  under_contract: "Under Contract",
  closing: "Closing",
  post_closing: "Post-Closing",
};

export const STATUS_LABELS: Record<string, string> = {
  pre_listing: "Pre-Listing",
  coming_soon: "Coming Soon",
  active: "Active",
  under_contract: "Under Contract",
  pending: "Pending",
  closed: "Closed",
  withdrawn: "Withdrawn",
  expired: "Expired",
};
