import { getNextPointName } from "./naming.js";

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

export function deletePoint(points, index) {
  if (!Number.isInteger(index) || index < 0 || index >= points.length) {
    throw new RangeError("Point index is out of range");
  }

  return points.filter((_, pointIndex) => pointIndex !== index);
}
