/**
 * Helpers shared by the end-to-end specs.
 */
import type { Page } from "@playwright/test";
import {
  DRAFT_DATABASE_NAME,
  DRAFT_STORE_NAME,
} from "@custom-web-builder/shared/catalog-schema";

/**
 * Waits until the configuration editor island has hydrated, so every
 * interaction goes through React instead of racing the static server markup.
 *
 * Astro marks islands with an `ssr` attribute until hydration completes. The
 * page also renders a toast island, which can hydrate first, so the wait must
 * target the editor island by its component URL.
 * @param page Playwright page showing the editor.
 */
export async function waitForEditorHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const island = document.querySelector(
      'astro-island[component-url*="ConfigEditor"]',
    );
    return island !== null && !island.hasAttribute("ssr");
  });
}

/**
 * Waits until the editor has committed a draft with the given site name to
 * IndexedDB, so a reload does not race the asynchronous save.
 * @param page Playwright page showing the editor.
 * @param siteName Site name the stored draft must already carry.
 */
export async function waitForStoredSiteName(
  page: Page,
  siteName: string,
): Promise<void> {
  await page.waitForFunction(
    async ([databaseName, storeName, expectedName]) => {
      try {
        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(databaseName);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        const records = await new Promise<unknown[]>((resolve, reject) => {
          const request = database
            .transaction(storeName, "readonly")
            .objectStore(storeName)
            .getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        database.close();

        const stored = records[0] as { site?: { name?: string } } | undefined;
        return stored?.site?.name === expectedName;
      } catch {
        return false;
      }
    },
    [DRAFT_DATABASE_NAME, DRAFT_STORE_NAME, siteName],
  );
}
