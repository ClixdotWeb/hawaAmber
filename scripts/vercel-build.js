// Vercel build entry point (Vercel runs `npm run vercel-build` instead of `build` when it exists).
// Vercel never runs `npm start`, so the steps scripts/start-server.js does at startup on Docker
// (apply migrations, seed missing catalogue rows) happen here, at build time, instead.
import { execSync } from 'child_process';
import net from 'net';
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

// Parses a connection string and returns host/port only (never the password).
function dbTarget(url) {
  try {
    const u = new URL(url);
    return { host: u.hostname, port: Number(u.port) || 5432 };
  } catch {
    return null;
  }
}

// Opens a plain TCP connection to the database host so an unreachable address fails with a clear message.
function canReach({ host, port }, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const done = (ok, why) => { sock.destroy(); resolve({ ok, why }); };
    sock.setTimeout(timeoutMs, () => done(false, 'timed out'));
    sock.once('connect', () => done(true));
    sock.once('error', (e) => done(false, e.code || e.message));
  });
}

function stop(lines) {
  console.error(['', ...lines.map((l) => '✖ ' + l), ''].join('\n'));
  process.exit(1);
}

if (process.env.DATABASE_URL) {
  // Migrations need a direct (non-pooled) connection. DIRECT_URL (Supabase/Neon convention) wins, then Vercel/Neon names.
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  const migrateUrl = direct || process.env.DATABASE_URL;
  const target = dbTarget(migrateUrl);
  if (!target) stop(['DATABASE_URL is not a valid connection string. Expected postgresql://USER:PASSWORD@HOST:5432/DB']);

  // Container-internal names (no dot, e.g. a Coolify/Docker service id) only resolve inside that server's network.
  const internal = !target.host.includes('.') && !['localhost'].includes(target.host);
  const where = `${target.host}:${target.port}`;
  const reach = await canReach(target);
  if (!reach.ok) {
    stop([
      `Cannot reach the database at ${where} (${reach.why}).`,
      ...(internal
        ? ['  That is an internal Docker/Coolify hostname: it only works inside your own server, not from Vercel.']
        : []),
      '  Fix in Vercel → Settings → Environment Variables (Production), then redeploy:',
      '  • Keep your current database: in Coolify open the PostgreSQL service, enable "Make it publicly available",',
      '    set a public port, and use postgresql://USER:PASSWORD@<server public IP or domain>:<public port>/hawaamber_db',
      '  • Or use a hosted database (Neon/Supabase): paste its connection string.',
      '  Use the same value for DATABASE_URL (and DIRECT_URL if you set one).',
    ]);
  }
  console.log(`Database reachable at ${where}${direct ? ' (direct connection used for migrations)' : ''}.`);

  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: migrateUrl } });
  try {
    // Only creates categories/products that do not exist yet; never overwrites admin edits.
    run('node ./scripts/seed.js');
  } catch (err) {
    console.warn('Seed step reported a problem (continuing):', err.message);
  }
}

run('npx next build');
