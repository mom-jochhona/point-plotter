import { describe, expect, it } from "vitest";
import { createCollection } from "./collection.js";

describe("createCollection", () => {
  it("creates a named collection with no points", () => {
    expect(createCollection("Dokhin Hawa Plantation")).toEqual({
      name: "Dokhin Hawa Plantation",
      points: [],
    });
  });

  it("creates an independent points array for each collection", () => {
    const firstCollection = createCollection("Dokhin Hawa Plantation");
    const secondCollection = createCollection("PiyalBithi Plantation");

    expect(secondCollection.points).toEqual([]);
    expect(secondCollection.points).not.toBe(firstCollection.points);
  });
});
