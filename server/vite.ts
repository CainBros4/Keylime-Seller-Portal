import type { Express } from "express";
import path from "path";
import fs from "fs";

export async function setupVite(app: Express) {
  // Lazy imports so production bundle doesn't pull vite
  const { createServer: createViteServer } = await import("vite");

  const clientRoot = path.resolve(process.cwd(), "client");

  const vite = await createViteServer({
    root: clientRoot,
    server: {
      middlewareMode: true,
      hmr: { port: 24678 },
    },
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    if (url.startsWith("/api") || url.startsWith("/uploads")) return next();

    try {
      const indexPath = path.resolve(clientRoot, "index.html");
      let html = fs.readFileSync(indexPath, "utf-8");
      html = await vite.transformIndexHtml(url, html);
      res.status(200).set({ "Content-Type": "text/html" }).end(html);
    } catch (err) {
      vite.ssrFixStacktrace(err as Error);
      next(err);
    }
  });
}
