import mongoose from 'mongoose';
import { MemoryModel } from '../models/memory';
import { PhotoModel } from '../models/photo';
import { UserModel } from '../models/user';

/**
 * Connects and waits for the indexes. The unique indexes are what enforce
 * duplicate detection, so the API must not accept requests before they exist.
 */
export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([UserModel.init(), PhotoModel.init(), MemoryModel.init()]);
}

export const disconnectDatabase = (): Promise<void> => mongoose.disconnect();
export const isDatabaseReady = (): boolean =>
  mongoose.connection.readyState === mongoose.ConnectionStates.connected;
