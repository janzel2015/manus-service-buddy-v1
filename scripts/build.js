// Copies only public files into dist/ and writes the browser config there.
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const publicItems = [
  "index.html", "app.js", "merchant-secure.js", "styles.css", "logo-top.js", "manifest.json",
  "manus-routes.json", "sw.js", "assets", "icons", "chatbot", "data-deletion", "privacy-policy",
  "empty-states.js", "empty-states.css", "ai-chat-card.js", "ai-chat-card.css",
  "ai-search-narrow.js", "notifications.js", "analytics.js", "onboarding-photos.js", "onboarding-text-fix.js",
  "merchant-galler", "profile", "public", "subscription", "super-admin"
];

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, "public"), { recursive: true });
for (const item of publicItems) {
  if (existsSync(path.join(root, item))) await cp(path.join(root, item), path.join(dist, item), { recursive: true });
  else console.warn("[build] not found, skipped:", item);
}

if (existsSync(path.join(root, "public", "icons"))) {
  await cp(path.join(root, "public", "icons"), path.join(dist, "icons"), { recursive: true });
}

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const anon = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY
  || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
if (!url || !anon) console.warn("[build] WARNING: Supabase URL/key missing.");
const config = "window.SB_CONFIG = " + JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: anon }) + ";\n";
await writeFile(path.join(dist, "config.js"), config);
await writeFile(path.join(dist, "public", "config.js"), config);
console.log("[build] dist/ ready");
