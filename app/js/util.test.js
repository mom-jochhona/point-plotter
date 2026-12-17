import { describe, expect, it } from "vitest";
import { SCREEN } from "./constants.js";
import { getInitialScreen } from "./util.js";

describe("getInitialScreen", () => {
  it("returns no-collection when there are no saved collections", () => {
    expect(getInitialScreen([])).toBe(SCREEN.NO_COLLECTION);
  });

  it("returns collections when at least one saved collection exists", () => {
    expect(getInitialScreen([{ id: 1, name: "Dokhin Hawa Plantation" }])).toBe(
      SCREEN.COLLECTIONS,
    );
  });

  it("rejects a value that is not a collections array", () => {
    expect(() => getInitialScreen(null)).toThrow(
      "Collections must be an array",
    );
  });
});

describe("SCREEN", () => {
  it("defines the available screen identifiers", () => {
    expect(SCREEN).toEqual({
      NO_COLLECTION: "no-collection",
      COLLECTIONS: "collections",
      CREATE_COLLECTION: "create-collection",
    });
    expect(Object.isFrozen(SCREEN)).toBe(true);
  });
});
