import { describe, expect, it } from "vitest";

import { resolveImageSrc } from "@/lib/images";

describe("resolveImageSrc", () => {
  it("resolves an image shipped in the package to a bundled URL", () => {
    const reference = "images/products/baguette-de-campo-1.svg";

    const src = resolveImageSrc(reference);

    expect(src).not.toBe(reference);
    expect(src).toMatch(/^(?:data:image\/|\/)/);
  });

  it("leaves public paths and external URLs unchanged", () => {
    expect(resolveImageSrc("/images/products/baguette.svg")).toBe(
      "/images/products/baguette.svg",
    );
    expect(resolveImageSrc("https://example.com/image.webp")).toBe(
      "https://example.com/image.webp",
    );
  });

  it("leaves a packaged path without a file unchanged", () => {
    const reference = "images/products/missing.svg";
    expect(resolveImageSrc(reference)).toBe(reference);
  });
});
