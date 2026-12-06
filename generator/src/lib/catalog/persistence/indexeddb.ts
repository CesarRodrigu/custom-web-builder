/**
 * IndexedDB implementation of the {@link DraftPersistence} port.
 *
 * The draft is one document of an object store, which leaves behind the few
 * megabytes of `localStorage`: uploaded images travel inside the draft and a
 * catalog with several of them does not fit there. The stored document is
 * untrusted data, so a corrupt or stale one degrades into a fresh session.
 *
 * The structural Zod schema is defined once in the shared catalog model. That
 * schema is the partial of the rule-free shapes, so any field may be absent;
 * the adapter completes the missing values before the draft reaches the editor.
 */
import type { SiteConfigDraft } from "@/lib/catalog/schema";
import { withCompleteDraft } from "@/lib/catalog/persistence/draft-completion";
import type { DraftPersistence } from "@/lib/catalog/persistence/types";
import {
  createIndexedDbDraftStore,
  type DraftStore,
} from "@/lib/catalog/persistence/indexeddb-store";
import { storedDraftSchema } from "@custom-web-builder/shared/catalog-schema";

/**
 * Builds the IndexedDB persistence: the adapter satisfies the whole port over
 * one store. The store defaults to the browser database, available only on the
 * client; passing one enables fakes in tests.
 * @param store Store the draft is read from and written to; it defaults to the
 * browser database, resolving to `null` on the server render.
 * @returns The persistence over the given store.
 */
export function createIndexedDbDraftPersistence(
  store: DraftStore | null = typeof indexedDB === "undefined"
    ? null
    : createIndexedDbDraftStore(indexedDB),
): DraftPersistence {
  const loadDraft = async (): Promise<SiteConfigDraft | undefined> => {
    if (store === null) return undefined;

    try {
      const stored = await store.read();
      if (stored === undefined) return undefined;

      const result = storedDraftSchema.safeParse(stored);
      return result.success ? withCompleteDraft(result.data) : undefined;
    } catch {
      return undefined;
    }
  };

  const saveDraft = async (draft: SiteConfigDraft): Promise<boolean> => {
    if (store === null) return false;

    try {
      await store.write(draft);
      return true;
    } catch {
      return false;
    }
  };

  return {
    load: loadDraft,
    save: saveDraft,
  };
}
