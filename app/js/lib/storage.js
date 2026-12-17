const DATABASE_VERSION = 1;
const STORE_NAME = "collections";
const DEFAULT_DATABASE_NAME = "point-plotter";

/**
 * Creates an IndexedDB-backed store for named point collections.
 *
 * @param {object} [options] - Storage configuration.
 * @param {IDBFactory} [options.indexedDB=globalThis.indexedDB] - IndexedDB implementation.
 * @param {string} [options.databaseName="point-plotter"] - Database name.
 * @returns {{
 *   saveCollection: (collection: object) => Promise<number>,
 *   getCollection: (id: number) => Promise<object | undefined>,
 *   getCollections: () => Promise<object[]>,
 *   deleteCollection: (id: number) => Promise<void>,
 *   close: () => Promise<void>
 * }} Collection storage operations.
 */
export function createCollectionStorage({
  indexedDB = globalThis.indexedDB,
  databaseName = DEFAULT_DATABASE_NAME,
} = {}) {
  if (!indexedDB || typeof indexedDB.open !== "function") {
    throw new Error("IndexedDB is not available in this environment");
  }

  let databasePromise;

  /**
   * Opens the database, creating the collections object store on first use.
   * Reuses the pending or resolved connection promise for subsequent requests.
   *
   * @returns {Promise<IDBDatabase>} The opened database connection.
   */
  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, DATABASE_VERSION);

        request.onupgradeneeded = () => {
          const database = request.result;

          if (!database.objectStoreNames.contains(STORE_NAME)) {
            database.createObjectStore(STORE_NAME, {
              keyPath: "id",
              autoIncrement: true,
            });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
          reject(
            request.error ??
              new Error("Could not open the collection database"),
          );
        };
      }).catch((error) => {
        databasePromise = undefined;
        throw error;
      });
    }

    return databasePromise;
  }

  /**
   * Runs an object-store request and settles when its transaction completes.
   *
   * @param {"readonly" | "readwrite"} mode - Transaction access mode.
   * @param {(store: IDBObjectStore) => IDBRequest} createRequest - Creates the request.
   * @returns {Promise<unknown>} The request result after transaction completion.
   */
  async function runRequest(mode, createRequest) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      let result;
      let settled = false;

      /**
       * Rejects the transaction promise once, using the supplied error.
       *
       * @param {DOMException | Error | null} error - The transaction or request error.
       */
      const fail = (error) => {
        if (settled) return;
        settled = true;
        reject(error ?? new Error("The collection transaction failed"));
      };

      transaction.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      transaction.onerror = () => fail(transaction.error);
      transaction.onabort = () => fail(transaction.error);

      try {
        const request = createRequest(transaction.objectStore(STORE_NAME));
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => fail(request.error);
      } catch (error) {
        fail(error);
      }
    });
  }

  return {
    /**
     * Adds a new collection or updates an existing one.
     *
     * @param {object} collection - Collection containing a name and points array.
     * @returns {Promise<number>} The collection's IndexedDB key.
     * @throws {TypeError} If the collection does not have a string name and points array.
     */
    async saveCollection(collection) {
      if (
        !collection ||
        typeof collection.name !== "string" ||
        !Array.isArray(collection.points)
      ) {
        throw new TypeError(
          "A collection with a name and points array is required",
        );
      }

      const storedCollection = { ...collection };
      // IndexedDB generates the id when a new record is added. Without an id,
      // this collection has not been saved yet, so use add; otherwise use put to update it.
      const method = storedCollection.id === undefined ? "add" : "put";

      return runRequest("readwrite", (store) =>
        store[method](storedCollection),
      );
    },

    /**
     * Retrieves one collection by its IndexedDB-generated id.
     *
     * @param {number} id - Collection key.
     * @returns {Promise<object | undefined>} The collection, or undefined if not found.
     */
    getCollection(id) {
      return runRequest("readonly", (store) => store.get(id));
    },

    /**
     * Retrieves every saved collection.
     *
     * @returns {Promise<object[]>} All collections in the object store.
     */
    getCollections() {
      return runRequest("readonly", (store) => store.getAll());
    },

    /**
     * Deletes a saved collection by its IndexedDB-generated id.
     *
     * @param {number} id - Collection key.
     * @returns {Promise<void>} Resolves when the collection has been deleted.
     */
    deleteCollection(id) {
      return runRequest("readwrite", (store) => store.delete(id));
    },

    /**
     * Closes the database connection and clears the cached connection promise.
     *
     * @returns {Promise<void>} Resolves when the connection has been closed.
     */
    async close() {
      if (!databasePromise) return;

      const database = await databasePromise;
      database.close();
      databasePromise = undefined;
    },
  };
}
