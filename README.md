# ListingDesk

A private portal between a real-estate seller and their listing agent. Built specifically for the Florida seller-side lifecycle — pre-listing through closing — with everything you'd otherwise scatter across email, texts, dropbox links, and Google Sheets pulled into one place.

This is **not** a Zillow competitor or a buyer-facing search tool. It sits *between* the seller and their listing agent.

## What's in it

**Pre-listing**
- Listing agreement & Seller's Property Disclosure (Florida-required)
- Lead-based paint disclosure (for pre-1978 homes)
- HOA estoppel & mortgage payoff collection
- CMA / opening net sheet
- Vendor scheduling: photographer, drone, 3D/Matterport, stager, cleaner, sign install

**On market**
- Photo gallery with seller-approval workflow before MLS sync
- Live syndication links to Zillow, Redfin, Realtor.com, and MLS
- Showing log with structured feedback (rating, price opinion, interest level)
- Open house tracking
- Price-change history

**Offers**
- Side-by-side offer comparison sorted by price
- Full FL contract fields: financing, EMD, inspection period, financing & appraisal contingencies, concessions, closing date, occupancy
- Status workflow (received → countered → accepted / rejected / expired / withdrawn)
- Per-offer net sheet recompute

**Under contract**
- Effective date, inspection period, financing contingency, appraisal contingency, title commitment, closing date — all tracked separately
- Repair negotiation tracking
- Walkthrough scheduling

**Closing**
- Move-out checklist (utilities, mail, keys)
- Closing Disclosure (CD) upload
- Wire instructions with built-in anti-fraud reminder

**Cross-cutting**
- Polling-based live chat between seller and agent (with attachments)
- Document library with per-doc signature tracking (separate seller / agent sigs)
- Read receipts and activity feed
- Vendor rolodex reusable across listings
- Florida-aware net sheet (doc stamps at $7/$1,000, owner's title insurance at ~0.575%)
- Hard deadline flags for contractual milestones

## Stack

- **Backend:** Node 20 + Express + TypeScript, SQLite via Drizzle ORM (better-sqlite3), passport-local auth, multer uploads, nodemailer (with console fallback for dev)
- **Frontend:** React 18 + Vite + Tailwind + Wouter + Radix primitives + TanStack Query
- **Deploy:** Railway with Nixpacks (Postgres-ready if you want to migrate later)

The chat is intentionally polling-based (8-second interval) for MVP simplicity — no WebSocket infrastructure to babysit. SQLite + a Railway volume is good for hundreds of agents and thousands of listings; if you outgrow it, swap to Postgres by switching the Drizzle driver.

## Quick start (local)

Requires Node 20+.

```bash
npm install
cp .env.example .env       # then edit SESSION_SECRET at minimum
npm run db:push            # creates the SQLite file & tables
npm run seed               # creates demo agent + seller + sample listing
npm run dev                # boots Vite + Express on http://localhost:5000
```

## Demo credentials

After running `npm run seed`:

| Role   | Email              | Password   |
| ------ | ------------------ | ---------- |
| Agent  | agent@demo.com     | demopass1  |
| Seller | seller@demo.com    | demopass1  |

The seed listing is **412 Bayview Terrace, St. Petersburg, FL** with a full timeline, vendors, sample documents (metadata only), and chat history.

## Project structure

```
client/                 # React app (Vite root)
  src/
    components/         # UI primitives (Radix + Tailwind) + AppShell + ListingNav
    pages/              # Routes
      listing/          # The 10 sections inside a listing (overview, documents, timeline, etc)
    lib/                # api wrapper, auth context, queryClient, utils

server/
  routes/               # auth, listings, content, transaction
  auth.ts               # passport setup & access guards
  db.ts                 # better-sqlite3 + initSchema()
  email.ts              # nodemailer with console fallback
  templates.ts          # DEFAULT_MILESTONES (29) + DEFAULT_TASKS
  upload.ts             # multer disk storage
  index.ts              # Express entry point
  vite.ts / static.ts   # dev vs prod serving

shared/
  schema.ts             # Drizzle table definitions (single source of truth)

script/
  build.ts              # esbuild server bundle + Vite client build
  seed.ts               # demo data
```

## Common tasks

```bash
npm run dev               # local dev server
npm run build             # production build (server bundle + client static)
npm run start             # run the built app
npm run db:push           # push schema changes to SQLite
npm run seed              # seed demo data
```

## Deploying

See [DEPLOY.md](./DEPLOY.md) for Railway + GitHub deployment steps, including the two volume mounts you need so your database and uploads survive redeploys.

## Notes & caveats

- E-signature is a stub: clicking "Sign" sets a timestamp. For real binding signatures, integrate DocuSign / HelloSign / Anvil.
- Email is `console.log` by default. Set SMTP env vars to send real invites.
- Wire-fraud anti-spoof is a UI warning — not a substitute for verbal confirmation with the title company.
- No MLS write-back. Zillow/Redfin/Realtor/MLS links are presentational; pushing photos and price changes to the MLS still happens through whichever platform your MLS uses (Matrix, Flexmls, Paragon, etc.).
- This codebase encodes FL-specific defaults (doc stamps, title insurance, WDO/pest inspector role, FL Bar/FR-style contract phases). It is straightforward to localize for other states by editing `server/templates.ts` and the net-sheet defaults.
