// scripts/build.js - generates public/config.js from environment variables at build time.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "..", "public");
const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const anon = process.env.SUPABASE_ANON_KEY
  || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  || "";

if (!url || !anon) {
  throw new Error(
    "[build] Missing Supabase public configuration. Set SUPABASE_URL and SUPABASE_ANON_KEY (or their NEXT_PUBLIC_ equivalents) in the build environment."
  );
}

let parsedUrl;
try {
  parsedUrl = new URL(url);
} catch {
  throw new Error("[build] SUPABASE_URL must be a valid absolute URL.");
}
if (!["https:", "http:"].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
  throw new Error("[build] SUPABASE_URL must use http:// or https:// and include a hostname.");
}

await mkdir(outDir, { recursive: true });
const content = "window.SB_CONFIG = {\n"
  + `  SUPABASE_URL: ${JSON.stringify(url)},\n`
  + `  SUPABASE_ANON_KEY: ${JSON.stringify(anon)}\n`
  + "};\n";
await writeFile(path.join(outDir, "config.js"), content, "utf8");
console.log("[build] Wrote public/config.js; Supabase configuration validated.");
