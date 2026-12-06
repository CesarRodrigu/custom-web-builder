import { describe, expect, it } from "vitest";

import { createIndexedDbDraftPersistence } from "@/lib/catalog/persistence/indexeddb";
import type { DraftStore } from "@/lib/catalog/persistence/indexeddb-store";
import { draftWith, pageWith, productWith } from "@tests/unit/helpers/fixtures";

/** In-memory store that also exposes what it holds, so tests can seed content. */
type FakeStore = DraftStore & {
  /** Document currently held by the fake. */
  current(): unknown;
};

/**
 * Builds an in-memory store, so the adapter runs without IndexedDB.
 * @param initial Document already stored; `undefined` when the store is empty.
 * @returns The store and the document it holds.
 */
function createFakeStore(initial?: unknown): FakeStore {
  let value = initial;
  return {
    read: () => Promise.resolve(value),
    write: (next) => {
      value = next;
      return Promise.resolve();
    },
    current: () => value,
  };
}

describe("createIndexedDbDraftPersistence", () => {
  it("saves and loads back the same draft", async () => {
    const draft = draftWith({
      products: [
        productWith({
          name: "Tarta de manzana",
          categories: ["Tartas"],
          price: 19.99,
        }),
      ],
    });
    const persistence = createIndexedDbDraftPersistence(createFakeStore());

    await expect(persistence.save(draft)).resolves.toBe(true);

    await expect(persistence.load()).resolves.toEqual(draft);
  });

  it("keeps the uploaded images inside the stored draft", async () => {
    const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg";
    const draft = draftWith({
      products: [productWith({ mainImage: image, images: [image] })],
    });
    const store = createFakeStore();
    const persistence = createIndexedDbDraftPersistence(store);

    await expect(persistence.save(draft)).resolves.toBe(true);

    expect(store.current()).toEqual(draft);
    await expect(persistence.load()).resolves.toEqual(draft);
  });

  it("keeps a SKU typed by the user across a reload", async () => {
    const draft = draftWith({
      products: [productWith({ name: "Tarta", sku: "MI-CODIGO-007" })],
    });
    const persistence = createIndexedDbDraftPersistence(createFakeStore());

    await persistence.save(draft);

    await expect(persistence.load()).resolves.toEqual(draft);
  });

  it("keeps an unfinished draft without applying the editing rules", async () => {
    const draft = draftWith({
      site: { name: "", contactEmail: "not-an-email" },
      products: [productWith({ name: "", price: -1 })],
    });
    const persistence = createIndexedDbDraftPersistence(createFakeStore());

    await persistence.save(draft);

    await expect(persistence.load()).resolves.toEqual(draft);
  });

  it("returns nothing and stores nothing when the store is unavailable", async () => {
    const persistence = createIndexedDbDraftPersistence(null);

    await expect(persistence.load()).resolves.toBeUndefined();
    await expect(persistence.save(draftWith())).resolves.toBe(false);
  });

  it("returns nothing when nothing was stored yet", async () => {
    const persistence = createIndexedDbDraftPersistence(createFakeStore());

    await expect(persistence.load()).resolves.toBeUndefined();
  });

  it.each([
    { name: "contents that are not a draft", stored: "{ not json" },
    {
      name: "contents that do not match the draft shape",
      stored: { site: { name: 7 }, products: [] },
    },
  ])("reports $name as an empty draft", async ({ stored }) => {
    const persistence = createIndexedDbDraftPersistence(
      createFakeStore(stored),
    );

    await expect(persistence.load()).resolves.toBeUndefined();
  });

  it("completes a stored product missing a current field", async () => {
    const stale = draftWith({
      products: [productWith({ mainImage: undefined })],
    });
    const persistence = createIndexedDbDraftPersistence(createFakeStore(stale));

    const loaded = await persistence.load();

    expect(loaded?.products[0]?.name).toBe(stale.products[0]?.name);
    expect(loaded?.products[0]?.mainImage).toBe("");
  });

  it("completes a stored content page missing a current field", async () => {
    const stalePage: Record<string, unknown> = { ...pageWith({ id: 3 }) };
    delete stalePage.body;
    const stale = { ...draftWith(), pages: [stalePage] };
    const persistence = createIndexedDbDraftPersistence(createFakeStore(stale));

    const loaded = await persistence.load();

    expect(loaded?.pages[0]?.body).toBe("");
    expect(loaded?.pages[0]?.title).toBe(pageWith({ id: 3 }).title);
  });

  it("drops stale keys of stored contents that otherwise fit the draft shape", async () => {
    const stale = { ...draftWith(), deprecatedField: "Legacy" };
    const persistence = createIndexedDbDraftPersistence(createFakeStore(stale));

    await expect(persistence.load()).resolves.toEqual(draftWith());
  });

  it("reports failing reads as an empty draft", async () => {
    const persistence = createIndexedDbDraftPersistence({
      read: () => Promise.reject(new Error("database unavailable")),
      write: () => Promise.resolve(),
    });

    await expect(persistence.load()).resolves.toBeUndefined();
  });

  it("reports a failing write without throwing", async () => {
    const persistence = createIndexedDbDraftPersistence({
      read: () => Promise.resolve(undefined),
      write: () => Promise.reject(new Error("quota exceeded")),
    });

    await expect(persistence.save(draftWith())).resolves.toBe(false);
  });
});
