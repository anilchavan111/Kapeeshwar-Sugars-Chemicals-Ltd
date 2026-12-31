import { execSync } from 'node:child_process';

const isPg =
  process.env.DATABASE_PROVIDER === 'postgresql' ||
  (process.env.DATABASE_URL ?? '').startsWith('postgres');

const schema = isPg ? 'prisma/schema.postgresql.prisma' : 'prisma/schema.prisma';
console.log(`[KSCL Build] Generating Prisma Client using ${schema}...`);
execSync(`npx prisma generate --schema=${schema}`, { stdio: 'inherit' });
