import { describe, expect, it } from "vitest";

import {
  PageTextField,
  pageDraftSchema,
  pageSchema,
} from "@/catalog-schema/page";
import { ValidationCode } from "@/catalog-schema/validation";

const page = {
  id: "sobre-mi",
  title: "Sobre mí",
  summary: "Quiénes somos",
  body: "Somos una panadería familiar.",
};

const draft = {
  id: 1,
  title: "Sobre mí",
  slug: "sobre-mi",
  slugAuto: false,
  summary: "Quiénes somos",
  body: "Somos una panadería familiar.",
};

describe("pageSchema", () => {
  it("accepts an exported page document", () => {
    expect(pageSchema.safeParse(page).success).toBe(true);
  });

  it("accepts a page without a summary", () => {
    const withoutSummary = {
      id: page.id,
      title: page.title,
      body: page.body,
    };

    expect(pageSchema.safeParse(withoutSummary).success).toBe(true);
  });

  it.each(["Title", "Slug", "Summary", "Body"] as const)(
    "exposes the %s field to the editor",
    (field) => {
      expect(PageTextField[field]).toBe(
        field === "Title"
          ? "title"
          : field === "Slug"
            ? "slug"
            : field === "Summary"
              ? "summary"
              : "body",
      );
    },
  );

  it("reports a malformed document id", () => {
    const result = pageSchema.safeParse({ ...page, id: "Sobre Mi" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(ValidationCode.Slug);
    }
  });

  it("reports a blank body", () => {
    const result = pageSchema.safeParse({ ...page, body: "   " });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(ValidationCode.Required);
    }
  });
});

describe("pageDraftSchema", () => {
  it("accepts a page draft", () => {
    expect(pageDraftSchema.safeParse(draft).success).toBe(true);
  });

  it("reports a slug that is not a safe path segment", () => {
    const result = pageDraftSchema.safeParse({ ...draft, slug: "sobre/mi" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(ValidationCode.Slug);
    }
  });

  it("keeps the editor-only identity fields", () => {
    const result = pageDraftSchema.safeParse(draft);

    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toEqual(draft);
  });
});
