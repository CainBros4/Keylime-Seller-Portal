import nodemailer from "nodemailer";

const HAS_SMTP = !!(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER);
const FROM = process.env.SMTP_FROM || "ListingDesk <hello@listingdesk.local>";
const APP_URL = process.env.APP_URL || "http://localhost:5000";

let transporter: nodemailer.Transporter | null = null;
if (HAS_SMTP) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: parseInt(process.env.SMTP_PORT || "587", 10) === 465,
    auth: {
      user: process.env.SMTP_USER!,
      pass: process.env.SMTP_PASS!,
    },
  });
}

export async function sendEmail(opts: { to: string; subject: string; html: string; text?: string }) {
  if (!transporter) {
    console.log("\n========== EMAIL (no SMTP configured) ==========");
    console.log(`To: ${opts.to}`);
    console.log(`Subject: ${opts.subject}`);
    console.log(opts.text || opts.html.replace(/<[^>]+>/g, ""));
    console.log("================================================\n");
    return { messageId: "dev-mode" };
  }
  return transporter.sendMail({ from: FROM, ...opts });
}

export function sellerInviteEmail(opts: {
  to: string;
  name: string;
  inviterName: string;
  listingAddress: string;
  url: string;
  role?: "seller" | "agent";
}) {
  const isAgent = opts.role === "agent";
  const subject = isAgent
    ? `${opts.inviterName} invited you to manage their listing`
    : `${opts.inviterName} invited you to your listing portal`;
  const intro = isAgent
    ? `${opts.inviterName} would like you to be the listing agent for their home at <strong>${opts.listingAddress}</strong>.`
    : `${opts.inviterName} has set up a private portal for the sale of your home at <strong>${opts.listingAddress}</strong>.`;
  return sendEmail({
    to: opts.to,
    subject,
    html: `
      <div style="font-family: -apple-system, sans-serif; max-width: 540px; margin: 0 auto;">
        <h2 style="margin: 0 0 16px;">Hi ${opts.name},</h2>
        <p>${intro}</p>
        <p>You'll use the portal to track documents, see the timeline, chat with the other side, and watch the transaction through closing.</p>
        <p style="margin: 24px 0;">
          <a href="${opts.url}" style="background: #b27330; color: white; padding: 12px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">Open your portal</a>
        </p>
        <p style="color: #666; font-size: 13px;">
          This link is unique to you. If you didn't expect this email, you can ignore it.
        </p>
      </div>
    `,
    text: `Hi ${opts.name},\n\n${opts.inviterName} has invited you to a listing portal for ${opts.listingAddress}.\n\nOpen your portal: ${opts.url}`,
  });
}
