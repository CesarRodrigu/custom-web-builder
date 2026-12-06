/**
 * Builds a view-transition name that is unique per entity and valid as a CSS
 * custom identifier.
 * @param kind Role of the element in the transition, such as `product-image`.
 * @param id Stable identifier of the entity the element represents.
 * @returns The sanitized transition name.
 */
export function transitionName(kind: string, id: string): string {
  const slug = id.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${kind}-${slug}`;
}
