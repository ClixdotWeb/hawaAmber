import { PrismaClient } from '@prisma/client';
import { ensureDatabaseUrl } from './db-url.js';

ensureDatabaseUrl();

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__hawaPrisma ||
  new PrismaClient({
    transactionOptions: { maxWait: 10000, timeout: 30000 },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.__hawaPrisma = prisma;

export default prisma;
