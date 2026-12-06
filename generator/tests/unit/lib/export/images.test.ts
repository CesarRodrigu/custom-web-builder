import { describe, expect, it } from "vitest";

import {
  collectImageAssets,
  dataUrlMimeType,
  dataUrlToBase64,
  imageFileName,
  toPackageImageReference,
} from "@/lib/export/images";
import {
  normalizedProductWith,
  siteConfigWith,
} from "@tests/unit/helpers/fixtures";

/** Small PNG-like data URL used as fixture. */
const PNG = "data:image/png;base64,QUJD";

/** Small WebP-like data URL used as fixture. */
const WEBP = "data:image/webp;base64,REVGRw==";

describe("image assets", () => {
  it("reads the declared type and the base64 payload of a data URL", () => {
    expect(dataUrlMimeType(PNG)).toBe("image/png");
    expect(dataUrlToBase64(PNG)).toBe("QUJD");
  });

  it("slugs the product name into a safe file name", () => {
    expect(imageFileName("Tarta de manzana", 2, "webp")).toBe(
      "tarta-de-manzana-2.webp",
    );
  });

  it("writes one file per uploaded image and reuses a shared image", () => {
    const config = siteConfigWith({
      products: [
        normalizedProductWith({
          name: "Baguette",
          mainImage: PNG,
          images: [PNG, WEBP],
        }),
        normalizedProductWith({
          name: "Croissant",
          mainImage: WEBP,
          images: [WEBP],
        }),
      ],
    });

    const assets = collectImageAssets(config);

    expect(Object.keys(assets.files)).toEqual([
      "images/products/baguette-1.png",
      "images/products/baguette-3.webp",
    ]);
    expect(assets.files["images/products/baguette-1.png"]).toBe(PNG);
    expect(assets.references.get(PNG)).toBe("images/products/baguette-1.png");
    expect(assets.references.get(WEBP)).toBe("images/products/baguette-3.webp");
  });

  it("replaces only uploaded references", () => {
    const assets = collectImageAssets(
      siteConfigWith({
        products: [
          normalizedProductWith({
            name: "Baguette",
            mainImage: PNG,
            images: [PNG],
          }),
        ],
      }),
    );

    expect(toPackageImageReference(PNG, assets.references)).toBe(
      "images/products/baguette-1.png",
    );
    expect(
      toPackageImageReference("/images/other.svg", assets.references),
    ).toBe("/images/other.svg");
  });
});
