import type { Express } from "express";
import express from "express";
import path from "path";
import fs from "fs";

export function serveStatic(app: Express) {
  // In the built bundle, dist/index.cjs lives next to dist/public
  const distPath = path.resolve(process.cwd(), "dist", "public");

  if (!fs.existsSync(distPath)) {
    console.error(`[static] build directory not found at ${distPath} — did you run "npm run build"?`);
    return;
  }

  app.use(express.static(distPath, { maxAge: "1h" }));

  // SPA fallback: any non-API GET serves index.html
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) return next();
    res.sendFile(path.join(distPath, "index.html"));
  });
}
