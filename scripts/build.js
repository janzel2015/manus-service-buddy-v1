// scripts/build.js - generates public/config.js from env vars at build time.
// NEVER fails the Vercel build: even if env vars are missing, it writes an empty config and exits 0.
try {
  const fs = require('fs');
  const path = require('path');

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anon = process.env.SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || '';

  if (!url || !anon) {
    console.warn('[build] WARNING: Supabase URL/key missing. Checked SUPABASE_URL and NEXT_PUBLIC_SUPABASE_URL.');
  } else {
    console.log('[build] Supabase URL found from:', process.env.SUPABASE_URL ? 'SUPABASE_URL' : 'NEXT_PUBLIC_SUPABASE_URL');
  }

  const outDir = path.join(__dirname, '..', 'public');
  fs.mkdirSync(outDir, { recursive: true });

  const content = 'window.SB_CONFIG = {\n'
    + '  SUPABASE_URL: ' + JSON.stringify(url) + ',\n'
    + '  SUPABASE_ANON_KEY: ' + JSON.stringify(anon) + '\n'
    + '};\n';

  fs.writeFileSync(path.join(outDir, 'config.js'), content, 'utf8');
  console.log('[build] Wrote public/config.js, SUPABASE_URL set:', Boolean(url));
} catch (e) {
  console.warn('[build] WARNING: could not write public/config.js:', e && e.message ? e.message : e);
}
process.exit(0);
