const DATABASE_VERSION = 2;
const COLLECTIONS_STORE = "collections";
const SETTINGS_STORE = "settings";
const DEFAULT_DATABASE_NAME = "point-plotter";

/**
 * Creates an IndexedDB-backed store for named point collections and app settings.
 *
 * @param {object} [options] - Storage configuration.
 * @param {IDBFactory} [options.indexedDB=globalThis.indexedDB] - IndexedDB implementation.
 * @param {string} [options.databaseName="point-plotter"] - Database name.
 */
export function createCollectionStorage({
  indexedDB = globalThis.indexedDB,
  databaseName = DEFAULT_DATABASE_NAME,
} = {}) {
  if (!indexedDB || typeof indexedDB.open !== "function") {
    throw new Error("IndexedDB is not available in this environment");
  }

  let databasePromise;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, DATABASE_VERSION);

        request.onupgradeneeded = () => {
          const database = request.result;

          if (!database.objectStoreNames.contains(COLLECTIONS_STORE)) {
            database.createObjectStore(COLLECTIONS_STORE, {
              keyPath: "id",
              autoIncrement: true,
            });
          }

          if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
            database.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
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
   * @param {string} storeName - Object store to access.
   * @param {"readonly" | "readwrite"} mode - Transaction access mode.
   * @param {(store: IDBObjectStore) => IDBRequest} createRequest - Creates the request.
   * @returns {Promise<unknown>} The request result after transaction completion.
   */
  async function runRequest(storeName, mode, createRequest) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      let result;
      let settled = false;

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
        const request = createRequest(transaction.objectStore(storeName));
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
      const method = storedCollection.id === undefined ? "add" : "put";

      return runRequest(COLLECTIONS_STORE, "readwrite", (store) =>
        store[method](storedCollection),
      );
    },

    getCollection(id) {
      return runRequest(COLLECTIONS_STORE, "readonly", (store) =>
        store.get(id),
      );
    },

    getCollections() {
      return runRequest(COLLECTIONS_STORE, "readonly", (store) =>
        store.getAll(),
      );
    },

    deleteCollection(id) {
      return runRequest(COLLECTIONS_STORE, "readwrite", (store) =>
        store.delete(id),
      );
    },

    getSetting(key) {
      return runRequest(SETTINGS_STORE, "readonly", (store) =>
        store.get(key),
      ).then((setting) => setting?.value);
    },

    saveSetting(key, value) {
      return runRequest(SETTINGS_STORE, "readwrite", (store) =>
        store.put({ key, value }),
      );
    },

    deleteSetting(key) {
      return runRequest(SETTINGS_STORE, "readwrite", (store) =>
        store.delete(key),
      );
    },

    async close() {
      if (!databasePromise) return;

      const database = await databasePromise;
      database.close();
      databasePromise = undefined;
    },
  };
}
