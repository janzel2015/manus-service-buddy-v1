// scripts/build.js - generates public/config.js from env vars at build time.
// NEVER fails the Vercel build: even if env vars are missing, it writes an empty config and exits 0.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

try {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const projectRoot = path.join(here, "..");
  const outDir = path.join(projectRoot, "public");
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.SUPABASE_ANON_KEY
    || process.env.SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || "";

  if (!url || !anon) {
    console.warn("[build] WARNING: Supabase URL/key missing; writing empty public/config.js.");
  } else {
    console.log("[build] Supabase configuration found.");
  }

  await mkdir(outDir, { recursive: true });
  const content = "window.SB_CONFIG = {\n"
    + `  SUPABASE_URL: ${JSON.stringify(url)},\n`
    + `  SUPABASE_ANON_KEY: ${JSON.stringify(anon)}\n`
    + "};\n";
  // Vercel publishes the repository root (outputDirectory: ".").
  // Write the requested root URL and keep the public copy for local/static hosts.
  await writeFile(path.join(projectRoot, "config.js"), content, "utf8");
  await writeFile(path.join(outDir, "config.js"), content, "utf8");
  console.log("[build] Wrote config.js and public/config.js, SUPABASE_URL set:", Boolean(url));
} catch (error) {
  console.warn("[build] WARNING: could not write public/config.js:", error?.message || error);
}
