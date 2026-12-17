import { describe, expect, it } from "vitest";
import { exportCsv } from "./csv.js";

describe("CSV export", () => {
  it("exports point names and coordinates", () => {
    expect(
      exportCsv({ points: [{ name: "P1", latitude: 23.5, longitude: 90.4 }] }),
    ).toBe("name,latitude,longitude\r\nP1,23.5,90.4");
  });

  it("includes one data row for each exported point", () => {
    const csv = exportCsv({
      points: [
        { name: "P1", latitude: 1, longitude: 2 },
        { name: "P2", latitude: 3, longitude: 4 },
      ],
    });
    expect(csv.split("\r\n")).toHaveLength(3);
  });

  it("preserves renamed point names", () => {
    expect(
      exportCsv({
        points: [{ name: "North Gate", latitude: 1, longitude: 2 }],
      }),
    ).toContain("North Gate,1,2");
  });

  it("escapes names containing commas, quotes, or line breaks", () => {
    const csv = exportCsv({
      points: [
        { name: 'North, "old" gate\nsection', latitude: 1, longitude: 2 },
      ],
    });
    expect(csv).toContain('"North, ""old"" gate\nsection",1,2');
  });

  it("produces a valid CSV when the session contains no points", () => {
    expect(exportCsv({ points: [] })).toBe("name,latitude,longitude");
  });
});
