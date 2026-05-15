// Default milestone template for a new listing.
// Phases progress: pre_listing → active → under_contract → closing → post_closing
// dayOffset is calendar days from listing creation; agent can adjust each one in the UI.

export interface MilestoneTemplate {
  title: string;
  description?: string;
  phase: "pre_listing" | "active" | "under_contract" | "closing" | "post_closing";
  dayOffset: number; // days from listing creation
  assignee: "agent" | "seller" | "both" | "vendor";
  isCritical?: boolean;
}

export const DEFAULT_MILESTONES: MilestoneTemplate[] = [
  // ---- Pre-Listing ----
  {
    title: "Sign listing agreement",
    description: "Listing contract signed by all sellers and agent.",
    phase: "pre_listing",
    dayOffset: 0,
    assignee: "both",
    isCritical: true,
  },
  {
    title: "Complete Seller's Property Disclosure",
    description: "FL: Required disclosure of known property defects.",
    phase: "pre_listing",
    dayOffset: 1,
    assignee: "seller",
    isCritical: true,
  },
  {
    title: "Lead-based paint disclosure (if pre-1978)",
    description: "Federally required for homes built before 1978.",
    phase: "pre_listing",
    dayOffset: 1,
    assignee: "seller",
  },
  {
    title: "Order HOA estoppel / collect HOA docs",
    description: "Bylaws, rules, current dues, special assessments, financials.",
    phase: "pre_listing",
    dayOffset: 2,
    assignee: "agent",
  },
  {
    title: "Request mortgage payoff statement",
    description: "Needed to calculate net proceeds accurately.",
    phase: "pre_listing",
    dayOffset: 3,
    assignee: "seller",
  },
  {
    title: "Pre-listing punch list (declutter, repairs, paint)",
    description: "Walk-through with agent to identify quick wins before photos.",
    phase: "pre_listing",
    dayOffset: 3,
    assignee: "seller",
  },
  {
    title: "Staging consultation",
    phase: "pre_listing",
    dayOffset: 4,
    assignee: "vendor",
  },
  {
    title: "Deep clean",
    phase: "pre_listing",
    dayOffset: 6,
    assignee: "vendor",
  },
  {
    title: "Photography + drone + 3D tour",
    description: "Schedule when home is staged and weather is favorable.",
    phase: "pre_listing",
    dayOffset: 7,
    assignee: "vendor",
    isCritical: true,
  },
  {
    title: "Review and approve listing photos",
    phase: "pre_listing",
    dayOffset: 9,
    assignee: "seller",
    isCritical: true,
  },
  {
    title: "Finalize list price (CMA + net sheet review)",
    phase: "pre_listing",
    dayOffset: 9,
    assignee: "both",
    isCritical: true,
  },
  {
    title: "Install yard sign and lockbox",
    phase: "pre_listing",
    dayOffset: 10,
    assignee: "vendor",
  },
  {
    title: "Go live on MLS + syndicate to Zillow/Redfin/Realtor",
    phase: "pre_listing",
    dayOffset: 10,
    assignee: "agent",
    isCritical: true,
  },

  // ---- Active ----
  {
    title: "First-weekend open house",
    phase: "active",
    dayOffset: 13,
    assignee: "agent",
  },
  {
    title: "Day-7 marketing review (views, showings, feedback)",
    phase: "active",
    dayOffset: 17,
    assignee: "both",
  },
  {
    title: "Day-14 pricing review (adjust if needed)",
    phase: "active",
    dayOffset: 24,
    assignee: "both",
  },

  // ---- Under Contract (set after offer accepted; offsets recalc'd to effective date) ----
  // These are placeholders; the app will reset their due dates to effective_date + N
  // once the listing moves to under_contract status.
  {
    title: "Buyer earnest money deposited",
    description: "Confirm EMD posted with escrow per contract.",
    phase: "under_contract",
    dayOffset: 30,
    assignee: "agent",
    isCritical: true,
  },
  {
    title: "Inspection period ends",
    description: "Buyer's right to back out for inspection issues expires.",
    phase: "under_contract",
    dayOffset: 40,
    assignee: "agent",
    isCritical: true,
  },
  {
    title: "Respond to repair requests",
    phase: "under_contract",
    dayOffset: 42,
    assignee: "both",
  },
  {
    title: "Title commitment delivered",
    phase: "under_contract",
    dayOffset: 45,
    assignee: "vendor",
  },
  {
    title: "Appraisal scheduled / completed",
    phase: "under_contract",
    dayOffset: 47,
    assignee: "vendor",
    isCritical: true,
  },
  {
    title: "Loan approval / clear-to-close",
    phase: "under_contract",
    dayOffset: 55,
    assignee: "vendor",
    isCritical: true,
  },

  // ---- Closing ----
  {
    title: "Final walkthrough scheduled",
    phase: "closing",
    dayOffset: 58,
    assignee: "agent",
  },
  {
    title: "Closing Disclosure (CD) reviewed",
    description: "Confirm figures match net sheet.",
    phase: "closing",
    dayOffset: 59,
    assignee: "seller",
    isCritical: true,
  },
  {
    title: "Verify wire instructions (CALL the title company — never trust email)",
    description: "Wire fraud is the #1 closing risk. Verify wire instructions by phone before sending.",
    phase: "closing",
    dayOffset: 59,
    assignee: "seller",
    isCritical: true,
  },
  {
    title: "Closing day — sign + transfer keys",
    phase: "closing",
    dayOffset: 60,
    assignee: "both",
    isCritical: true,
  },

  // ---- Post-closing ----
  {
    title: "Transfer/cancel utilities",
    phase: "post_closing",
    dayOffset: 60,
    assignee: "seller",
  },
  {
    title: "Forward mail (USPS)",
    phase: "post_closing",
    dayOffset: 60,
    assignee: "seller",
  },
  {
    title: "Cancel home insurance (after recording)",
    phase: "post_closing",
    dayOffset: 61,
    assignee: "seller",
  },
];

// Default seller-side tasks (smaller items, separate from milestones)
export const DEFAULT_TASKS: { title: string; description?: string; assignee: "agent" | "seller" | "both" }[] = [
  { title: "Gather all warranty manuals for appliances", assignee: "seller" },
  { title: "Locate prior home inspection (if any)", assignee: "seller" },
  { title: "Locate prior survey (saves buyer cost)", assignee: "seller" },
  { title: "List any unpermitted work", assignee: "seller" },
  { title: "Decide on items conveying vs. not (curtains, fridge, etc.)", assignee: "seller" },
  { title: "Photo-document personal property NOT conveying", assignee: "seller" },
];
