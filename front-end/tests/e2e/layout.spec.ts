import { expect, test } from "@playwright/test";

import {
  categoryChildren,
  categoryPath,
  escapeRegExp,
  pagePath,
  pages as contentPages,
  rootCategories,
  site,
} from "@tests/e2e/content";

const pages = [
  {
    path: "/",
    lang: "es",
    title: `Página de inicio | ${site.name}`,
    description: site.description,
    canonical: "/es/",
    navHome: "Inicio",
    navProducts: "Productos",
    footerRights: "Todos los derechos reservados.",
  },
  {
    path: "/es/",
    lang: "es",
    title: `Página de inicio | ${site.name}`,
    description: site.description,
    canonical: "/es/",
    navHome: "Inicio",
    navProducts: "Productos",
    footerRights: "Todos los derechos reservados.",
  },
  {
    path: "/en/",
    lang: "en",
    title: `Home page | ${site.name}`,
    description: site.description,
    canonical: "/en/",
    navHome: "Home",
    navProducts: "Products",
    footerRights: "All rights reserved.",
  },
  {
    path: "/es/products/",
    lang: "es",
    title: `Productos | ${site.name}`,
    description: "Todos los productos disponibles, organizados por categoría.",
    canonical: "/es/products/page/1/",
    navHome: "Inicio",
    navProducts: "Productos",
    footerRights: "Todos los derechos reservados.",
  },
  {
    path: "/en/products/",
    lang: "en",
    title: `Products | ${site.name}`,
    description: "Every product in the catalog, organized by category.",
    canonical: "/en/products/page/1/",
    navHome: "Home",
    navProducts: "Products",
    footerRights: "All rights reserved.",
  },
  {
    path: "/es/products/page/1/",
    lang: "es",
    title: `Productos | ${site.name}`,
    description: "Todos los productos disponibles, organizados por categoría.",
    canonical: "/es/products/page/1/",
    navHome: "Inicio",
    navProducts: "Productos",
    footerRights: "Todos los derechos reservados.",
  },
  {
    path: "/en/products/page/1/",
    lang: "en",
    title: `Products | ${site.name}`,
    description: "Every product in the catalog, organized by category.",
    canonical: "/en/products/page/1/",
    navHome: "Home",
    navProducts: "Products",
    footerRights: "All rights reserved.",
  },
];

for (const {
  path,
  lang,
  title,
  description,
  canonical,
  navHome,
  navProducts,
  footerRights,
} of pages) {
  test.describe(`page at ${path}`, () => {
    test("renders the document through the shared layout", async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveTitle(title);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
    });

    test("renders the header and the footer from the shared layout", async ({
      page,
    }) => {
      await page.goto(path);

      const header = page.getByRole("banner");
      await expect(
        header.getByRole("link", { name: site.name, exact: true }),
      ).toBeVisible();

      const navigation = header.getByRole("navigation");
      await expect(
        navigation.getByRole("link", { name: navHome, exact: true }),
      ).toBeVisible();
      await expect(
        navigation.getByRole("link", { name: navProducts, exact: true }),
      ).toBeVisible();

      const footer = page.getByRole("contentinfo");
      await expect(footer).toContainText(footerRights);
      if (site.contactEmail) {
        await expect(
          footer.getByRole("link", {
            name: new RegExp(escapeRegExp(site.contactEmail)),
          }),
        ).toBeVisible();
      } else {
        await expect(footer.locator('a[href^="mailto:"]')).toHaveCount(0);
      }
    });

    test("includes the metadata of the shared head", async ({ page }) => {
      await page.goto(path);

      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        description,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${canonical}$`),
      );
    });
  });
}

test.describe("footer placement", () => {
  test("sits at the bottom when the content is shorter than the viewport", async ({
    page,
  }) => {
    const viewportHeight = 2000;
    await page.setViewportSize({ width: 1280, height: viewportHeight });
    await page.goto("/es/");

    const documentHeight = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    expect(documentHeight).toBeLessThanOrEqual(viewportHeight + 1);

    const footer = await page.getByRole("contentinfo").boundingBox();
    expect(footer).not.toBeNull();
    expect(footer!.y + footer!.height).toBeCloseTo(viewportHeight, 0);
  });
});

test.describe("navigation at a narrow viewport", () => {
  test.use({ viewport: { width: 320, height: 800 } });

  test("keeps the header on one line without horizontal scrolling", async ({
    page,
  }) => {
    await page.goto("/es/");

    const header = page.getByRole("banner");
    const box = await header.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeLessThanOrEqual(65);
    await expect(header.getByRole("button", { name: "Menú" })).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("opens the menu with the keyboard and closes it with Escape", async ({
    page,
  }) => {
    await page.goto("/es/");

    const header = page.getByRole("banner");
    const button = header.getByRole("button", { name: "Menú" });
    const panel = page.locator("#site-menu");

    await page.waitForFunction(() =>
      Boolean(
        document.querySelector(
          "astro-island[component-url*='SiteNav']:not([ssr])",
        ),
      ),
    );
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");

    const navigation = header.getByRole("navigation");
    const home = navigation.getByRole("link", {
      name: "Inicio",
      exact: true,
    });
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute("aria-current", "page");

    const firstPage = contentPages[0];
    if (firstPage) {
      await expect(
        navigation.getByRole("link", { name: firstPage.title, exact: true }),
      ).toHaveAttribute("href", pagePath(firstPage, "es"));
    }

    const parent = rootCategories().find(
      (category) => categoryChildren(category).length > 0,
    );
    const child = parent ? categoryChildren(parent)[0] : undefined;
    if (parent && child) {
      const toggle = navigation.getByRole("button", {
        name: new RegExp(escapeRegExp(parent.name)),
      });
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(
        navigation.getByRole("link", { name: child.name, exact: true }),
      ).toHaveAttribute("href", categoryPath(child, "es"));
    }

    const panelBox = await panel.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox!.x).toBeGreaterThanOrEqual(0);
    expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(320);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();
  });

  test("opens the panel on the inline-end side", async ({ page }) => {
    await page.goto("/es/");

    const header = page.getByRole("banner");
    const button = header.getByRole("button", { name: "Menú" });
    const panel = page.locator("#site-menu");

    await page.waitForFunction(() =>
      Boolean(
        document.querySelector(
          "astro-island[component-url*='SiteNav']:not([ssr])",
        ),
      ),
    );
    await button.click();
    await expect(panel).toBeVisible();

    const buttonBox = await button.boundingBox();
    const panelBox = await panel.boundingBox();
    expect(buttonBox).not.toBeNull();
    expect(panelBox).not.toBeNull();

    const viewport = page.viewportSize();
    const pagePadding = await page.evaluate(() =>
      Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
    );
    expect(viewport).not.toBeNull();
    expect(panelBox!.y).toBeGreaterThanOrEqual(
      buttonBox!.y + buttonBox!.height,
    );
    expect(panelBox!.x).toBeGreaterThan(0);
    expect(panelBox!.x + panelBox!.width).toBeCloseTo(
      viewport!.width - pagePadding,
      0,
    );
  });
});
