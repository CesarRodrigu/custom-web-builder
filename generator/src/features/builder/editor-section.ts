/**
 * Section navigation of the configuration editor.
 *
 * The editor shows one page at a time: the site configuration, one product
 * page or the export page. This module holds the section model plus the
 * helpers shared by every navigation entry: the stable dependency key, the
 * DOM ids of the page inputs and the focus jump.
 */
import type {
  CategoryDraft,
  PageDraft,
  ProductDraft,
  SiteMetaDraft,
} from "@/lib/catalog/schema";

/** Kinds of page the editor can show on its main area. */
export const EditorSectionKind = {
  /** The site configuration page. */
  Config: "config",
  /** One product page, by position within the catalog. */
  Product: "product",
  /** One category page, by position within the catalog. */
  Category: "category",
  /** One content page, by position within the site. */
  Page: "page",
  /** The export page, where the format is chosen and the download starts. */
  Export: "export",
} as const;

/** Kind of page currently open on the main area of the editor. */
export type EditorSectionKind =
  (typeof EditorSectionKind)[keyof typeof EditorSectionKind];

/** Section currently open on the main area of the editor. */
export type EditorSection =
  | {
      /** The site configuration page. */
      kind: typeof EditorSectionKind.Config;
    }
  | {
      /** One product page, by position within the catalog. */
      kind: typeof EditorSectionKind.Product;
      index: number;
    }
  | {
      /** One category page, by position within the catalog. */
      kind: typeof EditorSectionKind.Category;
      index: number;
    }
  | {
      /** One content page, by position within the site. */
      kind: typeof EditorSectionKind.Page;
      index: number;
    }
  | {
      /** The export page, where the format is chosen and the download starts. */
      kind: typeof EditorSectionKind.Export;
    };

/**
 * Converts a section into a stable value usable inside effect dependencies.
 * @param section Section object.
 * @returns String identifier of the section and its index.
 */
export function toSectionKey(section: EditorSection): string {
  if (
    section.kind === EditorSectionKind.Product ||
    section.kind === EditorSectionKind.Category ||
    section.kind === EditorSectionKind.Page
  ) {
    return `${section.kind}-${section.index}`;
  }
  return section.kind;
}

/**
 * DOM id of a site input, so its label can point at it and tests can select it.
 * @param field Site draft field of the input.
 * @returns The input id, like `site-name`.
 */
export function siteInputId(field: keyof SiteMetaDraft): string {
  return `site-${field}`;
}

/**
 * DOM id of a product input, so its label can point at it and tests can select it.
 * @param index Position of the product within the catalog.
 * @param field Product draft field of the input.
 * @returns The input id, like `product-0-name`.
 */
export function productInputId(
  index: number,
  field: keyof ProductDraft,
): string {
  return `product-${index}-${field}`;
}

/**
 * DOM id of a category input, so its label can point at it and tests can select it.
 * @param index Position of the category within the catalog.
 * @param field Category draft field of the input.
 * @returns The input id, like `category-0-name`.
 */
export function categoryInputId(
  index: number,
  field: keyof CategoryDraft,
): string {
  return `category-${index}-${field}`;
}

/**
 * DOM id of a content page input, so its label can point at it and tests can
 * select it.
 * @param index Position of the page within the site.
 * @param field Page draft field of the input.
 * @returns The input id, like `page-0-title`.
 */
export function pageInputId(index: number, field: keyof PageDraft): string {
  return `page-${index}-${field}`;
}

/**
 * Moves the focus to one input of the current page, scrolling it into view;
 * this is what section navigation does when the user selects an entry.
 * @param id DOM id of the target input.
 */
export function goTo(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;
  element.scrollIntoView({ behavior: "smooth", block: "start" });
  element.focus({ preventScroll: true });
}
