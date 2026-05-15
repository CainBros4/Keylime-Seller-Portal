import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@shared/schema";
import path from "node:path";
import fs from "node:fs";

const DB_PATH = process.env.DATABASE_URL || path.resolve("data", "listingdesk.db");
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
export const rawDb = sqlite;

// Run schema setup. Idempotent — uses CREATE TABLE IF NOT EXISTS.
// For an MVP we hand-write CREATE TABLE statements rather than running
// drizzle-kit migrations on boot. Keep this in lockstep with shared/schema.ts.
export function initSchema() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL,
      brokerage TEXT,
      license_number TEXT,
      avatar_color TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS listings (
      id TEXT PRIMARY KEY,
      agent_id TEXT REFERENCES users(id),
      creator_id TEXT REFERENCES users(id),
      inbound_email_token TEXT UNIQUE,
      address1 TEXT NOT NULL,
      address2 TEXT,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      zip TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pre_listing',
      list_price INTEGER,
      mls_number TEXT,
      beds INTEGER,
      baths REAL,
      sqft INTEGER,
      lot_size TEXT,
      year_built INTEGER,
      property_type TEXT,
      zillow_url TEXT,
      redfin_url TEXT,
      realtor_url TEXT,
      mls_url TEXT,
      effective_date INTEGER,
      inspection_end_date INTEGER,
      appraisal_due_date INTEGER,
      loan_contingency_date INTEGER,
      title_commitment_date INTEGER,
      closing_date INTEGER,
      initial_list_price INTEGER,
      mortgage_payoff INTEGER,
      hoa_dues INTEGER,
      hoa_name TEXT,
      notes TEXT,
      cover_photo_url TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS listing_sellers (
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      added_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      PRIMARY KEY (listing_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS invites (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'seller',
      token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending',
      invited_by TEXT NOT NULL REFERENCES users(id),
      expires_at INTEGER NOT NULL,
      accepted_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      file_url TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER,
      mime_type TEXT,
      needs_seller_sig INTEGER NOT NULL DEFAULT 0,
      needs_agent_sig INTEGER NOT NULL DEFAULT 0,
      seller_signed_at INTEGER,
      agent_signed_at INTEGER,
      version INTEGER NOT NULL DEFAULT 1,
      replaced_by TEXT,
      notes TEXT,
      uploaded_by TEXT NOT NULL REFERENCES users(id),
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS document_views (
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      viewed_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      PRIMARY KEY (document_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS milestones (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      phase TEXT NOT NULL DEFAULT 'pre_listing',
      due_date INTEGER,
      completed_at INTEGER,
      assignee TEXT NOT NULL DEFAULT 'agent',
      vendor_id TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_critical INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id),
      body TEXT NOT NULL,
      attachment_url TEXT,
      attachment_name TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS message_reads (
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      last_read_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      PRIMARY KEY (listing_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL REFERENCES users(id),
      listing_id TEXT REFERENCES listings(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL,
      contact_name TEXT,
      role TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      website TEXT,
      notes TEXT,
      status TEXT,
      scheduled_at INTEGER,
      cost_cents INTEGER,
      from_rolodex_id TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS showings (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      scheduled_at INTEGER NOT NULL,
      duration_min INTEGER DEFAULT 30,
      buyer_agent_name TEXT,
      buyer_agent_brokerage TEXT,
      buyer_agent_email TEXT,
      buyer_agent_phone TEXT,
      status TEXT NOT NULL DEFAULT 'requested',
      feedback TEXT,
      feedback_rating INTEGER,
      feedback_price_opinion TEXT,
      feedback_interest TEXT,
      is_open_house INTEGER NOT NULL DEFAULT 0,
      attendees_count INTEGER,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS offers (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      buyer_name TEXT NOT NULL,
      buyer_agent_name TEXT,
      buyer_agent_brokerage TEXT,
      buyer_agent_phone TEXT,
      buyer_agent_email TEXT,
      offer_amount INTEGER NOT NULL,
      financing TEXT NOT NULL,
      earnest_money INTEGER,
      down_payment INTEGER,
      inspection_period_days INTEGER,
      financing_contingency_days INTEGER,
      appraisal_contingency INTEGER NOT NULL DEFAULT 1,
      closing_date INTEGER,
      preferred_occupancy TEXT,
      seller_concessions INTEGER,
      status TEXT NOT NULL DEFAULT 'received',
      document_id TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS net_sheets (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      sale_price INTEGER NOT NULL,
      mortgage_payoff INTEGER NOT NULL DEFAULT 0,
      commission_list_pct REAL NOT NULL DEFAULT 3.0,
      commission_buyer_pct REAL NOT NULL DEFAULT 3.0,
      title_insurance INTEGER NOT NULL DEFAULT 0,
      doc_stamps INTEGER NOT NULL DEFAULT 0,
      hoa_prorations INTEGER NOT NULL DEFAULT 0,
      tax_prorations INTEGER NOT NULL DEFAULT 0,
      home_warranty INTEGER NOT NULL DEFAULT 0,
      repairs INTEGER NOT NULL DEFAULT 0,
      seller_concessions INTEGER NOT NULL DEFAULT 0,
      other_fees INTEGER NOT NULL DEFAULT 0,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      assignee TEXT NOT NULL DEFAULT 'seller',
      due_date INTEGER,
      completed_at INTEGER,
      completed_by TEXT REFERENCES users(id),
      priority TEXT NOT NULL DEFAULT 'normal',
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id),
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      description TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS marketing_assets (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_name TEXT,
      caption TEXT,
      external_url TEXT,
      approved_at INTEGER,
      approved_by TEXT REFERENCES users(id),
      sort_order INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL REFERENCES users(id),
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE INDEX IF NOT EXISTS idx_listings_agent ON listings(agent_id);
    CREATE INDEX IF NOT EXISTS idx_documents_listing ON documents(listing_id);
    CREATE INDEX IF NOT EXISTS idx_milestones_listing ON milestones(listing_id);
    CREATE INDEX IF NOT EXISTS idx_messages_listing ON messages(listing_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_offers_listing ON offers(listing_id);
    CREATE INDEX IF NOT EXISTS idx_showings_listing ON showings(listing_id, scheduled_at);
    CREATE INDEX IF NOT EXISTS idx_activities_listing ON activities(listing_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_tasks_listing ON tasks(listing_id);
    CREATE INDEX IF NOT EXISTS idx_vendors_listing ON vendors(agent_id, listing_id);
    CREATE INDEX IF NOT EXISTS idx_listing_sellers_user ON listing_sellers(user_id);
  `);

  // Idempotent migrations for live DBs deployed before these columns existed.
  // SQLite doesn't support IF NOT EXISTS on ALTER, so we sniff first.
  const cols = sqlite.prepare(`PRAGMA table_info(listings)`).all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has("creator_id")) {
    sqlite.exec(`ALTER TABLE listings ADD COLUMN creator_id TEXT REFERENCES users(id)`);
  }
  if (!colNames.has("inbound_email_token")) {
    sqlite.exec(`ALTER TABLE listings ADD COLUMN inbound_email_token TEXT`);
    sqlite.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_listings_inbound_email_token ON listings(inbound_email_token)`);
  }
  const inviteCols = sqlite.prepare(`PRAGMA table_info(invites)`).all() as Array<{ name: string }>;
  const inviteColNames = new Set(inviteCols.map((c) => c.name));
  if (!inviteColNames.has("role")) {
    sqlite.exec(`ALTER TABLE invites ADD COLUMN role TEXT NOT NULL DEFAULT 'seller'`);
  }
}
