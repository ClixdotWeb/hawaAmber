// Vercel's Neon/Postgres integration names the connection string POSTGRES_PRISMA_URL, POSTGRES_URL,
// DATABASE_URL_UNPOOLED, etc. Prisma only reads DATABASE_URL, so copy the first one found into it.
const FALLBACKS = ['POSTGRES_PRISMA_URL', 'POSTGRES_URL', 'DATABASE_URL_UNPOOLED', 'POSTGRES_URL_NON_POOLING', 'NEON_DATABASE_URL'];

export function ensureDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    const key = FALLBACKS.find((k) => process.env[k]);
    if (key) process.env.DATABASE_URL = process.env[key];
  }
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgresql://dummy:dummy@localhost:5432/hawa_amber?schema=public';
  }
  return process.env.DATABASE_URL;
}
