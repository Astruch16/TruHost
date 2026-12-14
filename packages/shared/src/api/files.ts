import { z } from 'zod';
import { id, isoDateTime } from '../primitives.js';

export const RECEIPT_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
] as const;
export const MAX_RECEIPT_BYTES = 20 * 1024 * 1024;

/** Property photos are resized and re-encoded as JPEG in the browser before upload (large and card renditions). */
export const PROPERTY_PHOTO_CONTENT_TYPES = ['image/jpeg'] as const;
export const MAX_PROPERTY_PHOTO_BYTES = 5 * 1024 * 1024;

/** Damage photos are resized and re-encoded as JPEG in the browser (an evidence copy and a thumbnail). */
export const DAMAGE_PHOTO_CONTENT_TYPES = ['image/jpeg'] as const;
export const MAX_DAMAGE_PHOTO_BYTES = 10 * 1024 * 1024;
/** Clean photos: the same renditions as damage photos (a large JPEG and a thumbnail, made in the browser). */
export const CLEAN_PHOTO_CONTENT_TYPES = ['image/jpeg'] as const;
export const MAX_CLEAN_PHOTO_BYTES = 10 * 1024 * 1024;

/** Avatars are cropped to a small square and re-encoded as JPEG in the browser. */
export const AVATAR_CONTENT_TYPES = ['image/jpeg'] as const;
export const MAX_AVATAR_BYTES = 1024 * 1024;

const declared = {
  /** Hex SHA-256 of the file; storage rejects any other body. */
  sha256: z.string().regex(/^[0-9a-f]{64}$/, 'Expected a lowercase hex SHA-256'),
  filename: z.string().trim().min(1).max(200).nullable().default(null),
};

/**
 * Ask for an upload URL. Type and size limits depend on the purpose.
 * Avatars belong to the uploading user, not a property.
 */
export const createUpload = z.discriminatedUnion('purpose', [
  z.object({
    purpose: z.literal('RECEIPT'),
    propertyId: id,
    contentType: z.enum(RECEIPT_CONTENT_TYPES),
    sizeBytes: z.number().int().min(1).max(MAX_RECEIPT_BYTES),
    ...declared,
  }),
  z.object({
    purpose: z.literal('PROPERTY_PHOTO'),
    propertyId: id,
    contentType: z.enum(PROPERTY_PHOTO_CONTENT_TYPES),
    sizeBytes: z.number().int().min(1).max(MAX_PROPERTY_PHOTO_BYTES),
    ...declared,
  }),
  z.object({
    purpose: z.literal('DAMAGE_PHOTO'),
    propertyId: id,
    contentType: z.enum(DAMAGE_PHOTO_CONTENT_TYPES),
    sizeBytes: z.number().int().min(1).max(MAX_DAMAGE_PHOTO_BYTES),
    ...declared,
  }),
  z.object({
    purpose: z.literal('CLEAN_PHOTO'),
    propertyId: id,
    contentType: z.enum(CLEAN_PHOTO_CONTENT_TYPES),
    sizeBytes: z.number().int().min(1).max(MAX_CLEAN_PHOTO_BYTES),
    ...declared,
  }),
  z.object({
    purpose: z.literal('AVATAR'),
    contentType: z.enum(AVATAR_CONTENT_TYPES),
    sizeBytes: z.number().int().min(1).max(MAX_AVATAR_BYTES),
    ...declared,
  }),
]);
export type CreateUpload = z.input<typeof createUpload>;

export const uploadTarget = z.object({
  fileId: id,
  upload: z.object({
    url: z.string(),
    method: z.literal('PUT'),
    headers: z.record(z.string(), z.string()),
    expiresAt: isoDateTime,
  }),
});
export type UploadTarget = z.infer<typeof uploadTarget>;

/** A short-lived viewing link, with what the file is (so a viewer can show a PDF or a photo in place). */
export const fileUrl = z.object({
  url: z.string(),
  expiresAt: isoDateTime,
  contentType: z.string(),
  filename: z.string().nullable(),
});
export type FileUrl = z.infer<typeof fileUrl>;
