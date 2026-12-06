/**
 * Configuration contract shared by the editor and the exported package.
 *
 * The draft is what the user edits, the configuration is the normalized result
 * the generator exports. Both live here with their Zod schemas so a field added
 * to the model, including a content page, has one definition for every consumer
 * of the workspace.
 */
import { z } from "astro/zod";

import type { Category, CategoryDraft } from "./category";
import { categoryDraftSchema, categoryDraftShape } from "./category";
import type { FieldIssue } from "./validation";
import {
  ValidationCode,
  isValidCategoryName,
  isValidFolderPath,
} from "./validation";
import type { Product, ProductDraft } from "./product";
import {
  isMainImageConsistent,
  productDraftSchema,
  productDraftShape,
} from "./product";
import type { Page, PageDraft } from "./page";
import { pageDraftSchema, pageDraftShape } from "./page";
import type { SiteMeta } from "./site";
import { siteMetaSchema, siteMetaShape } from "./site";

/** Raw site configuration as edited in the form, before normalization. */
export interface SiteConfigDraft {
  /** Site metadata draft. */
  site: SiteMeta;
  /** User created folder paths below `products/`, including their ancestors. */
  folders: string[];
  /** Products of the catalog, possibly empty while the user adds entries. */
  products: ProductDraft[];
  /** Categories of the catalog, possibly empty while the user adds entries. */
  categories: CategoryDraft[];
  /** Content pages of the site, possibly empty while the user adds entries. */
  pages: PageDraft[];
}

/**
 * Properties of the whole draft configuration, with their types and no
 * validation rules.
 *
 * The full draft applies the rules to this shape and the stored draft derives
 * its partial from it, so the property list is defined once.
 */
export const siteConfigDraftShape = z.object({
  /** Site metadata draft. */
  site: siteMetaShape,
  /** User created folder paths. */
  folders: z.array(z.string()),
  /** Products of the catalog. */
  products: z.array(productDraftShape),
  /** Categories of the catalog. */
  categories: z.array(categoryDraftShape),
  /** Content pages of the site. */
  pages: z.array(pageDraftShape),
});

/**
 * Zod schema of the whole draft configuration.
 *
 * It applies the rules to `siteConfigDraftShape`, reusing the single product
 * and category draft schemas so every rule of the editor lives next to the
 * document it extends. This schema only adds the folder rule and the rules
 * that compare rows with each other.
 */
export const siteConfigDraftSchema = siteConfigDraftShape
  .extend({
    /** Site metadata draft. */
    site: siteMetaSchema,
    /** User created folder paths, each a safe slash separated path. */
    folders: z.array(
      z.string().refine(isValidFolderPath, ValidationCode.Folder),
    ),
    /** Products of the catalog, possibly empty. */
    products: z.array(productDraftSchema),
    /** Categories of the catalog, possibly empty. */
    categories: z.array(categoryDraftSchema),
    /** Content pages of the site, possibly empty. */
    pages: z.array(pageDraftSchema),
  })
  .superRefine((draft, context) => {
    draft.products.forEach((product, index) => {
      if (!isMainImageConsistent(product)) {
        context.addIssue({
          code: "custom",
          message: ValidationCode.MainImage,
          path: ["products", index, "mainImage"],
        });
      }
    });

    const categoryNameCounts = new Map<string, number>();
    for (const category of draft.categories) {
      const name = category.name.trim().toLowerCase();
      if (name === "") continue;
      categoryNameCounts.set(name, (categoryNameCounts.get(name) ?? 0) + 1);
    }
    draft.categories.forEach((category, index) => {
      const name = category.name.trim().toLowerCase();
      if (name !== "" && (categoryNameCounts.get(name) ?? 0) > 1) {
        context.addIssue({
          code: "custom",
          message: ValidationCode.DuplicateCategory,
          path: ["categories", index, "name"],
        });
      }
    });

    const categoryParent = new Map<string, string>();
    for (const category of draft.categories) {
      const name = category.name.trim().toLowerCase();
      const parentName = (category.parentName ?? "").trim().toLowerCase();
      if (
        name !== "" &&
        parentName !== "" &&
        name !== parentName &&
        categoryNameCounts.has(parentName)
      ) {
        categoryParent.set(name, parentName);
      }
    }
    draft.categories.forEach((category, index) => {
      const parentName = (category.parentName ?? "").trim();
      if (parentName === "") return;
      const name = category.name.trim().toLowerCase();
      const parent = parentName.toLowerCase();
      const parentPath = ["categories", index, "parentName"];
      if (
        !isValidCategoryName(parentName) ||
        parent === name ||
        !categoryNameCounts.has(parent)
      ) {
        context.addIssue({
          code: "custom",
          message: ValidationCode.InvalidCategoryParent,
          path: parentPath,
        });
        return;
      }
      const seen = new Set<string>([name]);
      let ancestor = categoryParent.get(name);
      while (ancestor !== undefined) {
        if (seen.has(ancestor)) {
          context.addIssue({
            code: "custom",
            message: ValidationCode.CategoryCycle,
            path: parentPath,
          });
          return;
        }
        seen.add(ancestor);
        ancestor = categoryParent.get(ancestor);
      }
    });

    const slugCounts = new Map<string, number>();
    for (const page of draft.pages) {
      const slug = page.slug.trim().toLowerCase();
      if (slug === "") continue;
      slugCounts.set(slug, (slugCounts.get(slug) ?? 0) + 1);
    }
    draft.pages.forEach((page, index) => {
      const slug = page.slug.trim().toLowerCase();
      if (slug !== "" && (slugCounts.get(slug) ?? 0) > 1) {
        context.addIssue({
          code: "custom",
          message: ValidationCode.DuplicatePage,
          path: ["pages", index, "slug"],
        });
      }
    });
  });

/** The declarative document the generator consumes and the front-end reads. */
export interface SiteConfig {
  /** Normalized site metadata. */
  site: SiteMeta;
  /** Normalized folder paths below `products/`, possibly empty. */
  folders: string[];
  /** Normalized products of the catalog, possibly empty. */
  products: Product[];
  /** Normalized categories of the catalog, possibly empty. */
  categories: Category[];
  /** Normalized content pages of the site, possibly empty. */
  pages: Page[];
}

/** Result of validating a draft: either the normalized configuration or its issues. */
export type SiteConfigValidation =
  | {
      /** The draft satisfies every schema rule. */
      valid: true;
      /** Normalized configuration, ready to be exported. */
      config: SiteConfig;
    }
  | {
      /** At least one field does not satisfy the schema. */
      valid: false;
      /** One issue per offending field, in schema order. */
      issues: FieldIssue[];
    };
