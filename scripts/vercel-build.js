// Vercel build entry point (Vercel runs `npm run vercel-build` instead of `build` when it exists).
// Vercel never runs `npm start`, so the steps scripts/start-server.js does at startup on Docker
// (apply migrations, seed missing catalogue rows) happen here, at build time, instead.
import { execSync } from 'child_process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const isProd = process.env.VERCEL_ENV === 'production';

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
  run('npx prisma migrate deploy');
  try {
    // Only creates categories/products that do not exist yet; never overwrites admin edits.
    run('node ./scripts/seed.js');
  } catch (err) {
    console.warn('Seed step reported a problem (continuing):', err.message);
  }
}

run('npx next build');
