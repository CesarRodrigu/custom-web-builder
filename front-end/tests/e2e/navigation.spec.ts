import { expect, test, type Page } from "@playwright/test";

import {
  categories,
  categoryChildren,
  categoryPath,
  escapeRegExp,
  rootCategories,
} from "@tests/e2e/content";

const parent = rootCategories().find((category) =>
  categoryChildren(category).some(
    (child) => categoryChildren(child).length > 0,
  ),
);
const child = parent
  ? categoryChildren(parent).find(
      (candidate) => categoryChildren(candidate).length > 0,
    )
  : undefined;
const grandchild = child ? categoryChildren(child)[0] : undefined;

/**
 * Waits for the navigation island to hydrate and opens the categories menu.
 * @param page Page under test.
 * @param categoriesLabel Localized label of the categories trigger.
 * @returns The hydrated categories trigger.
 */
async function openCategoriesMenu(
  page: Page,
  categoriesLabel: string,
): Promise<ReturnType<Page["getByRole"]>> {
  await page
    .locator('astro-island[component-url*="SiteNav"]:not([ssr])')
    .waitFor();
  const trigger = page.getByRole("button", {
    name: categoriesLabel,
    exact: true,
  });
  await trigger.hover({ force: true });
  await expect(
    page.locator('[data-slot="navigation-menu-content"]').first(),
  ).toBeVisible();
  return trigger;
}

const navigationPages = [
  {
    locale: "es",
    path: "/es/",
    categoriesLabel: "Categorías",
    subcategoriesLabel: "Mostrar subcategorías",
  },
  {
    locale: "en",
    path: "/en/",
    categoriesLabel: "Categories",
    subcategoriesLabel: "Show subcategories",
  },
] as const;

for (const {
  locale,
  path,
  categoriesLabel,
  subcategoriesLabel,
} of navigationPages) {
  test.describe(`category navigation at ${path}`, () => {
    test("opens the categories index when the trigger is clicked", async ({
      page,
    }) => {
      await page.goto(path);

      await page
        .locator('astro-island[component-url*="SiteNav"]:not([ssr])')
        .waitFor();
      await page
        .getByRole("button", { name: categoriesLabel, exact: true })
        .click();

      await expect(page).toHaveURL(new RegExp(`/${locale}/categories/$`));
    });

    test("lists the root categories when Categorías is hovered", async ({
      page,
    }) => {
      await page.goto(path);
      await openCategoriesMenu(page, categoriesLabel);

      for (const category of rootCategories()) {
        if (categoryChildren(category).length === 0) {
          await expect(
            page.getByRole("link", { name: category.name, exact: true }),
          ).toBeVisible();
        } else {
          await expect(
            page.getByRole("button", {
              name: `${subcategoriesLabel}: ${category.name}`,
              exact: true,
            }),
          ).toBeVisible();
        }
      }
    });

    test("links parent categories to their own pages", async ({ page }) => {
      await page.goto(path);
      await openCategoriesMenu(page, categoriesLabel);

      const parents = rootCategories().filter(
        (category) => categoryChildren(category).length > 0,
      );
      for (const category of parents) {
        const trigger = page.getByRole("button", {
          name: `${subcategoriesLabel}: ${category.name}`,
          exact: true,
        });
        await expect(trigger).toHaveAttribute(
          "href",
          categoryPath(category, locale),
        );
        await expect(trigger.locator("svg")).toHaveCount(1);
      }
    });

    test("navigates to a parent category when it is clicked", async ({
      page,
    }) => {
      const category = rootCategories().find(
        (item) => categoryChildren(item).length > 0,
      );
      test.skip(!category, "The exported catalog has no subcategories");

      await page.goto(path);
      await openCategoriesMenu(page, categoriesLabel);
      await page
        .getByRole("button", {
          name: `${subcategoriesLabel}: ${category!.name}`,
          exact: true,
        })
        .click();

      await expect(page).toHaveURL(
        new RegExp(`${escapeRegExp(categoryPath(category!, locale))}$`),
      );
    });

    test("reveals the subcategories of a parent on hover", async ({ page }) => {
      test.skip(!parent || !child, "The exported catalog has no subcategories");

      await page.goto(path);
      await openCategoriesMenu(page, categoriesLabel);

      await page
        .getByRole("button", {
          name: `${subcategoriesLabel}: ${parent!.name}`,
          exact: true,
        })
        .hover({ force: true });
      await expect(
        page.locator('[data-slot="navigation-menu-content"]').nth(1),
      ).toBeVisible();

      await expect(
        page.getByRole("button", {
          name: `${subcategoriesLabel}: ${child!.name}`,
          exact: true,
        }),
      ).toBeVisible();
    });

    test("reveals a third level and navigates to its leaf", async ({
      page,
    }) => {
      test.skip(
        !parent || !child || !grandchild,
        "The exported catalog has no three-level hierarchy",
      );

      await page.goto(path);
      await openCategoriesMenu(page, categoriesLabel);

      await page
        .getByRole("button", {
          name: `${subcategoriesLabel}: ${parent!.name}`,
          exact: true,
        })
        .hover({ force: true });
      await page
        .getByRole("button", {
          name: `${subcategoriesLabel}: ${child!.name}`,
          exact: true,
        })
        .hover({ force: true });
      await expect(
        page.locator('[data-slot="navigation-menu-content"]').nth(2),
      ).toBeVisible();

      const leaf = grandchild;
      const leafLink = page.getByRole("link", { name: leaf.name, exact: true });
      await expect(leafLink).toBeVisible();
      await leafLink.dispatchEvent("click");
      await expect(page).toHaveURL(
        new RegExp(`${escapeRegExp(categoryPath(leaf, locale))}$`),
      );
    });

    test("opens the menu and closes it with Escape", async ({ page }) => {
      await page.goto(path);

      await page
        .locator('astro-island[component-url*="SiteNav"]:not([ssr])')
        .waitFor();
      const trigger = page.getByRole("button", {
        name: categoriesLabel,
        exact: true,
      });
      const menu = page
        .locator('[data-slot="navigation-menu-content"]')
        .first();

      await expect(menu).toBeHidden();
      await trigger.hover({ force: true });
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(menu).toBeVisible();

      await trigger.press("Escape");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await expect(menu).toBeHidden();
    });
  });
}

test("the exported hierarchy has at least one three-level branch", () => {
  expect(
    categories.some((category) =>
      categories.some(
        (child) =>
          child.parentId === category.id &&
          categories.some((grandchild) => grandchild.parentId === child.id),
      ),
    ),
  ).toBe(true);
});
