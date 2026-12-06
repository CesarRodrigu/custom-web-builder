/**
 * Reads the configuration package the generator exports from the content
 * collections defined in `src/content.config.ts`.
 *
 * The product and category collections declare their relationship as an Astro
 * reference on the property that holds it: `categories` on products and
 * `products` on categories. Only the load functions depend on the Astro source,
 * so a live collection replaces their bodies and leaves the page components
 * untouched. Content pages carry no references: they are rendered as one route
 * each and linked from the site header.
 */
import { getCollection, getEntries } from "astro:content";
import {
  sortProductsForDisplay,
  toCatalogProduct,
  type CatalogProduct,
} from "@/lib/catalog";
import type { CatalogCategory, ResolvedCategoryDocument } from "@/lib/category";
import type { Locale } from "@/config/site";
import type { GetStaticPathsOptions, GetStaticPathsResult } from "astro";
import {
  categoryPaths,
  type PageDocument,
  type ParsedProduct,
} from "@custom-web-builder/shared/catalog-schema";
import { productsPageSize } from "@/config/catalog";

/** Entry shape shared by build-time and live content collections. */
export interface CatalogEntry<TData> {
  /** Entry id, unique inside its collection. */
  id: string;
  /** Validated document carried by the entry. */
  data: TData;
}

/** Product document read from its collection, with its category references. */
export type ReferencedProductDocument = Omit<ParsedProduct, "categories"> & {
  categories: Array<{ collection: "categories"; id: string }>;
};

/** Category document read from its collection, with its product references. */
export type ReferencedCategoryDocument = Omit<
  ResolvedCategoryDocument,
  "products"
> & {
  products: Array<{ collection: "products"; id: string }>;
};

type Cacheable = {
  cacheKey: string;
};

/**
 * Returns the category entries a product references.
 * @param product Product entry read from the collection.
 * @returns Referenced categories, without those missing from the collection.
 */
export async function getProductCategories(
  product: CatalogEntry<ReferencedProductDocument>,
): Promise<CatalogEntry<ResolvedCategoryDocument>[]> {
  const referenced = await getEntries(product.data.categories);
  return referenced
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .map((entry) => ({ id: entry.id, data: entry.data }));
}

/**
 * Returns the product entries a category references.
 * @param category Category entry read from the collection.
 * @returns Referenced products, without those missing from the collection.
 */
export async function getCategoryProducts(
  category: CatalogEntry<ReferencedCategoryDocument>,
): Promise<CatalogEntry<ReferencedProductDocument>[]> {
  const referenced = await getEntries(category.data.products);
  return referenced
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .map((entry) => ({ id: entry.id, data: entry.data }));
}

/**
 * Reads the folder chain of every category of the collection.
 *
 * The chain is the same one the generator uses to place category documents,
 * so product links, category cards and detail routes agree on one URL.
 * @returns One nested path per category id.
 */
async function loadCategoryPaths(): Promise<Map<string, string>> {
  const entries = await getCollection("categories");
  const paths = categoryPaths(
    entries.map((entry) => ({
      id: entry.id,
      parentId: entry.data.parentId,
    })),
  );
  return new Map([...paths].map(([id, segments]) => [id, segments.join("/")]));
}
type CacheableCatalogProduct = CatalogProduct & Cacheable;
/**
 * Reads every product and resolves the categories it references.
 *
 * This is one of the two functions tied to the collection API. A live source
 * replaces its body with `getLiveCollection` and `getLiveEntry`, unwraps
 * `entries` and handles `error`, and leaves the catalog builder untouched.
 * @returns Products ready to render, with their category names.
 */
export async function loadProducts(): Promise<CacheableCatalogProduct[]> {
  const products = await getCollection("products");
  const pathsById = await loadCategoryPaths();

  return Promise.all(
    products.map(async (product) => {
      const referenced = await getProductCategories(product);
      const categoryNames = referenced.map((category) => category.data.name);
      const linkedCategories = referenced.map((category) => ({
        id: category.id,
        name: category.data.name,
        path: pathsById.get(category.id) ?? category.id,
      }));

      return {
        ...toCatalogProduct(product.id, {
          ...product.data,
          categories: categoryNames,
        }),
        categoryNames,
        linkedCategories,
        cacheKey: String(product.digest),
      };
    }),
  );
}
type CacheableCatalogCategory = CatalogCategory & Cacheable;

