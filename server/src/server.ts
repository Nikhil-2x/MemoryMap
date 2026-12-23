import { resolve } from 'node:path';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { loadEnv } from './config/env';

async function main(): Promise<void> {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);
  // Both src/ and dist/ sit one level inside server/.
  const app = createApp(env, { clientDir: resolve(import.meta.dirname, '../../client/dist') });
  const server = app.listen(env.PORT, (error?: Error) => {
    if (error) {
      console.error(`Could not listen on port ${env.PORT}: ${error.message}`);
      process.exit(1);
    }
    console.log(`MemoryMap API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
