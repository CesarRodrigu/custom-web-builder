import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CONTENT_DIR,
  contentModulePath,
  contentPath,
  contentRelativePath,
  contentRootUrl,
} from "@/config/content";
import { DOCUMENT_EXTENSIONS } from "@custom-web-builder/shared/document-format";
import { describe, expect, it } from "vitest";

describe("content paths", () => {
  it("builds every path form from the declared content folder", () => {
    expect(contentPath("products")).toBe(`./${CONTENT_DIR}/products`);
    expect(contentRelativePath("site.json")).toBe(`${CONTENT_DIR}/site.json`);
    expect(contentModulePath("site.json")).toBe(`/${CONTENT_DIR}/site.json`);
  });

  it("resolves the root to the folder holding the exported site", () => {
    const root = fileURLToPath(contentRootUrl);

    expect(root.replace(/\\/g, "/")).toContain(CONTENT_DIR);
    expect(
      readdirSync(root).some((name) =>
        DOCUMENT_EXTENSIONS.some((extension) => name.endsWith(`.${extension}`)),
      ),
    ).toBe(true);
  });
});
