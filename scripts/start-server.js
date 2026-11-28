// Production entry point: apply database migrations, seed the catalogue if empty, then start Next.js.
import { execSync, spawn } from 'child_process';
import { loadEnv } from './_env.js';

loadEnv(); // local .env only; hosting-provider variables always take precedence

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function start() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set — refusing to start (the store cannot work without its database).');
    process.exit(1);
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET is missing or shorter than 32 characters — refusing to start.');
    process.exit(1);
  }

  let migrated = false;
  for (let attempt = 1; attempt <= 5 && !migrated; attempt++) {
    try {
      execSync('npx prisma migrate deploy', { stdio: 'inherit' });
      migrated = true;
    } catch (err) {
      console.error(`prisma migrate deploy failed (attempt ${attempt}/5): ${err.message}`);
      if (attempt < 5) await sleep(attempt * 5000);
    }
  }
  if (!migrated) {
    console.error('Database migrations could not be applied — refusing to start this version.');
    process.exit(1);
  }

  try {
    // Only creates categories/products that do not exist yet; never overwrites admin edits.
    execSync('node ./scripts/seed.js', { stdio: 'inherit' });
  } catch (err) {
    console.warn('Seed step reported a problem (continuing):', err.message);
  }

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    try {
      // Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD if that account does not exist yet.
      execSync('node ./scripts/create-admin.js --if-missing', { stdio: 'inherit' });
    } catch (err) {
      console.warn('Admin account step reported a problem (continuing):', err.message);
    }
  }

  const child = spawn('next', ['start', '-p', process.env.PORT || '3000'], { stdio: 'inherit', shell: process.platform === 'win32' });
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { try { child.kill(sig); } catch { /* gone */ } });
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 0 : 1)));
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
