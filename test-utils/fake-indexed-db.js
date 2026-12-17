/**
 * Creates a small in-memory IndexedDB test double.
 *
 * It implements only the IndexedDB operations used by the collection storage
 * module and retains database state between connections created by the double.
 *
 * @returns {{open: (name: string) => object}} An IndexedDB-compatible test double.
 */
export function createIndexedDBTestDouble() {
  const databases = new Map();

  /**
   * Creates an asynchronous request that runs an operation and notifies its
   * request and transaction handlers.
   *
   * @param {() => unknown} operation - Operation whose result becomes request.result.
   * @param {object} [transaction] - Transaction to notify when the request completes.
   * @returns {object} A request-like object with success and error handlers.
   */
  function createRequest(operation, transaction) {
    const request = {};

    queueMicrotask(() => {
      try {
        request.result = operation();
        request.onsuccess?.({ target: request });
        transaction?.oncomplete?.({ target: transaction });
      } catch (error) {
        request.error = error;
        request.onerror?.({ target: request });
        transaction?.onerror?.({ target: transaction });
      }
    });

    return request;
  }

  return {
    /**
     * Opens a named in-memory database, creating its state on first access.
     *
     * @param {string} name - Database name.
     * @returns {object} An asynchronous database-open request.
     */
    open(name) {
      const request = {};

      queueMicrotask(() => {
        let state = databases.get(name);
        const needsUpgrade = !state;

        if (!state) {
          state = { stores: new Map() };
          databases.set(name, state);
        }

        request.result = {
          objectStoreNames: {
            contains: (storeName) => state.stores.has(storeName),
          },
          createObjectStore(storeName) {
            state.stores.set(storeName, {
              records: new Map(),
              nextId: 1,
            });
          },
          transaction(storeName) {
            const transaction = {};
            const stateStore = state.stores.get(storeName);
            const store = {
              add(value) {
                return createRequest(() => {
                  const record = structuredClone(value);
                  record.id ??= stateStore.nextId++;

                  if (stateStore.records.has(record.id)) {
                    throw new Error("The collection already exists");
                  }

                  stateStore.records.set(record.id, record);
                  return record.id;
                }, transaction);
              },
              delete(id) {
                return createRequest(() => {
                  stateStore.records.delete(id);
                }, transaction);
              },
              put(value) {
                return createRequest(() => {
                  const record = structuredClone(value);
                  record.id ??= stateStore.nextId++;
                  stateStore.records.set(record.id, record);
                  return record.id;
                }, transaction);
              },
              get(id) {
                return createRequest(
                  () => structuredClone(stateStore.records.get(id)),
                  transaction,
                );
              },
              getAll() {
                return createRequest(
                  () => [...stateStore.records.values()].map((record) => structuredClone(record)),
                  transaction,
                );
              },
            };

            transaction.objectStore = () => store;
            return transaction;
          },
          close() {},
        };

        if (needsUpgrade) request.onupgradeneeded?.({ target: request });
        request.onsuccess?.({ target: request });
      });

      return request;
    },
  };
}
