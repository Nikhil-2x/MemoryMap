import { MEMORY_SOURCES } from '@memorymap/shared';
import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const memorySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 2000 },
    photoIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Photo' }], required: true },
    // Derived from the member photographs by MemoryService.syncDerivedFields.
    startDate: String,
    endDate: String,
    coverPhotoId: { type: Schema.Types.ObjectId, ref: 'Photo' },
    creationSource: { type: String, enum: MEMORY_SOURCES, required: true },
  },
  { timestamps: true },
);

memorySchema.index({ ownerId: 1, createdAt: -1 });
memorySchema.index({ ownerId: 1, startDate: -1 });
memorySchema.index({ ownerId: 1, photoIds: 1 });

export type Memory = InferSchemaType<typeof memorySchema>;
export type MemoryDocument = HydratedDocument<Memory>;
export const MemoryModel = model('Memory', memorySchema);
