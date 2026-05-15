# Deploying ListingDesk to Railway

This walks through deploying to Railway via GitHub. The two non-obvious things are (1) you must mount Railway volumes for the database and uploads or you'll lose everything on every deploy, and (2) the first deploy needs a manual `npm run seed` if you want demo data.

## 1. Push to GitHub

```bash
cd listingdesk
git init
git add .
git commit -m "Initial commit"
gh repo create listingdesk --private --source=. --push
```

(Or do this manually if you'd rather not use the `gh` CLI.)

## 2. Create the Railway project

1. railway.com → New Project → Deploy from GitHub repo → pick `listingdesk`.
2. Railway will auto-detect `nixpacks` from `railway.json` and start building.

While it builds, set the two volumes and environment variables below.

## 3. Add two volumes (critical!)

Railway resets the filesystem on every deploy. You **must** mount volumes for SQLite and uploads, or seller documents and the database vanish on the next push.

In the Railway service, go to **Settings → Volumes** and add:

| Mount path     | Purpose                            |
| -------------- | ---------------------------------- |
| `/app/data`    | SQLite database file lives here    |
| `/app/uploads` | All document and photo uploads     |

Default size of 1 GB is fine to start; you can resize later.

## 4. Set environment variables

Go to **Variables** and set:

| Variable          | Value                                          | Notes                                                                              |
| ----------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| `NODE_ENV`        | `production`                                   |                                                                                    |
| `SESSION_SECRET`  | (random 32+ char string)                       | Generate with `openssl rand -hex 32`                                               |
| `DATABASE_URL`    | `/app/data/listingdesk.db`                     | Must match the data volume                                                         |
| `UPLOADS_DIR`     | `/app/uploads`                                 | Must match the uploads volume                                                      |
| `APP_URL`         | `https://your-app.up.railway.app`              | Used in seller invite emails. Set after Railway gives you a domain.                |
| `PORT`            | `5000`                                         | (Railway auto-sets this, but be explicit)                                          |

### SMTP (optional — for real seller invite emails)

Leave these unset for local dev or if you don't want emails sent. When unset, ListingDesk falls back to console-logging the invite URL — copy-paste it manually.

| Variable      | Example value                       |
| ------------- | ----------------------------------- |
| `SMTP_HOST`   | `smtp.resend.com` / `smtp.postmarkapp.com` |
| `SMTP_PORT`   | `587`                               |
| `SMTP_USER`   | (from your provider)                |
| `SMTP_PASS`   | (from your provider)                |
| `SMTP_FROM`   | `noreply@yourdomain.com`            |

Resend and Postmark both have free tiers that are more than enough for invite emails.

### Inbound email — Dotloop / DocuSign forwarding (optional)

Each listing exposes a unique forwarding address (`docs+<token>@mail.yourdomain.com`). Forwarding a Dotloop signature email there imports the PDF attachments straight to the listing's Documents page. To enable:

1. **Pick a subdomain you'll dedicate to inbound mail** (e.g. `mail.yourdomain.com`).
2. **Add an MX record** at your DNS provider pointing that subdomain to your inbound email service:
   - SendGrid Inbound Parse → `mx.sendgrid.net` priority `10`
   - Mailgun Routes → `mxa.mailgun.org` priority `10`, `mxb.mailgun.org` priority `10`
3. **Configure the inbound parse webhook** to POST to:
   ```
   https://your-app.up.railway.app/api/inbound-email?secret=YOUR_SECRET
   ```
4. **Set these Railway env vars:**

| Variable                   | Example value                       |
| -------------------------- | ----------------------------------- |
| `INBOUND_EMAIL_DOMAIN`     | `mail.yourdomain.com`               |
| `INBOUND_WEBHOOK_SECRET`   | (random 32-char string)             |

The `secret` query param on the webhook URL must match `INBOUND_WEBHOOK_SECRET` or requests get rejected. SendGrid lets you put credentials directly into the URL field.

The webhook accepts SendGrid Inbound Parse format and the equivalent Mailgun Routes payload — both work. You can test it with:

```bash
curl https://your-app.up.railway.app/api/inbound-email
# → {"ok":true,"message":"POST forwarded emails here..."}
```


## 5. Generate a domain & seed data

After the first deploy succeeds:

1. **Settings → Networking → Generate Domain** to get a `*.up.railway.app` URL. Set this as `APP_URL` and redeploy.
2. (Optional) Open the Railway shell and run `npm run seed` to create the demo agent + seller + sample listing. Without this, the app is empty and you'll register your first agent via the signup page.

## 6. Verify it works

- Visit your Railway URL.
- Log in as `agent@demo.com` / `demopass1` (if you seeded), or sign up a new agent at `/signup`.
- Create a listing, invite yourself as a seller via a second email, accept the invite. Confirm both sides see the same data.

## Custom domain

Add your domain in **Settings → Networking → Custom Domain**, point CNAME to the Railway target, then update `APP_URL` and redeploy so seller invite emails use your real domain instead of the Railway one.

## Postgres migration (later)

When you outgrow SQLite (multi-region, heavy concurrent writes, >10k listings):

1. Add a Postgres plugin in Railway.
2. Swap `server/db.ts` from `drizzle-orm/better-sqlite3` to `drizzle-orm/postgres-js` (or `node-postgres`).
3. Update `shared/schema.ts` to use `pg-core` table builders (mostly mechanical — same column names, different imports).
4. Drop the SQLite volume.

Drizzle's schema-first approach makes this less painful than it sounds — your route code doesn't change at all.

## Troubleshooting

**"database is locked" errors** — SQLite under heavy concurrent writes. WAL mode is already on. If you're seeing this regularly, you're due for the Postgres migration above.

**Uploads disappear after redeploy** — You forgot to mount the `/app/uploads` volume, or `UPLOADS_DIR` doesn't match the mount path.

**Seller invite emails never arrive** — Check Railway logs. If you see `[email] (no SMTP configured)` followed by an "Invite URL: …" line, set the SMTP_* vars. Otherwise check your spam folder and that `SMTP_FROM` is on a domain you've verified with your email provider.

**Login session doesn't persist** — `SESSION_SECRET` changed between deploys. Lock it in once and never change it (or all existing sessions invalidate, but that's the worst case).
