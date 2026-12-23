import {
  METADATA_SOURCES,
  SUPPORTED_MIME_TYPES,
  isLocalDate,
  isLocalTime,
} from '@memorymap/shared';
import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { isValidCoordinates } from '../services/geo.service';

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true },
    /** GeoJSON order: [longitude, latitude]. */
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: ([longitude, latitude, ...rest]: number[]) =>
          rest.length === 0 && isValidCoordinates({ latitude, longitude }),
        message: 'Coordinates must be [longitude, latitude] within range',
      },
    },
  },
  { _id: false },
);

const photoSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: '', maxlength: 120 },
    notes: { type: String, default: '', maxlength: 2000 },
    originalFilename: { type: String, required: true, maxlength: 255 },
    fileHash: { type: String, required: true },
    mimeType: { type: String, enum: SUPPORTED_MIME_TYPES, required: true },
    originalSize: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },

    // Local values are strings on purpose: a JavaScript Date would attach a
    // timezone that the camera may never have recorded.
    capturedLocalDate: { type: String, validate: isLocalDate },
    capturedLocalTime: { type: String, validate: isLocalTime },
    captureTimezoneOffset: String,
    capturedAtUtc: Date,
    dateSource: { type: String, enum: METADATA_SOURCES, required: true },

    // Omitted entirely when unknown. No placeholder geometry is ever stored.
    location: { type: pointSchema, default: undefined },
    locationLabel: { type: String, maxlength: 120 },
    locationSource: { type: String, enum: METADATA_SOURCES, required: true },

    cameraMake: { type: String, maxlength: 80 },
    cameraModel: { type: String, maxlength: 80 },
    isFavourite: { type: Boolean, required: true, default: false },

    // select: false keeps image bytes out of every query that does not ask.
    previewData: { type: Buffer, required: true, select: false },
    thumbnailData: { type: Buffer, required: true, select: false },
    previewMimeType: { type: String, required: true },
    thumbnailMimeType: { type: String, required: true },
  },
  { timestamps: true },
);

photoSchema.index({ ownerId: 1, fileHash: 1 }, { unique: true });
photoSchema.index({ ownerId: 1, capturedLocalDate: 1, capturedLocalTime: 1, _id: 1 });
photoSchema.index({ ownerId: 1, createdAt: -1 });
photoSchema.index({ location: '2dsphere' });

export type Photo = InferSchemaType<typeof photoSchema>;
export type PhotoDocument = HydratedDocument<Photo>;
export const PhotoModel = model('Photo', photoSchema);
