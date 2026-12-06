/**
 * Completion of a stored draft before it reaches the editor.
 *
 * The stored document is untrusted data: it may be older than the current
 * fields or written while the form was half filled. Every persistence adapter
 * runs this completion after parsing, so the editor always receives a full
 * draft whatever the backing store is.
 */
import {
  BLANK_PRICE,
  buildDefaultSku,
  type SiteConfigDraft,
} from "@/lib/catalog/schema";
import type { StoredDraft } from "@custom-web-builder/shared/catalog-schema";

/**
 * Completes a stored draft so the editor receives a full `SiteConfigDraft`.
 * Missing texts load blank, missing lists load empty and missing ids are
 * assigned above the highest one found. A missing SKU is generated from the
 * site and product names, avoiding every SKU already present. Pages load with
 * blank text when their fields are absent.
 * @param stored Draft read from storage; any field may be absent.
 * @returns The draft with every current field present.
 */
export function withCompleteDraft(stored: StoredDraft): SiteConfigDraft {
  const storedProducts = stored.products ?? [];
  const storedCategories = stored.categories ?? [];
  const storedPages = stored.pages ?? [];
  let nextId = storedProducts.reduce(
    (max, product) => Math.max(max, product.id ?? 0),
    0,
  );

  const taken = new Set<string>();
  for (const product of storedProducts) {
    const sku = product.sku?.trim().toUpperCase();
    if (sku) taken.add(sku);
  }

  const products = storedProducts.map((product) => {
    const storedSku = product.sku?.trim().toUpperCase() ?? "";
    const hasSku = storedSku !== "";
    const sku = hasSku
      ? storedSku
      : buildDefaultSku(stored.site?.name ?? "", product.name ?? "", taken);
    taken.add(sku);
    return {
      ...product,
      sku,
      skuAuto: product.skuAuto ?? !hasSku,
      name: product.name ?? "",
      price: product.price ?? BLANK_PRICE,
      categories: product.categories ?? [],
      folder: product.folder ?? "",
      shortDescription: product.shortDescription ?? "",
      mainImage: product.mainImage ?? "",
      images: product.images ?? [],
      id: product.id ?? ++nextId,
    };
  });

  let nextCategoryId = storedCategories.reduce(
    (max, category) => Math.max(max, category.id ?? 0),
    0,
  );
  const categories = storedCategories.map((category) => ({
    id: category.id ?? ++nextCategoryId,
    name: category.name ?? "",
    description: category.description ?? "",
    parentName: category.parentName ?? "",
  }));

  let nextPageId = storedPages.reduce(
    (max, page) => Math.max(max, page.id ?? 0),
    0,
  );
  const pages = storedPages.map((page) => ({
    id: page.id ?? ++nextPageId,
    title: page.title ?? "",
    slug: page.slug ?? "",
    slugAuto: page.slugAuto ?? false,
    summary: page.summary ?? "",
    body: page.body ?? "",
  }));

  return {
    site: {
      name: stored.site?.name ?? "",
      description: stored.site?.description ?? "",
      contactEmail: stored.site?.contactEmail ?? "",
    },
    folders: stored.folders ?? [],
    products,
    categories,
    pages,
  };
}
