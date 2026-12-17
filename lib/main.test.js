import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApplication } from "./main.js";

function createStorage(initialCollections = []) {
  let nextId = Math.max(0, ...initialCollections.map(({ id }) => id)) + 1;
  const collections = structuredClone(initialCollections);

  return {
    async getCollections() {
      return structuredClone(collections);
    },
    async getCollection(id) {
      return structuredClone(collections.find((collection) => collection.id === id));
    },
    async saveCollection(collection) {
      if (collection.id === undefined) {
        collection.id = nextId++;
        collections.push(structuredClone(collection));
      } else {
        const index = collections.findIndex(({ id }) => id === collection.id);
        collections[index] = structuredClone(collection);
      }

      return collection.id;
    },
    async close() {},
  };
}

describe("application workflow", () => {
  let storage;
  let getCurrentPosition;
  let app;

  beforeEach(() => {
    storage = createStorage();
    getCurrentPosition = vi.fn().mockResolvedValue({
      latitude: 23.8103,
      longitude: 90.4125,
    });
    app = createApplication({ storage, getCurrentPosition });
  });

  it("creates a new named collection", async () => {
    await app.initialize();
    const collection = await app.createCollection("Dokhin Hawa Plantation");

    expect(collection).toMatchObject({
      id: 1,
      name: "Dokhin Hawa Plantation",
      points: [],
    });
    expect(app.getState().currentCollection).toEqual(collection);
  });

  it("opens an existing named collection", async () => {
    storage = createStorage([
      { id: 7, name: "PiyalBithi Plantation", points: [{ name: "P1" }] },
    ]);
    app = createApplication({ storage, getCurrentPosition });

    await app.initialize();
    const collection = await app.openCollection(7);

    expect(collection.name).toBe("PiyalBithi Plantation");
    expect(app.getState().currentCollection).toEqual(collection);
  });

  it("restores the latest saved collections when the app is reopened", async () => {
    storage = createStorage([
      { id: 1, name: "Dokhin Hawa Plantation", points: [{ name: "P1" }] },
      { id: 2, name: "PiyalBithi Plantation", points: [{ name: "R1" }] },
    ]);
    app = createApplication({ storage, getCurrentPosition });

    await app.initialize();

    expect(app.getState().collections).toEqual([
      { id: 1, name: "Dokhin Hawa Plantation", points: [{ name: "P1" }] },
      { id: 2, name: "PiyalBithi Plantation", points: [{ name: "R1" }] },
    ]);
  });

  it("captures a point only after the user selects Add Point", async () => {
    await app.initialize();
    await app.createCollection("Dokhin Hawa Plantation");

    expect(getCurrentPosition).not.toHaveBeenCalled();

    await app.addPoint();

    expect(getCurrentPosition).toHaveBeenCalledOnce();
  });

  it("shows all captured points in the current collection", async () => {
    await app.initialize();
    await app.createCollection("Dokhin Hawa Plantation");
    await app.addPoint();
    await app.addPoint();

    expect(app.getState().currentCollection.points.map(({ name }) => name)).toEqual([
      "P1",
      "P2",
    ]);
  });

  it("allows any collected point to be renamed", async () => {
    await app.initialize();
    await app.createCollection("Dokhin Hawa Plantation");
    await app.addPoint();
    await app.addPoint();

    await app.renamePoint(0, "North Gate");
    await app.renamePoint(1, "South Gate");

    expect(app.getState().currentCollection.points.map(({ name }) => name)).toEqual([
      "North Gate",
      "South Gate",
    ]);
  });

  it("allows any collected point to be deleted", async () => {
    await app.initialize();
    await app.createCollection("Dokhin Hawa Plantation");
    await app.addPoint();
    await app.addPoint();
    await app.addPoint();

    await app.deletePoint(1);

    expect(app.getState().currentCollection.points.map(({ name }) => name)).toEqual([
      "P1",
      "P3",
    ]);
  });

  it("exports the current collection's points as CSV, JSON, and SVG", async () => {
    await app.initialize();
    await app.createCollection("Dokhin Hawa Plantation");
    await app.addPoint();

    const csv = app.exportCollection("csv");
    const json = app.exportCollection("json");
    const svg = app.exportCollection("svg");

    expect(csv).toContain("name,latitude,longitude");
    expect(csv).toContain("P1,23.8103,90.4125");
    expect(JSON.parse(json)).toMatchObject([
      { name: "P1", latitude: 23.8103, longitude: 90.4125 },
    ]);
    expect(svg).toContain("<svg");
    expect(svg).toContain(">P1</text>");
    expect(svg).not.toContain("<line");
  });

  it("does not start continuous or background location collection", async () => {
    const geolocation = {
      getCurrentPosition: vi.fn((success) =>
        success({ coords: { latitude: 23.8103, longitude: 90.4125 } }),
      ),
      watchPosition: vi.fn(),
    };
    app = createApplication({ storage, geolocation });

    await app.initialize();
    await app.createCollection("Dokhin Hawa Plantation");
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();

    await app.addPoint();

    expect(geolocation.getCurrentPosition).toHaveBeenCalledOnce();
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
  });
});
