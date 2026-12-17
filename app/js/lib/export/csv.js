export function exportCsv(collection) {
  if (!collection || !Array.isArray(collection.points)) {
    throw new TypeError("A collection with a points array is required");
  }

  function escapeCsv(value) {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  return [
    "name,latitude,longitude",
    ...collection.points.map(({ name, latitude, longitude }) =>
      [name, latitude, longitude].map(escapeCsv).join(","),
    ),
  ].join("\r\n");
}
