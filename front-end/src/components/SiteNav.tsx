/**
 * Site navigation: an inline menu that becomes a popover menu when the header
 * row cannot fit it.
 *
 * The categories entry opens a nested menu on hover while its trigger remains a
 * link to the categories index, so the same control both navigates and reveals
 * the hierarchy. Only entries with children show the chevron added by the
 * shadcn trigger; plain links stay plain.
 *
 * The collapsed menu is a native popover opened declaratively by its button, so
 * the keyboard, the light dismiss and the Escape key come from the platform.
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
import { cn } from "@/lib/utils";
import { ChevronDownIcon, MenuIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

/** Row of the site header that the navigation measures against. */
const HEADER_ROW_SELECTOR = "[data-site-header-row]";

/** Wrapper of the inline menu, hidden by the breakpoint on narrow viewports. */
const INLINE_MENU_SELECTOR = "[data-nav-inline]";

/** Id that joins the menu button with the popover it opens. */
const MENU_PANEL_ID = "site-menu";

/** Rows the inline menu may use before the popover menu takes over. */
const MAX_MENU_ROWS = 2;

/** `useLayoutEffect` in the browser, `useEffect` while rendering on the server. */
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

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
  /** Accessible name of the button that opens the collapsed menu. */
  menuLabel: string;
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

/**
 * Reports whether a localized URL is the current page, without matching its
 * descendants.
 * @param href Localized URL to compare.
 * @param pathname Path of the current request.
 * @returns True when the URL is the current page.
 */
function isCurrentPage(href: string, pathname: string): boolean {
  return href.replace(/\/+$/, "") === pathname.replace(/\/+$/, "");
}

/**
 * Returns the header row that contains the navigation.
 * @param navRef Ref of the navigation root.
 * @returns The measured row, or `undefined` while it is not mounted.
 */
function getHeaderRow(
  navRef: RefObject<HTMLElement | null>,
): HTMLElement | undefined {
  return navRef.current?.closest<HTMLElement>(HEADER_ROW_SELECTOR) ?? undefined;
}

/**
 * Reports whether the inline menu no longer fits the header row.
 *
 * The links wrap instead of shrinking, so the menu is measured by the rows it
 * takes and by any width the row cannot absorb.
 * @param row Header row the menu lives in.
 * @param inline Wrapper of the inline menu.
 * @returns True when the popover menu must replace the inline one.
 */
function overflows(row: HTMLElement, inline: HTMLElement): boolean {
  const item = inline.querySelector<HTMLElement>("li");
  const itemHeight = item?.offsetHeight ?? inline.offsetHeight;
  const tooManyRows = inline.offsetHeight > itemHeight * MAX_MENU_ROWS + 1;
  return tooManyRows || row.scrollWidth > row.clientWidth + 1;
}

/**
 * Forces the popover menu when the inline one does not fit, so a long label or
 * a zoomed page never wraps the links over the page content.
 * @returns Ref of the navigation root and whether the popover menu is forced.
 */
function useOverflowCollapse(): {
  navRef: RefObject<HTMLElement | null>;
  collapsed: boolean;
} {
  const navRef = useRef<HTMLElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const inlineMenu = (): HTMLElement | null | undefined =>
    navRef.current?.querySelector<HTMLElement>(INLINE_MENU_SELECTOR);

  useIsomorphicLayoutEffect(() => {
    if (collapsed) return;
    const row = getHeaderRow(navRef);
    const inline = inlineMenu();
    // A zero width means the breakpoint is already showing the popover menu.
    if (!row || !inline || inline.offsetWidth === 0) return;
    if (overflows(row, inline)) setCollapsed(true);
  }, [collapsed]);

  useEffect(() => {
    const row = getHeaderRow(navRef);
    const inline = inlineMenu();
    if (!row || !inline) return;
    let lastWidth = row.clientWidth;
    const observer = new ResizeObserver(() => {
      const width = row.clientWidth;
      const grew = width > lastWidth;
      lastWidth = width;
      if (collapsed) {
        // Measuring needs the inline menu laid out, so it is shown again before
        // the next paint and kept only if it now fits.
        if (grew) setCollapsed(false);
      } else if (inline.offsetWidth > 0 && overflows(row, inline)) {
        setCollapsed(true);
      }
    });
    observer.observe(row);
    observer.observe(inline);
    return () => observer.disconnect();
  }, [collapsed]);

  return { navRef, collapsed };
}

