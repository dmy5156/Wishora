import sharp from "sharp";
import {
  maxImageBytes,
  imageTypes,
} from "../../features/invitation/media/storage";

export function checkMetadata(
  size: number,
  type: string,
  actual: {
    ContentLength?: number;
    ContentType?: string;
    ContentEncoding?: string;
  },
) {
  if (
    size < 1 ||
    size > maxImageBytes ||
    !imageTypes.includes(type) ||
    actual.ContentLength !== size ||
    actual.ContentType !== type ||
    actual.ContentEncoding
  )
    throw new Error("Invalid object metadata");
}

export async function decodeUpload(
  bytes: Uint8Array,
  type: string,
  size: number,
) {
  checkMetadata(size, type, { ContentLength: bytes.length, ContentType: type });
  const image = sharp(bytes, { limitInputPixels: 40000000, failOn: "warning" });
  const meta = await image.metadata();
  if ("image/" + meta.format !== type || (meta.pages ?? 1) !== 1)
    throw new Error("Unsupported image");
  // Force decoding the entire raster. Signatures and metadata alone are insufficient.
  await image.raw().toBuffer();
}
