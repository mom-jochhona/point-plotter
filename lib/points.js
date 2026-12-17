import { getNextPointName } from "./naming.js";

/**
 * Returns a new points array with a GPS point appended.
 *
 * The point name is derived from the latest point, and recordedAt is set to
 * the current time in ISO 8601 format.
 *
 * @param {object[]} points - Existing points in collection order.
 * @param {{latitude: number, longitude: number}} coordinates - GPS coordinates.
 * @returns {object[]} A new points array containing the added point.
 * @throws {TypeError} If the coordinates are missing or outside valid GPS ranges.
 */
export function addPoint(points, coordinates) {
  const { latitude, longitude } = coordinates ?? {};

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new TypeError("Valid latitude and longitude are required");
  }

  return [
    ...points,
    {
      name: getNextPointName(points),
      latitude,
      longitude,
      recordedAt: new Date().toISOString(),
    },
  ];
}

/**
 * Returns a new points array with the point at the given index removed.
 *
 * @param {object[]} points - Existing points in collection order.
 * @param {number} index - Index of the point to delete.
 * @returns {object[]} A new points array without the selected point.
 * @throws {RangeError} If the index is not a valid point index.
 */
export function deletePoint(points, index) {
  if (!Number.isInteger(index) || index < 0 || index >= points.length) {
    throw new RangeError("Point index is out of range");
  }

  return points.filter((_, pointIndex) => pointIndex !== index);
}
