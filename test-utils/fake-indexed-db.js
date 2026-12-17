/**
 * Creates a small in-memory IndexedDB test double.
 *
 * @returns {{open: (name: string, version?: number) => object}} An IndexedDB-compatible test double.
 */
export function createIndexedDBTestDouble() {
  const databases = new Map();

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
    open(name, requestedVersion = 1) {
      const request = {};

      queueMicrotask(() => {
        let state = databases.get(name);
        if (!state) {
          state = { version: 0, stores: new Map() };
          databases.set(name, state);
        }

        if (requestedVersion < state.version) {
          request.error = new Error("Requested database version is too low");
          request.onerror?.({ target: request });
          return;
        }

        request.result = {
          objectStoreNames: {
            contains: (storeName) => state.stores.has(storeName),
          },
          createObjectStore(storeName, options = {}) {
            state.stores.set(storeName, {
              records: new Map(),
              nextId: 1,
              keyPath: options.keyPath,
              autoIncrement: options.autoIncrement ?? false,
            });
          },
          transaction(storeName) {
            const transaction = {};
            const stateStore = state.stores.get(storeName);
            const store = {
              add(value) {
                return createRequest(() => {
                  const record = structuredClone(value);
                  let key = record[stateStore.keyPath];

                  if (key === undefined && stateStore.autoIncrement) {
                    key = stateStore.nextId++;
                    record[stateStore.keyPath] = key;
                  }
                  if (stateStore.records.has(key)) {
                    throw new Error("The record already exists");
                  }
                  stateStore.records.set(key, record);
                  return key;
                }, transaction);
              },
              put(value) {
                return createRequest(() => {
                  const record = structuredClone(value);
                  let key = record[stateStore.keyPath];

                  if (key === undefined && stateStore.autoIncrement) {
                    key = stateStore.nextId++;
                    record[stateStore.keyPath] = key;
                  }
                  stateStore.records.set(key, record);
                  return key;
                }, transaction);
              },
              delete(key) {
                return createRequest(() => {
                  stateStore.records.delete(key);
                }, transaction);
              },
              get(key) {
                return createRequest(
                  () => structuredClone(stateStore.records.get(key)),
                  transaction,
                );
              },
              getAll() {
                return createRequest(
                  () =>
                    [...stateStore.records.values()].map((record) =>
                      structuredClone(record),
                    ),
                  transaction,
                );
              },
            };

            transaction.objectStore = () => store;
            return transaction;
          },
          close() {},
        };

        if (requestedVersion > state.version) {
          request.onupgradeneeded?.({ target: request });
          state.version = requestedVersion;
        }
        request.onsuccess?.({ target: request });
      });

      return request;
    },
  };
}
