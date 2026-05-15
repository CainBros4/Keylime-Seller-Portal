import { build as viteBuild } from "vite";
import { build as esbuild } from "esbuild";
import path from "path";
import fs from "fs";

async function main() {
  console.log("[build] cleaning dist/");
  fs.rmSync("dist", { recursive: true, force: true });

  console.log("[build] building client with vite...");
  await viteBuild();

  console.log("[build] bundling server with esbuild...");
  await esbuild({
    entryPoints: ["server/index.ts"],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    outfile: "dist/index.cjs",
    sourcemap: true,
    // Native modules and vite (dev only) must stay external
    external: [
      "better-sqlite3",
      "bcryptjs",
      "vite",
      // Vite-internal modules that don't need bundling
      "@vitejs/plugin-react",
    ],
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
    logLevel: "info",
  });

  console.log("[build] done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
