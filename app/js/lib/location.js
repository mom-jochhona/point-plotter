/**
 * Converts a browser position into validated latitude and longitude values.
 *
 * @param {GeolocationPosition} position - Browser geolocation result.
 * @returns {{latitude: number, longitude: number}} Valid GPS coordinates.
 * @throws {TypeError} If the coordinates are invalid.
 */
function getCoordinates(position) {
  const { latitude, longitude } = position?.coords ?? {};

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new TypeError("The GPS reading contains invalid coordinates");
  }

  return { latitude, longitude };
}

/**
 * Watches device location for display purposes only.
 *
 * @param {{onSuccess: (coordinates: {latitude: number, longitude: number}) => void, onError: (error: Error) => void, geolocation?: Geolocation}} options
 * @returns {() => void} Stops watching the device location.
 */
export function watchCurrentPosition({
  onSuccess,
  onError,
  geolocation = globalThis.navigator?.geolocation,
}) {
  if (!geolocation?.watchPosition) {
    onError(new Error("Geolocation is not available"));
    return () => {};
  }

  const watchId = geolocation.watchPosition(
    (position) => {
      try {
        onSuccess(getCoordinates(position));
      } catch (error) {
        onError(error);
      }
    },
    onError,
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 60000 },
  );

  return () => geolocation.clearWatch(watchId);
}
