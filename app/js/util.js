import { SCREEN } from "./constants.js";

export function getInitialScreen(collections) {
  if (!Array.isArray(collections)) {
    throw new TypeError("Collections must be an array");
  }

  return collections.length === 0 ? SCREEN.NO_COLLECTION : SCREEN.COLLECTIONS;
}