/**
 * Keeps the menu working without the Popover API: the panel is a plain list
 * toggled by its button, with Escape and outside clicks closing it.
 * @param navRef Ref of the navigation root.
 * @param onOpenChange Optional callback fired when the panel open state changes.
 */
function usePopoverFallback(
  navRef: RefObject<HTMLElement | null>,
  onOpenChange?: (open: boolean) => void,
): void {
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || Object.hasOwn(HTMLElement.prototype, "popover")) return;
    const panel = nav.querySelector<HTMLElement>(`#${MENU_PANEL_ID}`);
    const button = nav.querySelector<HTMLElement>(".site-menu-button");
    if (!panel || !button) return;

    const setOpen = (open: boolean): void => {
      panel.toggleAttribute("data-open", open);
      button.setAttribute("aria-expanded", String(open));
      onOpenChange?.(open);
    };
    const onClick = (): void => setOpen(!panel.hasAttribute("data-open"));
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !panel.hasAttribute("data-open")) return;
      setOpen(false);
      button.focus();
    };
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node | null;
      if (!panel.hasAttribute("data-open") || !target) return;
      if (!panel.contains(target) && !button.contains(target)) setOpen(false);
    };

    button.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      button.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [navRef, onOpenChange]);
}

/** Props of one recursive category node of the inline menu. */
interface CategoryNodeProps {
  /** Category to render, including its children and URLs. */
  category: NavCategory;
  /** Accessible name prefix of the nested triggers. */
  subcategoriesLabel: string;
  /** Path of the current request, used to mark the active link. */
  pathname: string;
}

/**
 * Renders one category of the inline navigation, recursing into its children.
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

/** Classes shared by every link of the popover menu. */
const panelLinkClass =
  "flex min-h-10 flex-1 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 aria-[current=page]:bg-muted aria-[current=page]:font-semibold";

/** Classes shared by every plain link of the inline menu. */
const inlineLinkClass = cn(
  navigationMenuTriggerStyle(),
  "aria-[current=page]:bg-muted aria-[current=page]:font-semibold",
);

/** Classes shared by the collapse buttons of the popover menu. */
const panelToggleClass =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1";

/**
 * Renders one category of the popover menu, revealing its children in place.
 * @param props Category node and the labels shared by the whole menu.
 * @returns The category list item, with a disclosure when it has children.
 */
