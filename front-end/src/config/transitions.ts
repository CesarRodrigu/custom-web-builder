import type {
  TransitionAnimationPair,
  TransitionDirectionalAnimations,
} from "astro";

/** Duration of the outgoing page fade. */
const LEAVE_DURATION = "180ms";

/** Duration of the incoming page fade. Must match the leave so the crossfade keeps its brightness. */
const ENTER_DURATION = "180ms";

/** Delay that makes the page intro trail the title. */
const INTRO_DELAY = "60ms";

/** Easing shared by both sides of a crossfade; with different curves their opacities stop adding up to one and the page flashes. */
const CROSSFADE_EASING = "ease-in-out";

/** Transition name shared by the title of every page. */
export const PAGE_TITLE_TRANSITION = "page-title";

/** Transition name shared by the intro text of every page. */
export const PAGE_INTRO_TRANSITION = "page-intro";

/** Kind prefix of the name that links a product card to its detail image. */
export const PRODUCT_IMAGE_TRANSITION = "product-image";

/** Kind prefix of the name that links a product card title to the detail heading. */
export const PRODUCT_NAME_TRANSITION = "product-name";

/** Kind prefix of the name that links the card and detail descriptions. */
export const PRODUCT_DESCRIPTION_TRANSITION = "product-description";

/** Kind prefix of the name that links the card and detail prices. */
export const PRODUCT_PRICE_TRANSITION = "product-price";

/** Kind prefix of the name that links the card and detail stock lines. */
export const PRODUCT_STOCK_TRANSITION = "product-stock";

/** Kind prefix of the name that links the card and detail status badges. */
export const PRODUCT_STATUS_TRANSITION = "product-status";

/** Kind prefix of the name that links the category badges of a product. */
export const PRODUCT_CATEGORY_TRANSITION = "product-category";

/** Kind prefix of the name that links a category card to the page cover. */
export const CATEGORY_IMAGE_TRANSITION = "category-image";

/** Kind prefix of the name that links a category card title to the page heading. */
export const CATEGORY_NAME_TRANSITION = "category-name";

/** Kind prefix of the name that links the card and page category descriptions. */
export const CATEGORY_DESCRIPTION_TRANSITION = "category-description";

/** Kind prefix of the name that links the card and page product counts. */
export const CATEGORY_COUNT_TRANSITION = "category-count";

/** Fade and rise applied to the outgoing and incoming page content. */
const pagePair: TransitionAnimationPair = {
  old: {
    name: "page-leave",
    duration: LEAVE_DURATION,
    easing: CROSSFADE_EASING,
    fillMode: "both",
  },
  new: {
    name: "page-enter",
    duration: ENTER_DURATION,
    easing: CROSSFADE_EASING,
    fillMode: "both",
  },
};

/** Fade and rise applied to a block of text. */
const textPair: TransitionAnimationPair = {
  old: {
    name: "text-leave",
    duration: LEAVE_DURATION,
    easing: CROSSFADE_EASING,
    fillMode: "both",
  },
  new: {
    name: "text-enter",
    duration: ENTER_DURATION,
    easing: CROSSFADE_EASING,
    fillMode: "both",
  },
};

/** Same pair as the text, delayed so the intro enters after it. */
const introPair: TransitionAnimationPair = {
  old: textPair.old,
  new: { ...textPair.new, delay: INTRO_DELAY },
};

/**
 * Page transition applied to the root element: the outgoing page crossfades
 * with the incoming one over the same duration, so the swap keeps its
 * brightness and does not read as a reload. Elements with their own name
 * animate separately, and the keyframes live in `BaseLayout.astro`.
 */
export const pageTransition: TransitionDirectionalAnimations = {
  forwards: pagePair,
  backwards: pagePair,
};

/** Transition of a text block, shared by page headings and product fields. */
export const textTransition: TransitionDirectionalAnimations = {
  forwards: textPair,
  backwards: textPair,
};

/** Transition of the page intro, delayed to trail the heading. */
export const introTransition: TransitionDirectionalAnimations = {
  forwards: introPair,
  backwards: introPair,
};
