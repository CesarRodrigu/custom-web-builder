import { DARK_THEME_CLASS, THEME_STORAGE_KEY, Theme } from "@/config/theme";
import { expect, test, type Page } from "@playwright/test";

import {
  escapeRegExp,
  productPath,
  site,
  sortedProducts,
} from "@tests/e2e/content";
import { waitForEditorHydration } from "@tests/e2e/helpers";

/** Property set on `window` to detect whether the document survived a navigation. */
const DOCUMENT_MARKER = "clientRouterDocument";

/**
 * Flags the current document so a full page load would drop the flag.
 * @param page Page under test.
 */
async function markDocument(page: Page): Promise<void> {
  await page.evaluate((marker) => {
    (window as unknown as Record<string, boolean>)[marker] = true;
  }, DOCUMENT_MARKER);
}

/**
 * Reads the flag left by `markDocument`.
 * @param page Page under test.
 * @returns Whether the same document is still active.
 */
async function isSameDocument(page: Page): Promise<boolean> {
  return page.evaluate(
    (marker) => Boolean((window as unknown as Record<string, boolean>)[marker]),
    DOCUMENT_MARKER,
  );
}

/**
 * Follows the products link of the header navigation.
 * @param page Page under test.
 */
async function openProducts(page: Page): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("navigation")
    .getByRole("link", { name: "Productos", exact: true })
    .click();
}

test.describe("client-side routing", () => {
  test("navigates between pages without reloading the document", async ({
    page,
  }) => {
    await page.goto("/es/");
    await markDocument(page);

    await openProducts(page);

    await expect(page).toHaveURL(/\/es\/products\/?$/);
    await expect(page).toHaveTitle(`Productos | ${site.name}`);
    expect(await isSameDocument(page)).toBe(true);
  });

  test("keeps the selected palette after a client-side navigation", async ({
    page,
  }) => {
    const product = sortedProducts("es")[0];
    test.skip(!product, "The exported catalog has no products");

    await page.goto("/es/");
    await waitForEditorHydration(page);
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await page.getByRole("menuitem", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(DARK_THEME_CLASS);

    await markDocument(page);
    await openProducts(page);
    await expect(page.locator("html")).toHaveClass(DARK_THEME_CLASS);

    await page
      .getByTestId("product-link")
      .filter({ hasText: product.name })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(productPath(product, "es"))}$`),
    );
    await expect(page.locator("html")).toHaveClass(DARK_THEME_CLASS);
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        THEME_STORAGE_KEY,
      ),
    ).toBe(Theme.Dark);
    expect(await isSameDocument(page)).toBe(true);
  });

  test("updates the document language when the next page uses another locale", async ({
    page,
  }) => {
    await page.goto("/es/");
    await markDocument(page);
    await page.evaluate(() => {
      const link = document.createElement("a");
      link.href = "/en/";
      link.textContent = "English";
      document.body.append(link);
    });
    await page.getByRole("link", { name: "English", exact: true }).click();

    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(`Home page | ${site.name}`);
    expect(await isSameDocument(page)).toBe(true);
  });
});