function PanelCategory(props: Readonly<CategoryNodeProps>) {
  const { category, subcategoriesLabel, pathname } = props;
  const [open, setOpen] = useState(false);
  const listId = useId();
  const hasChildren = category.children.length > 0;

  return (
    <li>
      <div className="flex items-center gap-1">
        <a
          href={category.href}
          aria-current={isActive(category.href, pathname) ? "page" : undefined}
          className={panelLinkClass}
        >
          {category.name}
        </a>
        {hasChildren && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={`${subcategoriesLabel}: ${category.name}`}
            onClick={() => setOpen((value) => !value)}
            className={panelToggleClass}
          >
            <ChevronDownIcon
              className={cn(
                "size-4 transition-transform",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
      {hasChildren && open && (
        <ul
          id={listId}
          className="mt-1 ms-2 flex flex-col gap-0.5 border-s border-border ps-2"
        >
          {category.children.map((child) => (
            <PanelCategory
              key={child.id}
              category={child}
              subcategoriesLabel={subcategoriesLabel}
              pathname={pathname}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Renders the site header navigation: inline on wide viewports and behind a
 * popover button whenever the links do not fit.
 * @param props Localized labels, URLs and the exported category hierarchy.
 * @returns The navigation landmark.
 */
export default function SiteNav(props: Readonly<SiteNavProps>) {
  const {
    homeLabel,
    productsLabel,
    categoriesLabel,
    subcategoriesLabel,
    menuLabel,
    homeHref,
    productsHref,
    categoriesHref,
    pathname,
    pageLinks,
    categoryTree,
  } = props;
  const { navRef, collapsed } = useOverflowCollapse();
  const [panelOpen, setPanelOpen] = useState(false);
  usePopoverFallback(navRef, setPanelOpen);

  useEffect(() => {
    const panel = navRef.current?.querySelector<HTMLElement>(
      `#${MENU_PANEL_ID}`,
    );
    const button =
      navRef.current?.querySelector<HTMLElement>(".site-menu-button");
    if (!panel || !button) return;
    const syncExpanded = (event: Event) => {
      const { newState } = event as ToggleEvent;
      button.setAttribute("aria-expanded", String(newState === "open"));
      setPanelOpen(newState === "open");
    };
    panel.addEventListener("toggle", syncExpanded);
    return () => panel.removeEventListener("toggle", syncExpanded);
  }, [navRef]);

  return (
    <nav
      ref={navRef}
      data-nav-forced={collapsed ? "collapsed" : undefined}
      className="site-nav flex min-w-0 flex-1 items-center justify-end lg:justify-center"
    >
      <div
        data-nav-inline
        className={cn(
          "hidden min-w-0 flex-1 items-center justify-center",
          collapsed ? "hidden" : "lg:flex",
        )}
      >
        <NavigationMenu render={<div />}>
          <NavigationMenuList className="flex-wrap">
            <NavigationMenuItem>
              <NavigationMenuLink
                href={homeHref}
                aria-current={
                  isCurrentPage(homeHref, pathname) ? "page" : undefined
                }
                className={inlineLinkClass}
              >
                {homeLabel}
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                href={productsHref}
                aria-current={
                  isActive(productsHref, pathname) ? "page" : undefined
                }
                className={inlineLinkClass}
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
                className={inlineLinkClass}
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
                  aria-current={
                    isActive(link.href, pathname) ? "page" : undefined
                  }
                  className={inlineLinkClass}
                >
                  {link.title}
                </NavigationMenuLink>
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>
      </div>
      <div
        data-nav-collapsed
        className={cn("flex items-center", collapsed ? "lg:flex" : "lg:hidden")}
      >
        <button
          type="button"
          popoverTarget={MENU_PANEL_ID}
          popoverTargetAction="toggle"
          aria-controls={MENU_PANEL_ID}
          style={{ anchorName: "--site-menu-button" }}
          className="site-menu-button inline-flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1"
        >
          <MenuIcon className="size-5" aria-hidden="true" />
          <span className="sr-only">{menuLabel}</span>
        </button>
        <ul
          id={MENU_PANEL_ID}
          popover="auto"
          className={cn(
            "fixed inset-x-0 top-[4.5rem] right-[max(1rem,env(safe-area-inset-right))] w-[min(20rem,calc(100dvw-2rem))] h-[calc(100dvh-7rem)] m-0 mt-[0.5rem] p-[0.375rem] overflow-auto overscroll-contain border border-[var(--border)] rounded-[var(--radius-lg)] bg-[var(--popover)] text-[var(--popover-foreground)] shadow-[0_18px_40px_-24px_oclch(0_0_0_45%)] flex-col",
            panelOpen ? "flex" : "hidden",
          )}
        >
          <li>
            <a
              href={homeHref}
              aria-current={
                isCurrentPage(homeHref, pathname) ? "page" : undefined
              }
              className={panelLinkClass}
            >
              {homeLabel}
            </a>
          </li>
          <li>
            <a
              href={productsHref}
              aria-current={
                isActive(productsHref, pathname) ? "page" : undefined
              }
              className={panelLinkClass}
            >
              {productsLabel}
            </a>
          </li>
          <li>
            <a
              href={categoriesHref}
              aria-current={
                isActive(categoriesHref, pathname) ? "page" : undefined
              }
              className={panelLinkClass}
            >
              {categoriesLabel}
            </a>
          </li>
          {categoryTree.map((category) => (
            <PanelCategory
              key={category.id}
              category={category}
              subcategoriesLabel={subcategoriesLabel}
              pathname={pathname}
            />
          ))}
          {pageLinks.map((link) => (
            <li key={link.id}>
              <a
                href={link.href}
                aria-current={
                  isActive(link.href, pathname) ? "page" : undefined
                }
                className={panelLinkClass}
              >
                {link.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
