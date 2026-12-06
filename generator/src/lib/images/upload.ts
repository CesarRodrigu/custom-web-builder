/**
 * Browser side preparation of a picked image file.
 *
 * The editor draft lives in web storage, so a raw photograph would quickly
 * exhaust the quota. Raster images are redrawn at a bounded size and encoded
 * as WebP (JPEG when WebP is unavailable); vector images are stored as they
 * are. The result is a data URL the shared image validation accepts and the
 * exporter can turn into a file of the package.
 */
import { isDataImageUrl, isSupportedImageMimeType } from "@/lib/catalog/schema";

/** Largest picked file accepted by the editor, in bytes. */
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Longest side of a raster image once it is stored in the draft, in pixels. */
export const MAX_IMAGE_DIMENSION = 1280;

/** Reason a picked file cannot be stored as a product image. */
export type ImageUploadError = "type" | "size";

/** Outcome of preparing one picked file for the draft. */
export interface ImageUploadResult {
  /** Data URL to store in the draft, present when the file was accepted. */
  dataUrl?: string;
  /** Reason the file was rejected, present when no data URL was produced. */
  error?: ImageUploadError;
}

/**
 * Reads one file as a base64 data URL.
 * @param file File picked by the user.
 * @returns The data URL with the unchanged file contents.
 */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Redraws one raster image at a bounded size and encodes it for the draft.
 * @param file Image file picked by the user.
 * @returns A WebP data URL, or a JPEG one when WebP encoding is unavailable.
 */
async function resizeRasterImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height),
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) {
    bitmap.close();
    return readAsDataUrl(file);
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const webp = canvas.toDataURL("image/webp", 0.82);
  return isDataImageUrl(webp) ? webp : canvas.toDataURL("image/jpeg", 0.82);
}

/**
 * Prepares one picked file for the editor draft.
 * @param file File picked by the user.
 * @returns The data URL to store, or the reason the file was rejected.
 */
export async function fileToDataUrl(file: File): Promise<ImageUploadResult> {
  if (!isSupportedImageMimeType(file.type)) return { error: "type" };
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) return { error: "size" };
  if (file.type === "image/svg+xml") {
    return { dataUrl: await readAsDataUrl(file) };
  }
  try {
    return { dataUrl: await resizeRasterImage(file) };
  } catch {
    return { dataUrl: await readAsDataUrl(file) };
  }
}
