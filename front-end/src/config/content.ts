/**
 * Location of the content package exported by `generator`.
 *
 * Vite requires literal glob patterns, so the two patterns below repeat the
 * folder name. Change them together with `CONTENT_DIR` when moving the package.
 */
export const CONTENT_DIR = "src/content";

/**
 * Raw site documents of the exported package, keyed by Vite module path.
 *
 * The glob call stays inside this function so the module can also be imported
 * by the e2e suite, which runs in Node without Vite's `import.meta.glob`.
 * @returns Site documents keyed by their Vite module path.
 */
export function loadSiteDocuments() {
  return import.meta.glob<string>("/src/content/site.*", {
    eager: true,
    query: "?raw",
    import: "default",
  });
}

/**
 * Bundled URLs of the packaged product images, keyed by Vite module path.
 *
 * The glob call stays inside this function so the module can also be imported
 * by the e2e suite, which runs in Node without Vite's `import.meta.glob`.
 * @returns Image URLs keyed by their Vite module path.
 */
export function loadPackageImages() {
  return import.meta.glob<string>("/src/content/images/products/*", {
    eager: true,
    query: "?url",
    import: "default",
  });
}

/** Project root resolved from this module, used to locate the content package. */
const projectRoot = new URL("../../", import.meta.url);

/** Filesystem URL of the content package root. */
export const contentRootUrl = new URL(`${CONTENT_DIR}/`, projectRoot);

/**
 * Builds a path relative to the project root, including the `./` prefix.
 * @param segments Path segments below the content package root.
 * @returns Path such as `./src/content/products`.
 */
export function contentPath(...segments: string[]): string {
  return `./${contentRelativePath(...segments)}`;
}

/**
 * Builds a path relative to the project root without the `./` prefix.
 * @param segments Path segments below the content package root.
 * @returns Path such as `src/content/products/baguette.json`.
 */
export function contentRelativePath(...segments: string[]): string {
  return [CONTENT_DIR, ...segments].join("/");
}

/**
 * Builds the key Vite assigns to a module of the content package.
 * @param segments Path segments below the content package root.
 * @returns Key such as `/src/content/images/products/cake.jpg`.
 */
export function contentModulePath(...segments: string[]): string {
  return `/${contentRelativePath(...segments)}`;
}
