const EARTH_RADIUS_METERS = 6371000;

/**
 * Calculates the great-circle distance between two GPS coordinates.
 */
export function getDistanceMeters(from, to) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(
    Math.sqrt(haversine),
    Math.sqrt(1 - haversine),
  );
}

/**
 * Indicates whether a GPS fix meets the maximum accepted accuracy.
 */
export function isAccuratePosition(position, maximumAccuracy = 10) {
  return Number.isFinite(position?.coords?.accuracy) &&
    position.coords.accuracy <= maximumAccuracy;
}
