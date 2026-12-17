import { describe, expect, it } from "vitest";
import { validateCollectionName } from "./collection.jsx";

describe("validateCollectionName", () => {
  const collections = [
    { id: 1, name: "Dokhin Hawa Plantation", points: [] },
    { id: 2, name: "PiyalBithi Plantation", points: [] },
  ];

  it("requires a non-empty name", () => {
    expect(validateCollectionName("", collections)).toBe(
      "Enter a collection name.",
    );
    expect(validateCollectionName("   ", collections)).toBe(
      "Enter a collection name.",
    );
  });

  it("rejects duplicate names regardless of capitalisation or surrounding whitespace", () => {
    expect(
      validateCollectionName(" dokhin hawa plantation ", collections),
    ).toBe("A collection with this name already exists.");
  });

  it("allows a name that does not already exist", () => {
    expect(validateCollectionName("New Plantation", collections)).toBeNull();
  });

  it("allows any name when no collections exist", () => {
    expect(validateCollectionName("Dokhin Hawa Plantation", [])).toBeNull();
  });

  it("allows the current collection to retain its own name when renaming", () => {
    expect(
      validateCollectionName("DOKHIN HAWA PLANTATION", collections, 1),
    ).toBeNull();
  });

  it("rejects another collection's name when renaming", () => {
    expect(
      validateCollectionName("dokhin hawa plantation", collections, 2),
    ).toBe("A collection with this name already exists.");
  });
});
