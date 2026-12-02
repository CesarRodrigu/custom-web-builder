/**
 * Site navigation built with the shadcn `NavigationMenu`.
 *
 * The categories entry opens a nested menu on hover while its trigger remains a
 * link to the categories index, so the same control both navigates and reveals
 * the hierarchy. Only entries with children show the chevron added by the
 * shadcn trigger; plain links stay plain.
 */
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** One category of the navigation tree, with its resolved URL. */
export interface NavCategory {
  /** Entry id of the category. */
  id: string;
  /** Display name of the category. */
  name: string;
  /** Localized URL of its detail page. */
  href: string;
  /** Direct children, in display order. */
  children: NavCategory[];
}

/** Props of the shared site navigation. */
interface SiteNavProps {
  /** Label of the home link. */
  homeLabel: string;
  /** Label of the products link. */
  productsLabel: string;
  /** Label of the categories link. */
  categoriesLabel: string;
  /** Accessible name of the nested category triggers. */
  subcategoriesLabel: string;
  /** Localized URL of the home page. */
  homeHref: string;
  /** Localized URL of the products grid. */
  productsHref: string;
  /** Localized URL of the categories index. */
  categoriesHref: string;
  /** Path of the current request, used to mark the active link. */
  pathname: string;
  /** Content pages linked from the header, with their localized URLs. */
  pageLinks: ReadonlyArray<{ id: string; title: string; href: string }>;
  /** Root categories and their descendants, with their localized URLs. */
  categoryTree: readonly NavCategory[];
}

/**
 * Reports whether a localized URL points at the current page or one of its
 * descendants.
 * @param href Localized URL to compare.
 * @param pathname Path of the current request without a trailing slash.
 * @returns True when the URL is active.
 */
function isActive(href: string, pathname: string): boolean {
  const normalized = href.replace(/\/+$/, "");
  return pathname === normalized || pathname.startsWith(`${normalized}/`);
}

/** Props of one recursive category node. */
interface CategoryNodeProps {
  /** Category to render, including its children and URLs. */
  category: NavCategory;
  /** Accessible name prefix of the nested triggers. */
  subcategoriesLabel: string;
  /** Path of the current request, used to mark the active link. */
  pathname: string;
}

/**
 * Renders one category of the nested navigation, recursing into its children.
 * @param props Category node and the labels shared by the whole menu.
 * @returns The category list item.
 */
function CategoryNode(props: Readonly<CategoryNodeProps>) {
  const { category, subcategoriesLabel, pathname } = props;
  const active = isActive(category.href, pathname);

  if (category.children.length === 0) {
    return (
      <li>
        <NavigationMenuLink
          href={category.href}
          aria-label={category.name}
          aria-current={active ? "page" : undefined}
          className="justify-start"
        >
          {category.name}
        </NavigationMenuLink>
      </li>
    );
  }

  return (
    <li>
      <NavigationMenu orientation="vertical" className="w-full">
        <NavigationMenuList className="flex-col items-stretch gap-0">
          <NavigationMenuItem>
            <NavigationMenuTrigger
              nativeButton={false}
              render={
                <a
                  href={category.href}
                  aria-label={`${subcategoriesLabel}: ${category.name}`}
                  aria-current={active ? "page" : undefined}
                >
                  <span>{category.name}</span>
                  <ChevronDownIcon
                    className="relative top-px ml-1 size-3 transition duration-300 group-data-popup-open/navigation-menu-trigger:rotate-180 group-data-open/navigation-menu-trigger:rotate-180"
                    aria-hidden="true"
                  />
                </a>
              }
              className={cn(
                "w-full justify-between",
                active && "bg-muted font-medium text-foreground",
              )}
            />
            <NavigationMenuContent>
              <ul className="flex w-max flex-col gap-1">
                {category.children.map((child) => (
                  <CategoryNode
                    key={child.id}
                    category={child}
                    subcategoriesLabel={subcategoriesLabel}
                    pathname={pathname}
                  />
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </li>
  );
}

/**
 * Renders the site header navigation as a shadcn navigation menu.
 * @param props Localized labels, URLs and the exported category hierarchy.
 * @returns The navigation menu.
 */
export default function SiteNav(props: Readonly<SiteNavProps>) {
  const {
    homeLabel,
    productsLabel,
    categoriesLabel,
    subcategoriesLabel,
    homeHref,
    productsHref,
    categoriesHref,
    pathname,
    pageLinks,
    categoryTree,
  } = props;

  return (
    <NavigationMenu>
      <NavigationMenuList className="flex-wrap">
        <NavigationMenuItem>
          <NavigationMenuLink
            href={homeHref}
            aria-current={isActive(homeHref, pathname) ? "page" : undefined}
            className={navigationMenuTriggerStyle()}
          >
            {homeLabel}
          </NavigationMenuLink>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuLink
            href={productsHref}
            aria-current={isActive(productsHref, pathname) ? "page" : undefined}
            className={navigationMenuTriggerStyle()}
          >
            {productsLabel}
          </NavigationMenuLink>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuTrigger
            nativeButton={false}
            render={
              <a
                href={categoriesHref}
                aria-current={
                  isActive(categoriesHref, pathname) ? "page" : undefined
                }
              >
                {categoriesLabel}
                <ChevronDownIcon
                  className="relative top-px ml-1 size-3 transition duration-300 group-data-popup-open/navigation-menu-trigger:rotate-180"
                  aria-hidden="true"
                />
              </a>
            }
            className={cn(
              navigationMenuTriggerStyle(),
              isActive(categoriesHref, pathname) &&
                "bg-muted font-medium text-foreground",
            )}
          />
          <NavigationMenuContent>
            <ul className="flex w-max flex-col gap-1">
              {categoryTree.map((category) => (
                <CategoryNode
                  key={category.id}
                  category={category}
                  subcategoriesLabel={subcategoriesLabel}
                  pathname={pathname}
                />
              ))}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
        {pageLinks.map((link) => (
          <NavigationMenuItem key={link.id}>
            <NavigationMenuLink
              href={link.href}
              aria-current={isActive(link.href, pathname) ? "page" : undefined}
              className={navigationMenuTriggerStyle()}
            >
              {link.title}
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
