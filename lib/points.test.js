import { describe, expect, it, vi } from "vitest";
import { getNextPointName } from "./naming.js";
import { addPoint, deletePoint } from "./points.js";

describe("addPoint", () => {
  it("adds a point with the supplied GPS coordinates and recording date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-17T10:30:00.000Z"));

    expect(addPoint([], { latitude: 23.8103, longitude: 90.4125 })).toEqual([
      {
        name: "P1",
        latitude: 23.8103,
        longitude: 90.4125,
        recordedAt: "2026-12-17T10:30:00.000Z",
      },
    ]);

    vi.useRealTimers();
  });

  it("adds multiple points and continues the latest point's naming sequence", () => {
    const points = addPoint(
      [{ name: "R2-C1", latitude: 23, longitude: 90 }],
      { latitude: 24, longitude: 91 },
    );

    expect(points).toHaveLength(2);
    expect(points[1]).toMatchObject({
      name: "R2-C2",
      latitude: 24,
      longitude: 91,
      recordedAt: expect.any(String),
    });
  });

  it("does not mutate the original points array", () => {
    const original = [{ name: "P1", latitude: 23, longitude: 90 }];
    const result = addPoint(original, { latitude: 24, longitude: 91 });

    expect(result).not.toBe(original);
    expect(original).toHaveLength(1);
  });

  it.each([
    [{ latitude: -90, longitude: -180 }],
    [{ latitude: 90, longitude: 180 }],
  ])("accepts valid coordinate boundaries: %o", (coordinates) => {
    expect(() => addPoint([], coordinates)).not.toThrow();
  });

  it.each([
    [undefined],
    [null],
    [{}],
    [{ latitude: 91, longitude: 0 }],
    [{ latitude: -91, longitude: 0 }],
    [{ latitude: 0, longitude: 181 }],
    [{ latitude: 0, longitude: -181 }],
    [{ latitude: "23", longitude: 90 }],
    [{ latitude: Number.NaN, longitude: 90 }],
    [{ latitude: 23, longitude: Number.POSITIVE_INFINITY }],
  ])("rejects invalid coordinates: %o", (coordinates) => {
    expect(() => addPoint([], coordinates)).toThrow(TypeError);
  });
});

describe("deletePoint", () => {
  const points = [
    { name: "P1", latitude: 23, longitude: 90 },
    { name: "P2", latitude: 24, longitude: 91 },
    { name: "P3", latitude: 25, longitude: 92 },
  ];

  it.each([
    [0, ["P2", "P3"]],
    [1, ["P1", "P3"]],
    [2, ["P1", "P2"]],
  ])("deletes the point at index %i", (index, remainingNames) => {
    expect(deletePoint(points, index).map((point) => point.name)).toEqual(
      remainingNames,
    );
  });

  it("uses the previous remaining point after deleting the latest", () => {
    const points = [{ name: "P1" }, { name: "R2-10" }, { name: "P20" }];

    const remainingPoints = deletePoint(points, 2);

    expect(getNextPointName(remainingPoints)).toBe("R2-11");
  });

  it("does not mutate the original points array", () => {
    const result = deletePoint(points, 1);

    expect(result).not.toBe(points);
    expect(points).toHaveLength(3);
  });

  it.each([-1, 3, 1.5, "1", null])(
    "rejects an invalid point index: %s",
    (index) => {
      expect(() => deletePoint(points, index)).toThrow(RangeError);
    },
  );
});
