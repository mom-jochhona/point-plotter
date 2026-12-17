import { describe, expect, it } from "vitest";
import { createCollection } from "./collection.js";

describe("createCollection", () => {
  it("creates a named collection with no points", () => {
    expect(createCollection("Sambrahma Plantation")).toEqual({
      name: "Sambrahma Plantation",
      points: [],
    });
  });

  it("creates an independent points array for each collection", () => {
    const firstCollection = createCollection("Sambrahma Plantation");
    const secondCollection = createCollection("PiyalBithi Plantation");

    expect(secondCollection.points).toEqual([]);
    expect(secondCollection.points).not.toBe(firstCollection.points);
  });
});
