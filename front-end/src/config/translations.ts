/**
 * Centralized translation text objects for front-end pages.
 *
 * Previously, identical strings were defined inline in every locale page
 * (e.g., `es/index.astro`, `en/index.astro`, …), causing duplication and making
 * maintenance error-prone. These files hold the complete mapping of text values
 * for each supported locale. Pages no longer repeat the same variable's
 * translation; they import the relevant portion from here, guaranteeing that the
 * same variable always resolves to the same localized value across all pages and
 * locales.
 */

/**
 * Site-wide navigation labels and footer elements, Spanish.
 * These values are shared by every Spanish page.
 */
export const siteLayoutTextsEs = {
  navHome: "Inicio",
  navProducts: "Productos",
  navCategories: "Categorías",
  navSubcategories: "Mostrar subcategorías",
  navMenu: "Menú",
  footerContact: "Contacto",
  footerRights: "Todos los derechos reservados.",
} as const;

/**
 * Site-wide navigation labels and footer elements, English.
 * These values are shared by every English page.
 */
export const siteLayoutTextsEn = {
  navHome: "Home",
  navProducts: "Products",
  navCategories: "Categories",
  navSubcategories: "Show subcategories",
  navMenu: "Menu",
  footerContact: "Contact",
  footerRights: "All rights reserved.",
} as const;

/**
 * Product status and stock labels, Spanish.
 * These values are shared by every Spanish page that renders product content.
 */
export const productTextsEs = {
  statusRecommended: "Recomendado",
  statusNotForSale: "No en venta",
  stockLabel: "Stock",
} as const;

/**
 * Product status and stock labels, English.
 * These values are shared by every English page that renders product content.
 */
export const productTextsEn = {
  statusRecommended: "Recommended",
  statusNotForSale: "Not for sale",
  stockLabel: "In stock",
} as const;
