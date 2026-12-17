import { describe, expect, it } from "vitest";
import { getNextPointName, renamePoint } from "./naming.js";

describe("point naming", () => {
  it("names the first point P1", () => {
    expect(getNextPointName([])).toBe("P1");
  });

  it.each([
    ["P1", "P2"],
    ["test", "test1"],
    ["R2-10", "R2-11"],
    ["R2-C1", "R2-C2"],
    ["plot 9", "plot 10"],
    ["anything!42", "anything!43"],
  ])("increments the latest name %s to %s", (latestName, expected) => {
    expect(getNextPointName([{ name: latestName }])).toBe(expected);
  });

  it("appends 1 when the latest name has no trailing number", () => {
    expect(getNextPointName([{ name: "test" }])).toBe("test1");
  });

  it("allows arbitrary non-pattern names when renaming a point", () => {
    const names = ["test", "R2-C1", "R-1", "3R-1", "lower case / spaces!"];

    for (const name of names) {
      expect(renamePoint([{ name: "P1" }], 0, name)[0].name).toBe(name);
    }
  });

  it("rejects non-string names", () => {
    expect(() => renamePoint([{ name: "P1" }], 0, 123)).toThrow(TypeError);
  });

  it("uses the renamed latest point as the basis for the next name", () => {
    const points = renamePoint([{ name: "P1" }, { name: "P2" }], 1, "test");
    expect(getNextPointName(points)).toBe("test1");
  });

  it("does not change the sequence when an older point is renamed", () => {
    const points = renamePoint([{ name: "P1" }, { name: "P2" }], 0, "test");
    expect(getNextPointName(points)).toBe("P3");
  });

  it("preserves other point names", () => {
    expect(renamePoint([{ name: "P1" }, { name: "P2" }], 1, "R4-1")).toEqual([
      { name: "P1" },
      { name: "R4-1" },
    ]);
  });
});
