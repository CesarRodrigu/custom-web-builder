/**
 * Image assets of the exported configuration package.
 *
 * Uploaded images reach the export as base64 data URLs in the draft. This
 * module gives each one a stable path under `images/products/`, keeps the bytes
 * as a data URL so the ZIP writer can decode them, and rewrites the product
 * documents to use those package paths. The same configuration always yields
 * the same file names, so an export stays reproducible.
 */
import {
  IMAGE_MIME_TYPES,
  isDataImageUrl,
  type ImageMimeType,
} from "@custom-web-builder/shared/catalog-schema";
import { toSlug } from "@custom-web-builder/shared/web-metadata";
import type { SiteConfig } from "@/lib/catalog/schema";

/** Folder that holds the uploaded images inside the package. */
export const PACKAGE_IMAGES_FOLDER = "images/products";

/** File extension written for each supported image type. */
const MIME_EXTENSIONS: Record<ImageMimeType, string> = {
  [IMAGE_MIME_TYPES.Png]: "png",
  [IMAGE_MIME_TYPES.Jpeg]: "jpg",
  [IMAGE_MIME_TYPES.Webp]: "webp",
  [IMAGE_MIME_TYPES.Gif]: "gif",
  [IMAGE_MIME_TYPES.Avif]: "avif",
  [IMAGE_MIME_TYPES.Svg]: "svg",
};

/** Image files and the references that point at them. */
export interface ImageAssets {
  /** Package path to data URL holding the image bytes. */
  files: Record<string, string>;
  /** Draft data URL to the package path that replaces it in documents. */
  references: ReadonlyMap<string, string>;
}

/**
 * Reads the MIME type of a data URL.
 * @param dataUrl Base64 image data URL held by the draft.
 * @returns The declared MIME type, or `undefined` when the header is missing.
 */
export function dataUrlMimeType(dataUrl: string): string | undefined {
  return /^data:([^;,]+);base64,/.exec(dataUrl.trim())?.[1];
}

/**
 * Builds the package file name of one uploaded image.
 * @param productName Name of the product that owns the image.
 * @param position One-based position of the image in the product references.
 * @param extension File extension derived from the image type.
 * @returns A safe file name such as `tarta-de-manzana-2.webp`.
 */
export function imageFileName(
  productName: string,
  position: number,
  extension: string,
): string {
  return `${toSlug(productName) || "product"}-${position}.${extension}`;
}

/**
 * Collects the uploaded images of one configuration and the references that
 * replace them. Repeated uses of the same image share one file, and a name
 * collision gets a numeric suffix so no file overwrites another.
 * @param config Validated site configuration.
 * @returns The image files to write and the map used to rewrite documents.
 */
export function collectImageAssets(config: SiteConfig): ImageAssets {
  const files: Record<string, string> = {};
  const references = new Map<string, string>();
  const usedPaths = new Set<string>();

  for (const product of config.products) {
    [product.mainImage, ...product.images].forEach((reference, index) => {
      const dataUrl = reference.trim();
      if (!isDataImageUrl(dataUrl) || references.has(dataUrl)) return;
      const mime = dataUrlMimeType(dataUrl);
      const extension = mime
        ? MIME_EXTENSIONS[mime as ImageMimeType]
        : undefined;
      if (extension === undefined) return;

      const base = imageFileName(product.name, index + 1, extension);
      let fileName = base;
      let suffix = 2;
      while (usedPaths.has(fileName)) {
        fileName = `${base.replace(/\.[^.]+$/, "")}-${suffix}.${extension}`;
        suffix += 1;
      }
      usedPaths.add(fileName);
      const path = `${PACKAGE_IMAGES_FOLDER}/${fileName}`;
      files[path] = dataUrl;
      references.set(dataUrl, path);
    });
  }

  return { files, references };
}

/**
 * Replaces one uploaded image reference with its package path.
 * @param value Image reference held by the draft.
 * @param references Map built from the same configuration.
 * @returns The package path for uploaded images, the original reference otherwise.
 */
export function toPackageImageReference(
  value: string,
  references: ReadonlyMap<string, string>,
): string {
  return references.get(value.trim()) ?? value;
}

/**
 * Extracts the base64 payload of one image data URL for the ZIP writer.
 * @param dataUrl Base64 image data URL held by the package map.
 * @returns The base64 payload, without the data URL header.
 */
export function dataUrlToBase64(dataUrl: string): string {
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}
