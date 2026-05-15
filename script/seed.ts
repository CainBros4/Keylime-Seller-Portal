/**
 * Seed script: creates a demo agent, demo seller, and a sample listing
 * with timeline, tasks, vendors, and chat history.
 *
 * Login: agent@demo.com / demopass1 (agent)
 *        seller@demo.com / demopass1 (seller)
 *
 * Run: npm run seed
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { initSchema, db } from "../server/db";
import {
  users,
  listings,
  listingSellers,
  milestones,
  tasks,
  vendors,
  messages,
  netSheets,
  documents,
} from "../shared/schema";
import { DEFAULT_MILESTONES, DEFAULT_TASKS } from "../server/templates";
import { eq } from "drizzle-orm";

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

async function seed() {
  console.log("[seed] initializing schema...");
  initSchema();

  console.log("[seed] checking for existing demo data...");
  const existingAgents = await db.select().from(users).where(eq(users.email, "agent@demo.com"));
  if (existingAgents.length > 0) {
    console.log("[seed] demo data already exists. Delete those users to reseed.");
    return;
  }

  const hash = await bcrypt.hash("demopass1", 10);

  const agentId = nanoid();
  await db.insert(users).values({
    id: agentId,
    email: "agent@demo.com",
    passwordHash: hash,
    name: "Jordan Mercer",
    phone: "555-0142",
    role: "agent",
    brokerage: "Coastline Realty",
    licenseNumber: "SL3456789",
    avatarColor: "#b27330",
  });

  const sellerId = nanoid();
  await db.insert(users).values({
    id: sellerId,
    email: "seller@demo.com",
    passwordHash: hash,
    name: "Avery Holloway",
    phone: "555-0188",
    role: "seller",
    avatarColor: "#6b7a3e",
  });

  const listingId = nanoid();
  const now = new Date();
  await db.insert(listings).values({
    id: listingId,
    agentId,
    creatorId: agentId,
    inboundEmailToken: nanoid(16).toLowerCase(),
    address1: "412 Bayview Terrace",
    city: "St. Petersburg",
    state: "FL",
    zip: "33704",
    status: "active",
    listPrice: 84900000,
    initialListPrice: 84900000,
    mlsNumber: "TB8456712",
    beds: 4,
    baths: 3,
    sqft: 2840,
    lotSize: "0.21 ac",
    yearBuilt: 1998,
    propertyType: "Single Family",
    zillowUrl: "https://www.zillow.com/homedetails/412-Bayview-Terrace",
    redfinUrl: "https://www.redfin.com/FL/St-Petersburg/412-Bayview-Terrace",
    realtorUrl: "https://www.realtor.com/realestateandhomes-detail/412-Bayview-Terrace",
    mlsUrl: "https://matrix.mlsmatrix.com/Matrix/Public/Portal.aspx?L=1&k=demo",
    mortgagePayoff: 31200000,
    notes:
      "Light-filled four-bedroom near Coffee Pot Bayou with refinished oak floors, an updated kitchen, and a screened lanai overlooking a heated pool.",
  });

  await db.insert(listingSellers).values({ listingId, userId: sellerId });

  console.log("[seed] adding milestones...");
  const milestoneRows = DEFAULT_MILESTONES.map((m, idx) => {
    const due = addDays(now, m.dayOffset - 12);
    const isPast = due.getTime() < now.getTime() - 1000 * 60 * 60 * 24;
    return {
      id: nanoid(),
      listingId,
      title: m.title,
      description: m.description,
      phase: m.phase,
      assignee: m.assignee,
      isCritical: m.isCritical ?? false,
      sortOrder: idx,
      dueDate: due,
      completedAt: isPast && m.phase === "pre_listing" ? addDays(due, 1) : null,
    };
  });
  if (milestoneRows.length > 0) await db.insert(milestones).values(milestoneRows);

  console.log("[seed] adding tasks...");
  const taskRows = DEFAULT_TASKS.map((t) => ({
    id: nanoid(),
    listingId,
    title: t.title,
    description: t.description,
    assignee: t.assignee,
    createdBy: agentId,
  }));
  if (taskRows.length > 0) await db.insert(tasks).values(taskRows);

  console.log("[seed] adding vendors...");
  const vendorData = [
    {
      role: "photographer" as const,
      companyName: "Sunbelt Listing Media",
      contactName: "Riley Costa",
      phone: "555-0199",
      email: "riley@sunbeltmedia.test",
      status: "scheduled" as const,
      scheduledAt: addDays(now, -10),
      notes: "Twilight package + matterport added on.",
    },
    {
      role: "stager" as const,
      companyName: "Tide & Linen Home",
      contactName: "Sage Whitfield",
      phone: "555-0167",
      email: "sage@tideandlinen.test",
      status: "completed" as const,
      scheduledAt: addDays(now, -14),
      notes: "Soft stage — sellers staying through closing.",
    },
    {
      role: "home_inspector" as const,
      companyName: "Gulf Coast Home Inspection",
      contactName: "Devin Park",
      phone: "555-0123",
      email: "devin@gchi.test",
      status: "recommended" as const,
      notes: "Buyer side will likely use this firm.",
    },
    {
      role: "title_company" as const,
      companyName: "Pinellas Closing & Title",
      contactName: "Morgan Lassiter",
      phone: "555-0145",
      email: "morgan@pctitle.test",
      status: "contacted" as const,
    },
    {
      role: "sign_install" as const,
      companyName: "Bay Sign Pros",
      contactName: "Chris Vega",
      phone: "555-0177",
      status: "completed" as const,
      scheduledAt: addDays(now, -11),
    },
  ];
  await db.insert(vendors).values(
    vendorData.map((v) => ({
      id: nanoid(),
      agentId,
      listingId,
      ...v,
    })),
  );

  console.log("[seed] adding net sheet...");
  const salePrice = 84900000;
  const docStamps = Math.round(salePrice * 0.007);
  const titleInsurance = Math.round(salePrice * 0.00575);
  const payoff = 31200000;
  await db.insert(netSheets).values({
    id: nanoid(),
    listingId,
    label: "Baseline at list",
    salePrice,
    mortgagePayoff: payoff,
    commissionListPct: 3.0,
    commissionBuyerPct: 3.0,
    docStamps,
    titleInsurance,
    hoaProrations: 0,
    taxProrations: 32000,
    homeWarranty: 65000,
    repairs: 0,
    sellerConcessions: 0,
    otherFees: 40000,
    isPrimary: true,
  });

  console.log("[seed] adding chat messages...");
  await db.insert(messages).values([
    {
      id: nanoid(),
      listingId,
      senderId: agentId,
      body: "Welcome to your seller portal, Avery! Photos are scheduled for Thursday — the stager will be in the morning before.",
      createdAt: addDays(now, -11),
    },
    {
      id: nanoid(),
      listingId,
      senderId: sellerId,
      body: "Perfect. Should we leave the pool light on for the twilight shots?",
      createdAt: addDays(now, -11),
    },
    {
      id: nanoid(),
      listingId,
      senderId: agentId,
      body: "Yes — and please leave the front porch lights on too. They make the whole front elevation glow.",
      createdAt: addDays(now, -11),
    },
    {
      id: nanoid(),
      listingId,
      senderId: agentId,
      body: "Two showings booked for tomorrow between 1pm and 4pm. I'll forward feedback as soon as it comes in.",
      createdAt: addDays(now, -1),
    },
  ]);

  console.log("[seed] adding documents (metadata only — fileUrl is a placeholder path)...");
  await db.insert(documents).values([
    {
      id: nanoid(),
      listingId,
      category: "listing_agreement",
      title: "Exclusive Right of Sale Listing Agreement",
      fileUrl: "/uploads/demo/listing-agreement.pdf",
      fileName: "listing-agreement.pdf",
      mimeType: "application/pdf",
      fileSize: 184320,
      uploadedBy: agentId,
      needsSellerSig: true,
      needsAgentSig: true,
      sellerSignedAt: addDays(now, -13),
      agentSignedAt: addDays(now, -13),
    },
    {
      id: nanoid(),
      listingId,
      category: "seller_disclosure",
      title: "Seller's Property Disclosure",
      fileUrl: "/uploads/demo/sellers-disclosure.pdf",
      fileName: "sellers-disclosure.pdf",
      mimeType: "application/pdf",
      fileSize: 92160,
      uploadedBy: agentId,
      needsSellerSig: true,
      sellerSignedAt: addDays(now, -12),
    },
    {
      id: nanoid(),
      listingId,
      category: "lead_paint",
      title: "Lead-Based Paint Disclosure (pre-1978 N/A)",
      fileUrl: "/uploads/demo/lead-paint.pdf",
      fileName: "lead-paint.pdf",
      mimeType: "application/pdf",
      fileSize: 41984,
      uploadedBy: agentId,
      needsSellerSig: true,
      sellerSignedAt: addDays(now, -12),
    },
  ]);

  console.log("[seed] done.");
  console.log("");
  console.log("  agent:  agent@demo.com / demopass1");
  console.log("  seller: seller@demo.com / demopass1");
  console.log("");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
