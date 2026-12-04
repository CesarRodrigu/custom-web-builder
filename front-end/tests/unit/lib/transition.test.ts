import { transitionName } from "@/lib/transition";
import { describe, expect, it } from "vitest";

describe("transitionName", () => {
  it("keeps a slug untouched", () => {
    expect(transitionName("product-image", "crepe-de-frambuesa")).toBe(
      "product-image-crepe-de-frambuesa",
    );
  });

  it.each([
    { id: "panes/pan-de.masa", expected: "product-image-panes-pan-de-masa" },
    { id: "  tarta  de  queso  ", expected: "product-image-tarta-de-queso" },
    { id: "-borde-", expected: "product-image-borde" },
  ])("turns $id into a CSS custom identifier", ({ id, expected }) => {
    expect(transitionName("product-image", id)).toBe(expected);
  });
});
