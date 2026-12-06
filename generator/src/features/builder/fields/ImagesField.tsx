/**
 * Single image field of the product editor.
 *
 * Uploaded files and pasted references live in one gallery. The first image
 * added becomes the main one automatically, and a radio on every thumbnail
 * lets the user choose another. Removing the main image promotes the next one.
 */
import { useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import type { BuilderTexts } from "@/features/builder/builder-texts";
import { productInputId } from "@/features/builder/editor-section";
import { IMAGE_MIME_TYPES, ProductEditorField } from "@/lib/catalog/schema";
import {
  addImages,
  removeImage,
  selectMainImage,
  type ImageSelection,
} from "@/lib/images/gallery";
import { fileToDataUrl } from "@/lib/images/upload";
import { cn } from "@/lib/utils";

/** Localized strings used by the image field. */
type ImageFieldTexts = Pick<
  BuilderTexts,
  | "productImagesLabel"
  | "productImagesHint"
  | "productImagesPlaceholder"
  | "productMainImageLabel"
  | "imageUploadLabel"
  | "imageReferenceLabel"
  | "imageAddLabel"
  | "imageSelectMainLabel"
  | "imageMainBadge"
  | "imageRemoveLabel"
  | "imageTypeError"
  | "imageSizeError"
>;

/** Accepted file types of the image picker. */
const ACCEPTED_IMAGE_TYPES = Object.values(IMAGE_MIME_TYPES).join(",");

/**
 * Turns picked files into data URLs, reporting rejected ones as toasts.
 * @param files Files selected in the image input.
 * @param texts Localized messages for the rejection toasts.
 * @returns The accepted data URLs, in selection order.
 */
async function toUploadedImages(
  files: readonly File[],
  texts: ImageFieldTexts,
): Promise<string[]> {
  const results = await Promise.all(files.map(fileToDataUrl));
  const images: string[] = [];
  for (const result of results) {
    if (result.dataUrl !== undefined) {
      images.push(result.dataUrl);
      continue;
    }
    toast.add({
      type: "error",
      title: texts.imageUploadLabel,
      description:
        result.error === "size" ? texts.imageSizeError : texts.imageTypeError,
    });
  }
  return images;
}

/** Props of the single product image field. */
export interface ImagesFieldProps {
  /** Catalog position of the product being edited. */
  index: number;
  /** Current gallery and main image of the product. */
  selection: ImageSelection;
  /** Localized strings and messages. */
  texts: ImageFieldTexts;
  /** Localized validation message of the field, when any. */
  errorText?: string;
  /** Called with the whole updated selection. */
  onChange: (selection: ImageSelection) => void;
}

/**
 * Renders one product image field: a gallery of thumbnails, a file picker that
 * appends images and a text input that adds a path or URL to the same gallery.
 * @param props Controlled selection, localized texts and change callback.
 * @returns The image field markup.
 */
export function ImagesField(props: Readonly<ImagesFieldProps>) {
  const { index, selection, texts, errorText, onChange } = props;
  const [reference, setReference] = useState("");
  const referenceId = productInputId(index, ProductEditorField.MainImage);

  /**
   * Adds the uploaded files to the gallery through the shared selection rules.
   * @param files Files picked by the user.
   */
  function upload(files: readonly File[]): void {
    void toUploadedImages(files, texts).then((added) => {
      if (added.length > 0) onChange(addImages(selection, added));
    });
  }

  /**
   * Adds one pasted reference to the same gallery as the uploaded files.
   */
  function addReference(): void {
    const value = reference.trim();
    if (value === "") return;
    onChange(addImages(selection, [value]));
    setReference("");
  }

  return (
    <Field data-invalid={errorText ? true : undefined}>
      <FieldLabel htmlFor={referenceId}>{texts.productImagesLabel}</FieldLabel>
      <FieldDescription>{texts.productImagesHint}</FieldDescription>
      {selection.images.length > 0 && (
        <div
          role="radiogroup"
          aria-label={texts.productMainImageLabel}
          className="flex flex-wrap gap-3"
        >
          {selection.images.map((image, position) => {
            const isMain = image === selection.mainImage;
            return (
              <div key={image} className="relative w-fit">
                <label
                  className={cn(
                    "relative block cursor-pointer rounded-md ring-1 ring-border",
                    isMain && "ring-2 ring-primary",
                  )}
                >
                  <input
                    type="radio"
                    name={`${referenceId}-main`}
                    value={image}
                    checked={isMain}
                    className="sr-only"
                    onChange={() => onChange(selectMainImage(selection, image))}
                  />
                  <img
                    src={image}
                    alt=""
                    className="size-20 rounded-md object-cover"
                  />
                  <span className="sr-only">
                    {texts.imageSelectMainLabel} {position + 1}
                  </span>
                  {isMain && (
                    <span className="absolute bottom-1 left-1 rounded bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">
                      {texts.imageMainBadge}
                    </span>
                  )}
                </label>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label={`${texts.imageRemoveLabel} ${position + 1}`}
                  className="absolute -top-2 -right-2 size-6 rounded-full"
                  onClick={() => onChange(removeImage(selection, image))}
                >
                  <X />
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${referenceId}-file`} className="text-sm font-medium">
          {texts.imageUploadLabel}
        </Label>
        <Input
          id={`${referenceId}-file`}
          type="file"
          multiple
          accept={ACCEPTED_IMAGE_TYPES}
          onChange={(event) => {
            upload(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={referenceId} className="text-sm font-medium">
          {texts.imageReferenceLabel}
        </Label>
        <div className="flex gap-2">
          <Input
            id={referenceId}
            value={reference}
            placeholder={texts.productImagesPlaceholder}
            aria-invalid={errorText ? true : undefined}
            onChange={(event) => setReference(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addReference();
              }
            }}
          />
          <Button type="button" onClick={addReference}>
            {texts.imageAddLabel}
          </Button>
        </div>
      </div>
      {errorText && <FieldError>{errorText}</FieldError>}
    </Field>
  );
}

export default ImagesField;
