// Vercel build entry point (Vercel runs `npm run vercel-build` instead of `build` when it exists).
// Vercel never runs `npm start`, so the steps scripts/start-server.js does at startup on Docker
// (apply migrations, seed missing catalogue rows) happen here, at build time, instead.
import { execSync } from 'child_process';
import { ensureDatabaseUrl } from '../lib/db-url.js';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const isProd = process.env.VERCEL_ENV === 'production';

ensureDatabaseUrl();

// Show which related variable NAMES this build can see (never values), so a mis-named or
// wrong-environment variable is obvious from the build log.
const seen = Object.keys(process.env).filter((k) => /DATABASE|POSTGRES|PG|NEON|JWT|SECRET|SITE_URL/i.test(k)).sort();
console.log(`Environment: ${process.env.VERCEL_ENV || 'local'} | related variables found: ${seen.join(', ') || '(none)'}`);

const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((k) => !process.env[k]);
if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) missing.push('JWT_SECRET (must be at least 32 characters)');
if (missing.length) {
  const msg = `Missing environment variables: ${missing.join(', ')}. Add them in Vercel → Project → Settings → Environment Variables, then redeploy.`;
  if (isProd) {
    console.error(`\n✖ ${msg}\n  The store cannot work without them, so this production build is stopped.\n`);
    process.exit(1);
  }
  console.warn(`\n⚠ ${msg}\n`);
}

run('npx prisma generate');

if (process.env.DATABASE_URL) {
  // Migrations need a direct (non-pooled) connection; Neon/Vercel provide one under these names.
  const direct = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: direct ? { ...process.env, DATABASE_URL: direct } : process.env });
  try {
    // Only creates categories/products that do not exist yet; never overwrites admin edits.
    run('node ./scripts/seed.js');
  } catch (err) {
    console.warn('Seed step reported a problem (continuing):', err.message);
  }
}

run('npx next build');
