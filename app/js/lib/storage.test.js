import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { deletePoint } from "./points.js";
import { renamePoint } from "./naming.js";
import { createCollectionStorage } from "./storage.js";
import { createIndexedDBTestDouble } from "../../../test-utils/fake-indexed-db.js";

describe("local collection storage", () => {
  let indexedDB;
  let databaseName;
  let storages;

  function createStorage(name = databaseName) {
    const storage = createCollectionStorage({ indexedDB, databaseName: name });
    storages.push(storage);
    return storage;
  }

  beforeEach(() => {
    indexedDB = createIndexedDBTestDouble();
    databaseName = "point-plotter-test-" + crypto.randomUUID();
    storages = [];
  });

  afterEach(async () => {
    await Promise.all(storages.map((storage) => storage.close()));
  });

  it("persists a named collection and its points in IndexedDB", async () => {
    const storage = createStorage();
    const collection = {
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 23.8, longitude: 90.4 }],
    };

    const id = await storage.saveCollection(collection);

    expect(await storage.getCollection(id)).toEqual({ id, ...collection });
  });

  it("persists multiple named collections independently", async () => {
    const storage = createStorage();
    const first = {
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 23, longitude: 90 }],
    };
    const second = {
      name: "PiyalBithi Plantation",
      points: [{ name: "P1", latitude: 24, longitude: 91 }],
    };

    const firstId = await storage.saveCollection(first);
    const secondId = await storage.saveCollection(second);

    expect(await storage.getCollections()).toEqual([
      { id: firstId, ...first },
      { id: secondId, ...second },
    ]);
  });

  it("restores saved collections and their points when the app is reopened", async () => {
    const storage = createStorage();
    const collection = {
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 23.8, longitude: 90.4 }],
    };

    await storage.saveCollection(collection);
    await storage.close();

    const reopenedStorage = createStorage();

    expect(await reopenedStorage.getCollections()).toEqual([
      { id: 1, ...collection },
    ]);
  });

  it("persists and restores app settings independently of collections", async () => {
    const storage = createStorage();
    await storage.saveSetting("selectedCollectionId", 2);
    await storage.close();

    const reopenedStorage = createStorage();

    expect(await reopenedStorage.getSetting("selectedCollectionId")).toBe(2);
  });

  it("updates and deletes app settings", async () => {
    const storage = createStorage();
    await storage.saveSetting("selectedCollectionId", 1);
    await storage.saveSetting("selectedCollectionId", 2);
    expect(await storage.getSetting("selectedCollectionId")).toBe(2);

    await storage.deleteSetting("selectedCollectionId");
    expect(await storage.getSetting("selectedCollectionId")).toBeUndefined();
  });

  it("persists a point rename", async () => {
    const storage = createStorage();
    const id = await storage.saveCollection({
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 23, longitude: 90 }],
    });
    const collection = await storage.getCollection(id);

    collection.points = renamePoint(collection.points, 0, "North Gate");
    await storage.saveCollection(collection);

    expect((await storage.getCollection(id)).points[0].name).toBe("North Gate");
  });

  it("persists a point deletion", async () => {
    const storage = createStorage();
    const id = await storage.saveCollection({
      name: "Dokhin Hawa Plantation",
      points: [
        { name: "P1", latitude: 23, longitude: 90 },
        { name: "P2", latitude: 24, longitude: 91 },
      ],
    });
    const collection = await storage.getCollection(id);

    collection.points = deletePoint(collection.points, 0);
    await storage.saveCollection(collection);

    expect((await storage.getCollection(id)).points).toEqual([
      { name: "P2", latitude: 24, longitude: 91 },
    ]);
  });

  it("deletes a saved collection by id", async () => {
    const storage = createStorage();
    const firstId = await storage.saveCollection({
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 23, longitude: 90 }],
    });
    await storage.saveCollection({
      name: "PiyalBithi Plantation",
      points: [],
    });

    await storage.deleteCollection(firstId);

    expect(await storage.getCollection(firstId)).toBeUndefined();
    expect((await storage.getCollections()).map(({ name }) => name)).toEqual([
      "PiyalBithi Plantation",
    ]);
  });

  it("preserves point names, coordinates, and recorded dates when restoring a collection", async () => {
    const storage = createStorage();
    const collection = {
      name: "Dokhin Hawa Plantation",
      points: [
        {
          name: "R2-C1",
          latitude: 23.8103,
          longitude: 90.4125,
          recordedAt: "2026-12-17T10:30:00.000Z",
        },
      ],
    };

    const id = await storage.saveCollection(collection);

    expect(await storage.getCollection(id)).toEqual({ id, ...collection });
  });

  it("keeps collections with the same name independent", async () => {
    const storage = createStorage();
    const firstId = await storage.saveCollection({
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 23, longitude: 90 }],
    });
    const secondId = await storage.saveCollection({
      name: "Dokhin Hawa Plantation",
      points: [{ name: "P1", latitude: 24, longitude: 91 }],
    });

    expect(firstId).not.toBe(secondId);
    expect((await storage.getCollection(firstId)).points[0].latitude).toBe(23);
    expect((await storage.getCollection(secondId)).points[0].latitude).toBe(24);
  });
});
