import "server-only";
import sharp from "sharp";
import { createHash } from "node:crypto";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { quotaBytes } from "./quota";
import { checkMetadata, decodeUpload } from "./image";

const settings = z.object({
  R2_ENDPOINT: z
    .url()
    .refine(
      (value) =>
        /^https:\/\/[a-f0-9]{32}(?:\.(eu|fedramp))?\.r2\.cloudflarestorage\.com\/?$/.test(
          value,
        ) || /^http:\/\/127\.0\.0\.1:\d+$/.test(value),
    ),
  R2_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_USER_QUOTA_BYTES: quotaBytes,
});
type Asset = { object_key: string; size_bytes: number; mime_type: string };
export function storage() {
  const env = settings.parse(process.env);
  const Bucket = env.R2_BUCKET;
  const s3 = new S3Client({
    endpoint: env.R2_ENDPOINT,
    region: "auto",
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
  // Signed PUTs may reveal the staging path, never the permanent object key.
  const staging = (a: Asset) => ({
    Bucket,
    Key: "pending/" + createHash("sha256").update(a.object_key).digest("hex"),
  });
  const ready = (a: Asset) => ({ Bucket, Key: a.object_key });
  return {
    quota: env.R2_USER_QUOTA_BYTES,
    async guestImage(a: Asset, abortSignal: AbortSignal) {
      const file = await s3.send(new GetObjectCommand(ready(a)), {
        abortSignal,
      });
      if (!file.Body) throw new Error("Missing image");
      try {
        checkMetadata(a.size_bytes, a.mime_type, file);
        const bytes = await file.Body.transformToByteArray();
        if (bytes.length !== a.size_bytes) throw new Error("Incomplete image");
        // Auto-orient before dropping EXIF, including camera and GPS data.
        return await sharp(bytes, {
          limitInputPixels: 40000000,
          failOn: "warning",
        })
          .autoOrient()
          .resize({
            width: 2048,
            height: 2048,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 88 })
          .toBuffer();
      } finally {
        if ("destroy" in file.Body) file.Body.destroy();
      }
    },
    async checkReady(a: Asset) {
      const head = await s3.send(new HeadObjectCommand(ready(a)));
      checkMetadata(a.size_bytes, a.mime_type, head);
    },
    upload: (a: Asset) =>
      getSignedUrl(
        s3,
        new PutObjectCommand({
          ...staging(a),
          ContentLength: a.size_bytes,
          ContentType: a.mime_type,
        }),
        {
          expiresIn: 120,
          signableHeaders: new Set(["content-type", "content-length"]),
        },
      ),
    download: (a: Asset) =>
      getSignedUrl(s3, new GetObjectCommand(ready(a)), { expiresIn: 120 }),
    remove: (Key: string) => s3.send(new DeleteObjectCommand({ Bucket, Key })),
    stage: (a: Asset, Body: Uint8Array) =>
      s3.send(
        new PutObjectCommand({ ...staging(a), Body, ContentType: a.mime_type }),
      ),
    removePending: (a: Asset) => s3.send(new DeleteObjectCommand(staging(a))),
    async verify(a: Asset) {
      const head = await s3.send(new HeadObjectCommand(staging(a)));
      checkMetadata(a.size_bytes, a.mime_type, head);
      if (!head.ETag) throw new Error("Missing object tag");
      const file = await s3.send(
        new GetObjectCommand({ ...staging(a), IfMatch: head.ETag }),
      );
      checkMetadata(a.size_bytes, a.mime_type, file);
      if (!file.Body) throw new Error("Empty upload");
      const bytes = await file.Body.transformToByteArray();
      await decodeUpload(bytes, a.mime_type, a.size_bytes);
      // Never publish the writable staging object. Only these verified bytes are promoted.
      try {
        await s3.send(
          new PutObjectCommand({
            ...ready(a),
            Body: bytes,
            ContentType: a.mime_type,
            CacheControl: "private, no-store",
          }),
        );
        checkMetadata(
          a.size_bytes,
          a.mime_type,
          await s3.send(new HeadObjectCommand(ready(a))),
        );
      } catch (error) {
        // This attempt is exclusively claimed and has never been marked ready.
        await s3.send(new DeleteObjectCommand(ready(a)));
        throw error;
      }
    },
  };
}
