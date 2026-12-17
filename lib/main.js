import { createCollection } from "./collection.js";
import { getCurrentPosition as requestCurrentPosition } from "./location.js";
import { renamePoint as rename } from "./naming.js";
import { addPoint as appendPoint, deletePoint as removePoint } from "./points.js";
import { exportCsv } from "./export/csv.js";
import { exportJson } from "./export/json.js";
import { exportSvg } from "./export/svg.js";
import { createCollectionStorage } from "./storage.js";

/**
 * Creates the application workflow controller.
 *
 * Location is requested only by addPoint(), in response to an explicit action.
 *
 * @param {object} [options] - Application dependencies.
 * @param {object} [options.storage] - Collection storage implementation.
 * @param {Function} [options.getCurrentPosition] - One-time GPS position function.
 * @param {Geolocation} [options.geolocation] - Optional geolocation provider.
 * @returns {object} Application workflow operations and state access.
 */
export function createApplication({
  storage = createCollectionStorage(),
  getCurrentPosition,
  geolocation,
} = {}) {
  getCurrentPosition ??= geolocation
    ? () => requestCurrentPosition({ geolocation })
    : requestCurrentPosition;
  let collections = [];
  let currentCollection = null;
  const listeners = new Set();

  function notify() {
    const state = getState();
    listeners.forEach((listener) => listener(state));
  }

  function getState() {
    return {
      collections: structuredClone(collections),
      currentCollection: currentCollection ? structuredClone(currentCollection) : null,
    };
  }

  async function persistCurrentCollection() {
    const id = await storage.saveCollection(currentCollection);
    currentCollection = { ...currentCollection, id };
    collections = collections.map((collection) =>
      collection.id === id ? structuredClone(currentCollection) : collection,
    );
    if (!collections.some((collection) => collection.id === id)) {
      collections = [...collections, structuredClone(currentCollection)];
    }
    notify();
    return structuredClone(currentCollection);
  }

  async function initialize() {
    collections = await storage.getCollections();
    notify();
    return getState();
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  async function createAndSaveCollection(name) {
    if (typeof name !== "string") {
      throw new TypeError("Collection name must be a string");
    }
    currentCollection = createCollection(name);
    return persistCurrentCollection();
  }

  async function openCollection(id) {
    const collection = await storage.getCollection(id);
    if (!collection) throw new Error("Collection not found");
    currentCollection = collection;
    notify();
    return structuredClone(currentCollection);
  }

  async function addPoint() {
    if (!currentCollection) throw new Error("Open a collection before adding points");
    const coordinates = await getCurrentPosition();
    currentCollection = {
      ...currentCollection,
      points: appendPoint(currentCollection.points, coordinates),
    };
    return persistCurrentCollection();
  }

  async function renamePoint(index, name) {
    if (!currentCollection) throw new Error("No collection is open");
    currentCollection = {
      ...currentCollection,
      points: rename(currentCollection.points, index, name),
    };
    return persistCurrentCollection();
  }

  async function deletePoint(index) {
    if (!currentCollection) throw new Error("No collection is open");
    currentCollection = {
      ...currentCollection,
      points: removePoint(currentCollection.points, index),
    };
    return persistCurrentCollection();
  }

  function exportCollection(format) {
    if (!currentCollection) throw new Error("No collection is open");
    const exporters = { csv: exportCsv, json: exportJson, svg: exportSvg };
    const exporter = exporters[format];
    if (!exporter) throw new TypeError("Export format must be csv, json, or svg");
    return exporter(currentCollection);
  }

  function close() {
    return storage.close?.();
  }

  return {
    initialize,
    getState,
    subscribe,
    createCollection: createAndSaveCollection,
    openCollection,
    addPoint,
    renamePoint,
    deletePoint,
    exportCollection,
    close,
  };
}
