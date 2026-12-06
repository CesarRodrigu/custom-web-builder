import { existsSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DOCUMENT_EXTENSIONS } from "@custom-web-builder/shared/document-format";
import { contentRootUrl } from "@/config/content";
import { locales } from "@/config/site";
import {
  buildMarkdownPageUrls,
  listProductIds,
  markdownSitemapChunk,
} from "@/config/sitemap";
import { describe, expect, it } from "vitest";

const productsDirectory = fileURLToPath(new URL("products", contentRootUrl));
const acceptedExtensions = DOCUMENT_EXTENSIONS.map(
  (extension) => `.${extension}`,
);

describe("sitemap config", () => {
  it("returns one id for every product document of the exported package", () => {
    const ids = listProductIds();
    const documents = readdirSync(productsDirectory, {
      withFileTypes: true,
    }).filter(
      (entry) =>
        entry.isFile() && acceptedExtensions.includes(extname(entry.name)),
    );

    expect(ids).toHaveLength(documents.length);

    for (const id of ids) {
      expect(
        acceptedExtensions.some((extension) =>
          existsSync(join(productsDirectory, `${id}${extension}`)),
        ),
      ).toBe(true);
    }
  });

  it("builds one Markdown URL per locale and product", () => {
    const ids = listProductIds();
    const urls = buildMarkdownPageUrls("https://example.com", ids, locales);

    expect(urls).toHaveLength(locales.length * ids.length);

    for (const locale of locales) {
      for (const id of ids) {
        expect(urls).toContain(
          `https://example.com/${locale}/products/${id}.md`,
        );
      }
    }
  });

  it("normalizes the site trailing slash without adding one to Markdown URLs", () => {
    const urls = buildMarkdownPageUrls("https://example.com/", ["a/b"], ["es"]);

    expect(urls).toEqual(["https://example.com/es/products/a/b.md"]);
  });

  it("keeps only Markdown mirrors in the Markdown chunk", () => {
    const markdown = { url: "https://example.com/es/products/baguette.md" };
    const html = { url: "https://example.com/es/products/baguette/" };
    const withQuery = {
      url: "https://example.com/es/products/baguette.md?v=1",
    };

    expect(markdownSitemapChunk(markdown)).toBe(markdown);
    expect(markdownSitemapChunk(html)).toBeUndefined();
    expect(markdownSitemapChunk(withQuery)).toBe(withQuery);
  });
});
