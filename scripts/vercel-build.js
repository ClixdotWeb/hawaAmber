// Vercel build entry point (Vercel runs `npm run vercel-build` instead of `build` when it exists).
// Vercel never runs `npm start`, so the steps scripts/start-server.js does at startup on Docker
// (apply migrations, seed missing catalogue rows) happen here, at build time, instead.
// Nothing in this file ever prints a connection string or password — only host, port and TLS mode.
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

// Parses a connection string into host/port/sslmode only. The password is never read out or logged.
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

// Addresses that only exist inside a private network (Docker/Coolify service names, LAN IPs).
// Vercel runs on the public internet, so it can never reach these.
function isPrivateHost(host) {
  const h = host.toLowerCase();
  if (h === 'localhost' || h === 'host.docker.internal' || h.endsWith('.internal') || h.endsWith('.local')) return true;
  if (!h.includes('.') && !h.includes(':')) return true; // bare container name, e.g. "postgres" or a Coolify service id
  const m = h.match(/^(\d+)\.(\d+)\.\d+\.\d+$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  return false;
}

// Plain TCP check so an unreachable address fails with a clear message instead of a Prisma stack trace.
function canReach({ host, port }, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const done = (ok, why) => {
      sock.destroy();
      resolve({ ok, why });
    };
    sock.setTimeout(timeoutMs, () => done(false, 'timed out: firewall closed or wrong port?'));
    sock.once('connect', () => done(true));
    sock.once('error', (e) => done(false, e.code || e.message));
  });
}

function stop(lines) {
  console.error(['', ...lines.map((l) => '✖ ' + l), ''].join('\n'));
  process.exit(1);
}

const HOW_TO_FIX = [
  'Fix in Vercel → Settings → Environment Variables (Production), then redeploy. See DEPLOY-VERCEL.md.',
  "DATABASE_URL must use your server's PUBLIC address and the Coolify public port, e.g.",
  '  postgresql://USER:PASSWORD@<public IP or domain>:<public port>/hawaamber_db?schema=public&sslmode=require',
  'Do NOT copy DATABASE_URL from your local .env: it uses the internal Coolify container name.',
];

if (process.env.DATABASE_URL) {
  // Migrations use a direct (non-pooled) connection when one is provided; otherwise DATABASE_URL.
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  const migrateUrl = direct || process.env.DATABASE_URL;
  const checks = [['DATABASE_URL', process.env.DATABASE_URL]];
  if (direct) checks.push([process.env.DIRECT_URL ? 'DIRECT_URL' : 'direct database URL', direct]);

  for (const [name, url] of checks) {
    const t = dbTarget(url);
    if (!t) stop([`${name} is not a valid PostgreSQL connection string (expected postgresql://USER:PASSWORD@HOST:PORT/DB).`]);
    if (process.env.VERCEL && isPrivateHost(t.host)) {
      stop([
        `${name} points to "${t.host}", a private/internal address. Vercel cannot reach it from the internet.`,
        'This is the Docker service name Coolify uses inside your server.',
        ...HOW_TO_FIX,
      ]);
    }
    // Credentials and customer data travel over the internet from Vercel, so production requires TLS.
    if (isProd && !isPrivateHost(t.host) && !['require', 'verify-ca', 'verify-full'].includes(t.sslmode)) {
      stop([
        `${name} has no sslmode=require: the database password and customer data would cross the internet unencrypted.`,
        'Enable SSL on the PostgreSQL service in Coolify (General → SSL), then add &sslmode=require to the URL.',
        "With Coolify's self-signed certificate also add &sslaccept=accept_invalid_certs (encrypted, certificate not verified).",
      ]);
    }
  }

  const target = dbTarget(migrateUrl);
  const where = `${target.host}:${target.port}`;
  const reach = await canReach(target);
  if (!reach.ok) {
    stop([
      `Cannot reach the database at ${where} (${reach.why}).`,
      'Check that "Make it publicly available" is on in Coolify and that the public port is open in the server firewall.',
      ...HOW_TO_FIX,
    ]);
  }
  console.log(`Database reachable at ${where} (TLS: ${target.sslmode || 'off'})${direct ? ', direct connection used for migrations' : ''}.`);

  // Never skip a failed migration: new code would then run against an old schema.
  try {
    execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: migrateUrl } });
  } catch {
    stop(['Database migrations failed (see the Prisma error above). The build is stopped so the live site keeps its previous version.']);
  }

  try {
    // Only creates categories/products that do not exist yet; never overwrites admin edits or existing records.
    run('node ./scripts/seed.js');
  } catch (err) {
    console.warn('Seed step reported a problem (continuing, it only adds missing catalogue rows):', err.message);
  }
}

run('npx next build');
