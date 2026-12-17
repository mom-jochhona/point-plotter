/**
 * Requests the device's current GPS position once.
 *
 * This function only requests a position when called. It does not watch the
 * device location or start background collection.
 *
 * @param {{geolocation?: Geolocation}} [options] - Optional geolocation provider.
 * @returns {Promise<{latitude: number, longitude: number}>} The current coordinates.
 * @throws {Error} If geolocation is unavailable or the position request fails.
 */
export function getCurrentPosition({
  geolocation = globalThis.navigator?.geolocation,
} = {}) {
  if (!geolocation?.getCurrentPosition) {
    return Promise.reject(new Error("Geolocation is not available"));
  }

  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) => {
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
      },
      reject,
    );
  });
}
