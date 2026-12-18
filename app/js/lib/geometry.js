const EARTH_RADIUS_METERS = 6_371_000;
const DEGREES_TO_RADIANS = Math.PI / 180;

/**
 * Projects GPS coordinates onto a local east/north plane.
 * Longitude is corrected for the collection's mean latitude so the plot
 * preserves local geographic proportions.
 */
export function projectPoints(points, width = 1000, height = 600, padding = 72) {
  if (!Array.isArray(points)) {
    throw new TypeError("Points must be an array");
  }

  if (points.length === 0) return [];

  const validPoints = points.filter(
    ({ latitude, longitude }) =>
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180,
  );

  if (validPoints.length === 0) return [];

  const meanLatitude =
    validPoints.reduce((sum, point) => sum + point.latitude, 0) /
    validPoints.length;
  const longitudeScale = Math.cos(meanLatitude * DEGREES_TO_RADIANS);
  const originLatitude = validPoints[0].latitude;
  const originLongitude = validPoints[0].longitude;

  const projected = validPoints.map((point) => ({
    ...point,
    east:
      (point.longitude - originLongitude) *
      DEGREES_TO_RADIANS *
      EARTH_RADIUS_METERS *
      longitudeScale,
    north:
      (point.latitude - originLatitude) *
      DEGREES_TO_RADIANS *
      EARTH_RADIUS_METERS,
  }));

  const minEast = Math.min(...projected.map(({ east }) => east));
  const maxEast = Math.max(...projected.map(({ east }) => east));
  const minNorth = Math.min(...projected.map(({ north }) => north));
  const maxNorth = Math.max(...projected.map(({ north }) => north));
  const eastRange = maxEast - minEast;
  const northRange = maxNorth - minNorth;
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  const scale = Math.min(
    eastRange ? usableWidth / eastRange : Infinity,
    northRange ? usableHeight / northRange : Infinity,
  );
  const actualScale = Number.isFinite(scale)
    ? scale
    : Math.min(usableWidth, usableHeight);
  const plottedWidth = eastRange * actualScale;
  const plottedHeight = northRange * actualScale;
  const left = (width - plottedWidth) / 2;
  const top = (height - plottedHeight) / 2;

  return projected.map((point) => ({
    ...point,
    x: left + (point.east - minEast) * actualScale,
    y: height - top - (point.north - minNorth) * actualScale,
  }));
}

export function getDistanceMeters(first, second) {
  const latitudeDifference =
    (second.latitude - first.latitude) * DEGREES_TO_RADIANS;
  const longitudeDifference =
    (second.longitude - first.longitude) * DEGREES_TO_RADIANS;
  const firstLatitude = first.latitude * DEGREES_TO_RADIANS;
  const secondLatitude = second.latitude * DEGREES_TO_RADIANS;

  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;

  return (
    2 *
    EARTH_RADIUS_METERS *
    Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

export function findNearestPoint(point, points) {
  if (!Array.isArray(points) || points.length === 0) return null;

  return points.reduce((nearest, candidate) => {
    const distanceMeters = getDistanceMeters(point, candidate);
    return !nearest || distanceMeters < nearest.distanceMeters
      ? { point: candidate, distanceMeters }
      : nearest;
  }, null);
}


/**
 * Projects saved points relative to the current GPS position.
 * East/north coordinates are measured in metres; the origin stays at
 * the centre of the plotting viewport.
 */
export function projectPointsFromOrigin(
  points,
  origin,
  width = 1000,
  height = 600,
  pixelsPerMeter = 2,
) {
  if (!Array.isArray(points)) throw new TypeError("Points must be an array");
  if (
    !origin ||
    !Number.isFinite(origin.latitude) ||
    !Number.isFinite(origin.longitude) ||
    Math.abs(origin.latitude) > 90 ||
    Math.abs(origin.longitude) > 180
  ) return [];

  const longitudeScale = Math.cos(origin.latitude * DEGREES_TO_RADIANS);
  return points
    .filter(({ latitude, longitude }) =>
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    )
    .map((point) => {
      const east =
        (point.longitude - origin.longitude) *
        DEGREES_TO_RADIANS *
        EARTH_RADIUS_METERS *
        longitudeScale;
      const north =
        (point.latitude - origin.latitude) *
        DEGREES_TO_RADIANS *
        EARTH_RADIUS_METERS;
      return {
        ...point,
        east,
        north,
        x: width / 2 + east * pixelsPerMeter,
        y: height / 2 - north * pixelsPerMeter,
      };
    });
}
