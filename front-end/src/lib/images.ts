/**
 * Resolution of the image references shipped in the exported package.
 *
 * Uploaded images are unpacked with the configuration package. Vite
 * fingerprints those files at build time, so a document path has to be mapped
 * to the generated URL before it reaches an `<img>` element. Paths served from
 * `public/` and HTTP(S) URLs are returned unchanged.
 */
import { isPackageImagePath } from "@custom-web-builder/shared/catalog-schema";
import { contentModulePath, loadPackageImages } from "@/config/content";

const packageImages = loadPackageImages();

/**
 * Resolves one product image reference to the URL the browser can load.
 * @param reference Image reference read from an exported product document.
 * @returns The bundled URL for packaged images, the reference otherwise.
 */
export function resolveImageSrc(reference: string): string {
  const value = reference.trim();
  if (!isPackageImagePath(value)) return value;
  return packageImages[contentModulePath(value)] ?? value;
}
