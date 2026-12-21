// Vercel build entry point (Vercel runs `npm run vercel-build` instead of `build` when it exists).
// Vercel never runs `npm start`, so the steps scripts/start-server.js does at startup on Docker
// (apply migrations, seed missing catalogue rows) happen here, at build time, when a database is reachable.
import { execSync } from 'child_process';
import net from 'net';
import { ensureDatabaseUrl } from '../lib/db-url.js';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

// Ensure JWT_SECRET has a fallback if missing during build
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.warn('⚠ JWT_SECRET is not set or too short. Using a fallback for build.');
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'hawa-amber-default-secret-key-change-in-production-min-32-chars';
}

ensureDatabaseUrl();

// Show which related variable NAMES this build can see (never values)
const seen = Object.keys(process.env).filter((k) => /DATABASE|POSTGRES|PG|NEON|JWT|SECRET|SITE_URL/i.test(k)).sort();
console.log(`Environment: ${process.env.VERCEL_ENV || 'local'} | related variables found: ${seen.join(', ') || '(none)'}`);

run('npx prisma generate');

// Parses a connection string into host/port/sslmode only.
function dbTarget(url) {
  try {
    const u = new URL(url);
    if (!/^postgres(ql)?:$/.test(u.protocol)) return null;
    return {
      host: u.hostname.replace(/^\[|\]$/g, ''),
      port: Number(u.port) || 5432,
      sslmode: (u.searchParams.get('sslmode') || '').toLowerCase(),
    };
  } catch {
    return null;
  }
}

function isPrivateHost(host) {
  const h = host.toLowerCase();
  if (h === 'localhost' || h === 'host.docker.internal' || h.endsWith('.internal') || h.endsWith('.local')) return true;
  if (!h.includes('.') && !h.includes(':')) return true;
  const m = h.match(/^(\d+)\.(\d+)\.\d+\.\d+$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  return false;
}

function canReach({ host, port }, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const done = (ok, why) => {
      sock.destroy();
      resolve({ ok, why });
    };
    sock.setTimeout(timeoutMs, () => done(false, 'timed out'));
    sock.once('connect', () => done(true));
    sock.once('error', (e) => done(false, e.code || e.message));
  });
}

const dbUrl = process.env.DATABASE_URL;
const isDummy = !dbUrl || dbUrl.includes('dummy') || dbUrl.includes('YOUR_SERVER_PUBLIC_IP');

if (dbUrl && !isDummy) {
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  const migrateUrl = direct || dbUrl;
  const target = dbTarget(migrateUrl);

  if (target) {
    if (isPrivateHost(target.host)) {
      console.warn(`⚠ DATABASE_URL host (${target.host}) is a private/internal address. Skipping build-time migrations.`);
    } else {
      const reach = await canReach(target);
      if (reach.ok) {
        console.log(`✓ Database reachable at ${target.host}:${target.port}. Running migrations...`);
        try {
          execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: migrateUrl } });
          try {
            run('node ./scripts/seed.js');
          } catch (seedErr) {
            console.warn('Seed step notice:', seedErr.message);
          }
        } catch (migErr) {
          console.warn('⚠ Database migration notice:', migErr.message);
        }
      } else {
        console.warn(`⚠ Database is not reachable at ${target.host}:${target.port} (${reach.why}). Skipping build-time migrations.`);
      }
    }
  }
} else {
  console.log('ℹ No production database URL provided or dummy URL detected. Skipping build-time migrations.');
}

console.log('Starting Next.js production build...');
run('npx next build');
