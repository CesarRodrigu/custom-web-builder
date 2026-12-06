/**
 * Selection rules of the single product image field.
 *
 * The draft keeps a gallery and one of its references as the main image.
 * Adding the first image selects it automatically; removing the main image
 * promotes the next one. All operations preserve the rule that a non blank
 * main image belongs to the gallery, which the shared product schema enforces.
 */

/** Gallery and main image held by one product. */
export interface ImageSelection {
  /** Reference marked as the main image. */
  mainImage: string;
  /** References of the gallery, in display order. */
  images: readonly string[];
}

/**
 * Appends references to a gallery, selecting the first one when no main image
 * was chosen yet. References already present are not repeated.
 * @param selection Current gallery and main image.
 * @param references References to append, in the order they were added.
 * @returns The updated gallery and main image.
 */
export function addImages(
  selection: ImageSelection,
  references: readonly string[],
): ImageSelection {
  const images = [...selection.images];
  const seen = new Set(images);
  for (const reference of references) {
    const value = reference.trim();
    if (value !== "" && !seen.has(value)) {
      seen.add(value);
      images.push(value);
    }
  }
  const mainImage =
    selection.mainImage.trim() === "" ? (images[0] ?? "") : selection.mainImage;
  return { mainImage, images };
}

/**
 * Removes one reference from a gallery, promoting the next image when the
 * removed one was the main image.
 * @param selection Current gallery and main image.
 * @param reference Reference being removed.
 * @returns The updated gallery and main image.
 */
export function removeImage(
  selection: ImageSelection,
  reference: string,
): ImageSelection {
  const images = selection.images.filter((image) => image !== reference);
  const mainImage =
    selection.mainImage === reference ? (images[0] ?? "") : selection.mainImage;
  return { mainImage, images };
}

/**
 * Marks one reference of the gallery as the main image.
 * @param selection Current gallery and main image.
 * @param reference Reference to mark; unknown references leave the selection unchanged.
 * @returns The updated gallery and main image.
 */
export function selectMainImage(
  selection: ImageSelection,
  reference: string,
): ImageSelection {
  if (!selection.images.includes(reference)) return selection;
  return { ...selection, mainImage: reference };
}
