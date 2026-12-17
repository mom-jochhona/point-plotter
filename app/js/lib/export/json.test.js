import { describe, expect, it } from "vitest";
import { exportJson } from "./json.js";

describe("JSON export", () => {
  it("exports point names and coordinates in a structured format", () => {
    const json = exportJson({
      points: [{ name: "P1", latitude: 23.5, longitude: 90.4 }],
    });
    expect(JSON.parse(json)).toEqual([
      { name: "P1", latitude: 23.5, longitude: 90.4 },
    ]);
  });

  it("includes every point in the current session", () => {
    const json = exportJson({
      points: [
        { name: "P1", latitude: 1, longitude: 2 },
        { name: "P2", latitude: 3, longitude: 4 },
      ],
    });
    expect(JSON.parse(json)).toHaveLength(2);
  });

  it("preserves renamed point names", () => {
    expect(
      JSON.parse(
        exportJson({
          points: [{ name: "North Gate", latitude: 1, longitude: 2 }],
        }),
      )[0].name,
    ).toBe("North Gate");
  });

  it("produces valid parseable JSON", () => {
    expect(() => JSON.parse(exportJson({ points: [] }))).not.toThrow();
  });

  it("produces a valid export when the session contains no points", () => {
    expect(JSON.parse(exportJson({ points: [] }))).toEqual([]);
  });
});
