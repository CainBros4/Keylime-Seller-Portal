import "dotenv/config";
import express from "express";
import session from "express-session";
import path from "path";
import fs from "fs";

import { initSchema } from "./db";
import { passport } from "./auth";
import { registerRoutes } from "./routes";

const PORT = parseInt(process.env.PORT || "5000", 10);
const isProd = process.env.NODE_ENV === "production";

async function main() {
  // Initialize DB and create tables if they don't exist yet
  initSchema();

  const app = express();
  app.set("trust proxy", 1);

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.use(
    session({
      secret: process.env.SESSION_SECRET || "dev-secret-change-me",
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
      },
    }),
  );

  app.use(passport.initialize());
  app.use(passport.session());

  // Serve uploaded files (auth check happens at app level - sessions required for sensitive docs)
  const uploadsDir = process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.use("/uploads", (req, res, next) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ error: "Authentication required" });
    }
    next();
  }, express.static(uploadsDir));

  // Health check for Railway
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, ts: Date.now() });
  });

  // Wire all API routes
  registerRoutes(app);

  // Client (Vite in dev, static files in prod)
  if (isProd) {
    const { serveStatic } = await import("./static");
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(app);
  }

  // Generic error handler (must be last)
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("[error]", err);
    if (res.headersSent) return;
    res.status(err.status || 500).json({
      error: err.message || "Internal server error",
    });
  });

  app.listen(PORT, () => {
    console.log(`[listingdesk] listening on :${PORT} (${isProd ? "production" : "development"})`);
  });
}

main().catch((err) => {
  console.error("[fatal]", err);
  process.exit(1);
});
