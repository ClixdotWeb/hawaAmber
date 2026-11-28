// Creates or updates the administrator account from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME.
// No credentials are hard-coded anywhere in the application.
import { loadEnv } from './_env.js';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

loadEnv();
const prisma = new PrismaClient();

async function main() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const name = String(process.env.ADMIN_NAME || 'HAWA AMBER Admin').trim();
  if (!email || !email.includes('@')) throw new Error('Set ADMIN_EMAIL to a valid e-mail address.');
  if (password.length < 10) throw new Error('Set ADMIN_PASSWORD (at least 10 characters).');

  const existing = await prisma.user.findUnique({ where: { email } });
  // --if-missing (used on server start): create the admin once, never reset a password changed later in the admin
  if (existing && process.argv.includes('--if-missing')) {
    console.log(`Admin account already exists: ${email}`);
    return;
  }
  const hash = await bcrypt.hash(password, 11);
  if (existing) {
    await prisma.user.update({ where: { id: existing.id }, data: { role: 'admin', password: hash, name, isActive: true } });
    console.log(`Admin account updated: ${email}`);
  } else {
    await prisma.user.create({ data: { email, name, password: hash, role: 'admin' } });
    console.log(`Admin account created: ${email}`);
  }
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
