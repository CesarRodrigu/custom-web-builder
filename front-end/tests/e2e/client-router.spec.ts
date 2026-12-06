import { DARK_THEME_CLASS, THEME_STORAGE_KEY, Theme } from "@/config/theme";
import {
  PAGE_INTRO_TRANSITION,
  PAGE_TITLE_TRANSITION,
} from "@/config/transitions";
import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  categories,
  categoryPath,
  categoryProducts,
  escapeRegExp,
  productImageCount,
  productPath,
  productsPagePath,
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

/**
 * Reads the view-transition name the browser computes for one element.
 * @param locator Element to inspect.
 * @returns The computed name, or `none` when the element is not shared.
 */
async function readTransitionName(locator: Locator): Promise<string> {
  return locator.evaluate(
    (element) => getComputedStyle(element).viewTransitionName,
  );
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

  test("animates the page content, the text and the product fields between routes", async ({
    page,
  }) => {
    const product = sortedProducts("es").find(
      (candidate) =>
        candidate.categories.length > 0 &&
        candidate.shortDescription &&
        candidate.stock !== undefined &&
        candidate.status,
    );
    test.skip(!product, "The exported catalog has no complete product");

    await page.goto(productsPagePath("es", 1));
    expect(await readTransitionName(page.locator("html"))).not.toBe("none");
    expect(await readTransitionName(page.locator("main"))).toBe("none");
    expect(await readTransitionName(page.locator("h1"))).toBe(
      PAGE_TITLE_TRANSITION,
    );
    expect(await readTransitionName(page.locator("main header p"))).toBe(
      PAGE_INTRO_TRANSITION,
    );

    const card = page
      .getByTestId("product-link")
      .filter({ hasText: product.name });
    const fields = {
      image: await readTransitionName(card.locator("img")),
      name: await readTransitionName(card.getByTestId("product-name")),
      description: await readTransitionName(
        card.getByTestId("product-description"),
      ),
      price: await readTransitionName(card.getByTestId("product-price")),
      stock: await readTransitionName(card.getByTestId("product-stock")),
      status: await readTransitionName(card.getByTestId("product-status")),
    };
    for (const [field, name] of Object.entries(fields)) {
      expect(name, `The card ${field} has no transition name`).not.toBe("none");
    }
    const cardCategories = await card
      .getByTestId("product-category")
      .evaluateAll((elements) =>
        elements.map((element) => getComputedStyle(element).viewTransitionName),
      );
    expect(cardCategories.length).toBeGreaterThan(0);
    for (const name of cardCategories) {
      expect(name, "The card category has no transition name").not.toBe("none");
    }

    await card.click();
    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(productPath(product, "es"))}$`),
    );
    expect(await readTransitionName(page.locator("main"))).toBe("none");
    expect(await readTransitionName(page.locator("main img").first())).toBe(
      fields.image,
    );
    expect(await readTransitionName(page.locator("h1"))).toBe(fields.name);
    expect(
      await readTransitionName(page.getByTestId("product-description")),
    ).toBe(fields.description);
    expect(await readTransitionName(page.getByTestId("product-price"))).toBe(
      fields.price,
    );
    expect(await readTransitionName(page.getByTestId("product-stock"))).toBe(
      fields.stock,
    );
    expect(await readTransitionName(page.getByTestId("product-status"))).toBe(
      fields.status,
    );
    const detailCategories = await page
      .getByTestId("product-category")
      .evaluateAll((elements) =>
        elements.map((element) => getComputedStyle(element).viewTransitionName),
      );
    expect(detailCategories.sort()).toEqual([...cardCategories].sort());
  });

  test("links the category card fields to the category page", async ({
    page,
  }) => {
    const category = categories.find(
      (candidate) =>
        candidate.description &&
        categoryProducts(candidate).some(
          (product) => productImageCount(product) > 0,
        ),
    );
    test.skip(!category, "The exported catalog has no complete category");

    await page.goto("/es/categories/");
    const card = page
      .getByTestId("category-link")
      .filter({ hasText: category.name });
    const fields = {
      image: await readTransitionName(card.getByTestId("category-image")),
      name: await readTransitionName(card.getByTestId("category-name")),
      description: await readTransitionName(
        card.getByTestId("category-description"),
      ),
      count: await readTransitionName(card.getByTestId("category-count")),
    };
    for (const [field, name] of Object.entries(fields)) {
      expect(
        name,
        `The category card ${field} has no transition name`,
      ).not.toBe("none");
    }
    expect(new Set(Object.values(fields)).size).toBe(
      Object.keys(fields).length,
    );

    await card.click();
    await expect(page).toHaveURL(
      new RegExp(`${escapeRegExp(categoryPath(category, "es"))}$`),
    );
    expect(await readTransitionName(page.getByTestId("category-image"))).toBe(
      fields.image,
    );
    expect(await readTransitionName(page.locator("h1"))).toBe(fields.name);
    expect(await readTransitionName(page.locator("main header p"))).toBe(
      fields.description,
    );
    expect(await readTransitionName(page.getByTestId("category-count"))).toBe(
      fields.count,
    );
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
