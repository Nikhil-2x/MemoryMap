/**
 * Runs a real local MongoDB server without installing one. The binary is
 * downloaded once by mongodb-memory-server and shared with the integration tests. Data is kept on disk in .data/mongo.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

const dbPath = resolve(import.meta.dirname, '../.data/mongo');
mkdirSync(dbPath, { recursive: true });

const server = await MongoMemoryServer.create({
  binary: { downloadDir: resolve(import.meta.dirname, '../.data/mongodb-binaries') },
  instance: { port: 27017, portGeneration: false, dbPath, storageEngine: 'wiredTiger' },
});
console.log(`MongoDB is running at ${server.getUri()} (data in ${dbPath}). Press Ctrl+C to stop.`);

const stop = () => {
  void server.stop({ doCleanup: false }).then(() => process.exit(0));
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
// The driver runs mongod as a child process, so keep this one alive.
setInterval(() => undefined, 60_000);
