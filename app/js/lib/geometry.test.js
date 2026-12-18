import { describe, expect, it } from "vitest";
import {
  findNearestPoint,
  getDistanceMeters,
  projectPoints,
} from "./geometry.js";

describe("projectPoints", () => {
  it("returns no markers for an empty collection", () => {
    expect(projectPoints([])).toEqual([]);
  });

  it("centres a single point in the plotting area", () => {
    const [point] = projectPoints([
      { name: "P1", latitude: 23.8, longitude: 90.4 },
    ]);

    expect(point.x).toBe(500);
    expect(point.y).toBe(300);
  });

  it("keeps north/south and east/west distances in geographic proportion", () => {
    const points = projectPoints([
      { name: "P1", latitude: 23.8, longitude: 90.4 },
      { name: "P2", latitude: 23.8, longitude: 90.401 },
      { name: "P3", latitude: 23.801, longitude: 90.4 },
    ]);

    const eastDistance = Math.abs(points[1].x - points[0].x);
    const northDistance = Math.abs(points[2].y - points[0].y);

    expect(eastDistance / northDistance).toBeCloseTo(
      Math.cos((23.8 * Math.PI) / 180),
      2,
    );
  });

  it("ignores invalid coordinates", () => {
    expect(
      projectPoints([
        { name: "invalid", latitude: 91, longitude: 0 },
        { name: "P1", latitude: 23.8, longitude: 90.4 },
      ]),
    ).toHaveLength(1);
  });
});

describe("getDistanceMeters", () => {
  it("calculates the distance between two nearby GPS points", () => {
    const distance = getDistanceMeters(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0.001 },
    );

    expect(distance).toBeCloseTo(111.2, 0);
  });
});

describe("findNearestPoint", () => {
  it("returns the nearest existing point and its distance", () => {
    const existingPoints = [
      { name: "P1", latitude: 0, longitude: 0.002 },
      { name: "P2", latitude: 0, longitude: 0.001 },
    ];

    expect(
      findNearestPoint(
        { latitude: 0, longitude: 0 },
        existingPoints,
      ),
    ).toMatchObject({
      point: existingPoints[1],
      distanceMeters: expect.closeTo(111.2, 0),
    });
  });

  it("returns null when there are no existing points", () => {
    expect(findNearestPoint({ latitude: 0, longitude: 0 }, [])).toBeNull();
  });
});
