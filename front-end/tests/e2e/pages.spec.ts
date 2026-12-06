import { expect, test } from "@playwright/test";

import { pagePath, pages, site } from "@tests/e2e/content";

const locales = [
  { locale: "es", backToHome: "Volver al inicio", navHome: "Inicio" },
  { locale: "en", backToHome: "Back to home", navHome: "Home" },
] as const;

for (const { locale, backToHome, navHome } of locales) {
  test.describe(`content pages in ${locale}`, () => {
    test.skip(pages.length === 0, "The exported package has no content pages");

    for (const contentPage of pages) {
      test(`renders ${contentPage.id} from the exported document`, async ({
        page,
      }) => {
        const path = pagePath(contentPage, locale);
        await page.goto(path);

        await expect(page).toHaveTitle(`${contentPage.title} | ${site.name}`);
        await expect(
          page.getByRole("heading", { level: 1, name: contentPage.title }),
        ).toBeVisible();
        if (contentPage.summary) {
          await expect(
            page.getByRole("main").getByText(contentPage.summary),
          ).toBeVisible();
        }
        for (const paragraph of contentPage.body
          .split(/\n\s*\n/)
          .map((text) => text.trim())
          .filter(Boolean)) {
          await expect(page.getByText(paragraph)).toBeVisible();
        }
        await expect(page.locator('meta[name="description"]')).toHaveAttribute(
          "content",
          contentPage.summary ?? site.description,
        );
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          "href",
          new RegExp(`${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
        );
      });
    }

    test("links every content page from the header and marks the active one", async ({
      page,
    }) => {
      const first = pages[0];
      test.skip(!first, "The exported package has no content pages");
      if (!first) return;

      await page.goto(pagePath(first, locale));
      const navigation = page.getByRole("banner").getByRole("navigation");

      for (const contentPage of pages) {
        await expect(
          navigation.getByRole("link", {
            name: contentPage.title,
            exact: true,
          }),
        ).toHaveAttribute("href", pagePath(contentPage, locale));
      }
      await expect(
        navigation.getByRole("link", { name: first.title, exact: true }),
      ).toHaveAttribute("aria-current", "page");
    });

    test("shows a breadcrumb and a link back home", async ({ page }) => {
      const first = pages[0];
      test.skip(!first, "The exported package has no content pages");
      if (!first) return;

      await page.goto(pagePath(first, locale));

      const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
      await expect(
        breadcrumb.getByRole("link", { name: navHome }),
      ).toHaveAttribute("href", `/${locale}/`);
      await expect(breadcrumb.getByText(first.title)).toBeVisible();
      await expect(
        page.getByRole("link", { name: new RegExp(backToHome) }),
      ).toHaveAttribute("href", `/${locale}/`);
    });
  });
}
