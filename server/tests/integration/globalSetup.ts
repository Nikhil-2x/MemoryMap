import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  interface ProvidedContext {
    mongoUri: string;
  }
}

/** Uses TEST_MONGODB_URI when given (as in CI), otherwise starts a real mongod. */
export default async function setup(project: TestProject) {
  const external = process.env.TEST_MONGODB_URI;
  if (external) {
    project.provide('mongoUri', external);
    return undefined;
  }
  const server = await MongoMemoryServer.create({
    binary: { downloadDir: resolve(import.meta.dirname, '../../../.data/mongodb-binaries') },
  });
  project.provide('mongoUri', server.getUri());
  return async () => {
    await server.stop();
  };
}
