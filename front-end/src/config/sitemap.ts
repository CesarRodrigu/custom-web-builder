/**
 * Sitemap entries for the Markdown mirrors produced by the product endpoint.
 *
 * `@astrojs/sitemap` only collects routes of type `page`, so the `.md`
 * endpoints have to be added explicitly through its `customPages` option.
 */
import { readdirSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { SitemapItem } from "@astrojs/sitemap";
import { DOCUMENT_EXTENSIONS } from "@custom-web-builder/shared/document-format";
import { contentRootUrl } from "@/config/content";

const PRODUCTS_DIRECTORY = fileURLToPath(new URL("products", contentRootUrl));

const ACCEPTED_EXTENSIONS = new Set(
  DOCUMENT_EXTENSIONS.map((extension) => `.${extension}`),
);

/**
 * Lists the ids of the product documents of the exported package.
 * @param directory Directory to walk, absolute or relative to the working directory.
 * @param root Directory used as the base of the returned ids.
 * @returns Product ids with forward slashes and without extension.
 */
export function listProductIds(
  directory: string = PRODUCTS_DIRECTORY,
  root: string = directory,
): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return listProductIds(path, root);
    }

    const extension = extname(entry.name);
    if (!ACCEPTED_EXTENSIONS.has(extension)) {
      return [];
    }

    return [
      relative(root, path).split(sep).join("/").slice(0, -extension.length),
    ];
  });
}

/**
 * Builds the sitemap URLs of every Markdown mirror for every locale.
 * @param site Deployed site URL, with or without a trailing slash.
 * @param productIds Ids of the product documents to mirror.
 * @param localeCodes URL segments of the supported locales.
 * @returns Absolute URLs without a trailing slash, so the `.md` suffix is kept.
 */
export function buildMarkdownPageUrls(
  site: URL | string,
  productIds: readonly string[],
  localeCodes: readonly string[],
): string[] {
  const siteUrl = new URL(site);
  if (!siteUrl.pathname.endsWith("/")) {
    siteUrl.pathname += "/";
  }

  return localeCodes.flatMap((locale) =>
    productIds.map(
      (id) => new URL(`${locale}/products/${id}.md`, siteUrl).href,
    ),
  );
}

/**
 * Keeps the Markdown mirrors in their own sitemap chunk.
 * @param item Sitemap entry under consideration.
 * @returns The entry when its path ends in `.md`, `undefined` otherwise.
 */
export function markdownSitemapChunk(
  item: SitemapItem,
): SitemapItem | undefined {
  return new URL(item.url).pathname.endsWith(".md") ? item : undefined;
}

/**
 * Chunk collectors registered in the sitemap integration.
 */
export const sitemapChunks = { markdown: markdownSitemapChunk };
