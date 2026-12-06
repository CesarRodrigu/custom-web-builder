/**
 * Content collections backed by the package the generator exports: one document
 * per product under `products/`, one per category under `categories/` and one
 * per content page under `pages/`. Every collection validates its documents
 * with the schemas of the shared catalog contract, so the generator and this
 * site cannot drift. The product and category collections declare their
 * relationship as an Astro reference on the property that holds it: `categories`
 * on products and `products` on categories. The reader resolves both with
 * `getEntries()`. The site metadata is mirrored as constants in
 * `src/config/site-content.ts` and is not a content collection.
 */
import { defineCollection, reference } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import {
  categorySchema,
  pageSchema,
  productSchema,
} from "@custom-web-builder/shared/catalog-schema";
import { DOCUMENT_EXTENSIONS_GLOB } from "@custom-web-builder/shared/document-format";
import { toSlug } from "@custom-web-builder/shared/web-metadata";
import { contentPath } from "@/config/content";

const PATTERN = `**/*.${DOCUMENT_EXTENSIONS_GLOB}`;

const categoryReference = reference("categories");
const productReference = reference("products");

const products = defineCollection({
  loader: glob({
    pattern: PATTERN,
    base: contentPath("products"),
  }),
  schema: productSchema.transform((product) => ({
    ...product,
    categories: product.categories.map((name) =>
      categoryReference.parse(toSlug(name)),
    ),
  })),
});

const categories = defineCollection({
  loader: glob({
    pattern: PATTERN,
    base: contentPath("categories"),
    generateId: ({ data }) => data.id as string,
  }),
  schema: categorySchema.extend({
    products: z.array(productReference),
  }),
});

const pages = defineCollection({
  loader: glob({
    pattern: PATTERN,
    base: contentPath("pages"),
    generateId: ({ data }) => data.id as string,
  }),
  schema: pageSchema,
});

/** Collections read by the front-end pages. */
export const collections = { products, categories, pages };
