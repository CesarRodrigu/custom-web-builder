/**
 * IndexedDB transport of the draft adapter.
 *
 * The draft is one structured-cloned document, so uploaded images travel
 * inside it and the size limit is the browser quota instead of the few
 * megabytes of `localStorage`. The database is opened once and reused; any
 * failure rejects and leaves the adapter to degrade into in memory editing.
 */
import {
  DRAFT_DATABASE_NAME,
  DRAFT_STORAGE_KEY,
  DRAFT_STORE_NAME,
} from "@custom-web-builder/shared/catalog-schema";

/**
 * Box the draft adapter reads and writes through.
 *
 * It is the seam that keeps the adapter testable without a browser: unit tests
 * replace it with an in-memory fake.
 */
export interface DraftStore {
  /**
   * Reads the stored draft document.
   * @returns A promise of the stored value; `undefined` when the store is empty.
   */
  read(): Promise<unknown>;

  /**
   * Replaces the stored draft document.
   * @param value Document to store; it must be structured-cloneable.
   * @returns A promise resolving once the write is committed and rejecting when
   * the browser refuses it.
   */
  write(value: unknown): Promise<void>;
}

/**
 * Opens the draft database, creating its object store the first time.
 * @param factory IndexedDB implementation of the page.
 * @returns A promise of the open connection.
 */
function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DRAFT_DATABASE_NAME, 1);

    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore(DRAFT_STORE_NAME);
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () =>
      reject(
        request.error ?? new Error("The draft database could not be opened"),
      ),
    );
    request.addEventListener("blocked", () =>
      reject(new Error("Another tab is holding an older draft database")),
    );
  });
}

/**
 * Follows one IndexedDB request.
 * @param request Request to wait for.
 * @returns A promise of the request result.
 */
function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () =>
      reject(request.error ?? new Error("The draft request failed")),
    );
  });
}

/**
 * Follows one IndexedDB transaction until it commits.
 * @param transaction Transaction to wait for.
 * @returns A promise resolving on commit and rejecting on abort.
 */
function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve());
    transaction.addEventListener("abort", () =>
      reject(
        transaction.error ?? new Error("The draft transaction was aborted"),
      ),
    );
    transaction.addEventListener("error", () =>
      reject(transaction.error ?? new Error("The draft transaction failed")),
    );
  });
}

/**
 * Builds the store backed by the draft database.
 * @param factory IndexedDB implementation to open the database with.
 * @returns The store over the draft database.
 */
export function createIndexedDbDraftStore(factory: IDBFactory): DraftStore {
  let connection: Promise<IDBDatabase> | null = null;

  const database = (): Promise<IDBDatabase> => {
    connection ??= openDatabase(factory).catch((error: unknown) => {
      connection = null;
      throw error;
    });
    return connection;
  };

  const read = async (): Promise<unknown> => {
    const db = await database();
    const transaction = db.transaction(DRAFT_STORE_NAME, "readonly");
    const request = transaction
      .objectStore(DRAFT_STORE_NAME)
      .get(DRAFT_STORAGE_KEY);
    return requestResult(request);
  };

  const write = async (value: unknown): Promise<void> => {
    const db = await database();
    const transaction = db.transaction(DRAFT_STORE_NAME, "readwrite");
    transaction.objectStore(DRAFT_STORE_NAME).put(value, DRAFT_STORAGE_KEY);
    await transactionDone(transaction);
  };

  return { read, write };
}
