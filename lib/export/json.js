export function exportJson(collection) {
  if (!collection || !Array.isArray(collection.points)) {
    throw new TypeError("A collection with a points array is required");
  }

  return JSON.stringify(collection.points, null, 2);
}
