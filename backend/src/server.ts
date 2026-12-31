import { env } from './config/env.js';
import { buildApp } from './app.js';
import { prisma } from './core/prisma.js';

async function start() {
  const app = await buildApp();

  const shutdown = async () => {
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: env.PORT, host: env.HOST });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
