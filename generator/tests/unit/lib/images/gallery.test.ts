import { describe, expect, it } from "vitest";

import { addImages, removeImage, selectMainImage } from "@/lib/images/gallery";

describe("product image selection", () => {
  it("selects the first added image as the main one", () => {
    expect(
      addImages({ mainImage: "", images: [] }, ["/one.jpg", "/two.jpg"]),
    ).toEqual({
      mainImage: "/one.jpg",
      images: ["/one.jpg", "/two.jpg"],
    });
  });

  it("keeps the chosen main image when more images are added", () => {
    expect(
      addImages({ mainImage: "/one.jpg", images: ["/one.jpg"] }, ["/two.jpg"]),
    ).toEqual({ mainImage: "/one.jpg", images: ["/one.jpg", "/two.jpg"] });
  });

  it("does not repeat references already in the gallery", () => {
    expect(
      addImages({ mainImage: "/one.jpg", images: ["/one.jpg"] }, ["/one.jpg"]),
    ).toEqual({ mainImage: "/one.jpg", images: ["/one.jpg"] });
  });

  it("promotes the next image when the main one is removed", () => {
    expect(
      removeImage(
        { mainImage: "/one.jpg", images: ["/one.jpg", "/two.jpg"] },
        "/one.jpg",
      ),
    ).toEqual({ mainImage: "/two.jpg", images: ["/two.jpg"] });
  });

  it("leaves an empty main image when the last image is removed", () => {
    expect(
      removeImage({ mainImage: "/one.jpg", images: ["/one.jpg"] }, "/one.jpg"),
    ).toEqual({ mainImage: "", images: [] });
  });

  it("changes the main image to one of the gallery references", () => {
    expect(
      selectMainImage(
        { mainImage: "/one.jpg", images: ["/one.jpg", "/two.jpg"] },
        "/two.jpg",
      ),
    ).toEqual({ mainImage: "/two.jpg", images: ["/one.jpg", "/two.jpg"] });
  });

  it("ignores a main image that is not in the gallery", () => {
    const selection = { mainImage: "/one.jpg", images: ["/one.jpg"] };
    expect(selectMainImage(selection, "/missing.jpg")).toBe(selection);
  });
});
