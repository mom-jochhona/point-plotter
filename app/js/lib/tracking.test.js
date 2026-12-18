import { describe, expect, it } from "vitest";
import { getDistanceMeters, isAccuratePosition } from "./tracking.js";

describe("getDistanceMeters", () => {
  it("calculates distance between nearby coordinates", () => {
    expect(getDistanceMeters(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0.00001 },
    )).toBeCloseTo(1.11, 1);
  });

  it("returns zero for identical coordinates", () => {
    const point = { latitude: 23.8, longitude: 90.4 };
    expect(getDistanceMeters(point, point)).toBe(0);
  });
});

describe("isAccuratePosition", () => {
  it("accepts fixes at or below the default 10 metre threshold", () => {
    expect(isAccuratePosition({ coords: { accuracy: 10 } })).toBe(true);
  });

  it("rejects inaccurate or missing accuracy values", () => {
    expect(isAccuratePosition({ coords: { accuracy: 10.1 } })).toBe(false);
    expect(isAccuratePosition({ coords: {} })).toBe(false);
  });
});