/**
 * Reads every category and resolves the products it references.
 *
 * This is one of the two functions tied to the collection API. A live source
 * replaces its body with `getLiveCollection` and `getLiveEntry`, unwraps
 * `entries` and handles `error`, and leaves the catalog builder untouched.
 * @returns Categories ready to render, with their referenced products.
 */
export async function loadCategories(): Promise<CacheableCatalogCategory[]> {
  const categories = await getCollection("categories");
  const pathsById = await loadCategoryPaths();

  return Promise.all(
    categories.map(async (category) => {
      const referenced = await getCategoryProducts(category);
      const products = await Promise.all(
        referenced.map(async (product) => {
          const categoryNames = (await getProductCategories(product)).map(
            (category) => category.data.name,
          );

          return {
            ...toCatalogProduct(product.id, {
              ...product.data,
              categories: categoryNames,
            }),
            categoryNames,
          };
        }),
      );

      return {
        id: category.id,
        name: category.data.name,
        path: pathsById.get(category.id) ?? category.id,
        ...(category.data.description
          ? { description: category.data.description }
          : {}),
        ...(category.data.parentId ? { parentId: category.data.parentId } : {}),
        products,
        cacheKey: String(category.digest),
      };
    }),
  );
}

/**
 * Builds one static path per product of the catalog.
 * @returns One path per product, with the product and its categories as props.
 */
export async function getProductStaticPaths(): Promise<GetStaticPathsResult> {
  const products = await loadProducts();

  return products.map((product) => ({
    params: { id: product.id },
    props: {
      product,
      categories: product.linkedCategories ?? [],
    },
    cacheKey: product.cacheKey,
  }));
}

/**
 * Builds the static paths of the paginated products grid for one locale.
 * @param locale Locale that decides the display order of the products.
 * @param paginate Pagination helper Astro provides to split the sorted products into pages.
 * @returns One path per page, with its slice of products as props.
 */
export async function getProductsPageStaticPaths(
  locale: Locale,
  paginate: GetStaticPathsOptions["paginate"],
): Promise<GetStaticPathsResult> {
  const products = await loadProducts();
  const sorted = sortProductsForDisplay(products, locale);

  return paginate(sorted, { pageSize: productsPageSize });
}

/**
 * Builds one static path per category of the catalog. The parent chain becomes
 * a nested route, so a category detail URL mirrors the exported folder tree.
 * @returns One nested path per category, with the category as prop.
 */
export async function getCategoryStaticPaths(): Promise<GetStaticPathsResult> {
  const categories = await loadCategories();

  return categories.map((category) => ({
    params: { id: category.path },
    props: { category },
    cacheKey: category.cacheKey,
  }));
}

/** Content page ready to render, with the collection entry id as its route id. */
export type SitePage = Pick<PageDocument, "title" | "summary" | "body"> &
  Cacheable & {
    id: string;
  };
type CacheableSitePage = SitePage & Cacheable;

/**
 * Reads every content page exported by the generator.
 *
 * This is one of the functions tied to the collection API. A live source
 * replaces its body with `getLiveCollection`, unwraps `entries` and handles
 * `error`, and leaves the page component untouched.
 * @returns Content pages with their route ids.
 */
export async function loadPages(): Promise<CacheableSitePage[]> {
  const entries = await getCollection("pages");

  return entries.map((entry) => ({
    id: entry.id,
    title: entry.data.title,
    ...(entry.data.summary ? { summary: entry.data.summary } : {}),
    body: entry.data.body,
    cacheKey: String(entry.digest),
  }));
}

/**
 * Builds one static path per content page of the site.
 * @returns One path per page, with the page as prop.
 */
export async function getPageStaticPaths(): Promise<GetStaticPathsResult> {
  const pages = await loadPages();

  return pages.map((page) => ({
    params: { id: page.id },
    props: { page },
    cacheKey: page.cacheKey,
  }));
}

/**
 * Reads the title and route id of every content page for the site navigation.
 * @returns One link per content page, in collection order.
 */
export async function loadPageLinks(): Promise<
  Pick<SitePage, "id" | "title">[]
> {
  const pages = await loadPages();
  return pages.map(({ id, title }) => ({ id, title }));
}
