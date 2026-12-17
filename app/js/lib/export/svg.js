export function exportSvg(collection) {
  if (!collection || !Array.isArray(collection.points)) {
    throw new TypeError("A collection with a points array is required");
  }

  function escapeXml(value) {
    return String(value).replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[character],
    );
  }

  const { points } = collection;
  const width = 1600;
  const height = 900;
  const padding = 48;
  const longitudes = points.map(({ longitude }) => longitude);
  const latitudes = points.map(({ latitude }) => latitude);
  const minLongitude = points.length ? Math.min(...longitudes) : 0;
  const maxLongitude = points.length ? Math.max(...longitudes) : 0;
  const minLatitude = points.length ? Math.min(...latitudes) : 0;
  const maxLatitude = points.length ? Math.max(...latitudes) : 0;
  const longitudeRange = maxLongitude - minLongitude;
  const latitudeRange = maxLatitude - minLatitude;
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;

  const scale =
    longitudeRange || latitudeRange
      ? Math.min(
          longitudeRange ? usableWidth / longitudeRange : Infinity,
          latitudeRange ? usableHeight / latitudeRange : Infinity,
        )
      : Math.min(usableWidth, usableHeight);
  const plottedWidth = longitudeRange * scale;
  const plottedHeight = latitudeRange * scale;
  const left = (width - plottedWidth) / 2;
  const top = (height - plottedHeight) / 2;

  const marks = points
    .map(({ name, latitude, longitude }) => {
      const x = left + (longitude - minLongitude) * scale;
      const y = top + (maxLatitude - latitude) * scale;
      return `<g><circle cx="${x}" cy="${y}" r="6" /><text x="${x + 10}" y="${y - 10}">${escapeXml(name)}</text></g>`;
    })
    .join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Point diagram for ${escapeXml(collection.name)}">`,
    `<title>${escapeXml(collection.name)}</title>`,
    `<g fill="none" stroke="currentColor"><rect x="1" y="1" width="${width - 2}" height="${height - 2}" /></g>`,
    `<g fill="currentColor" font-family="sans-serif" font-size="14">${marks}</g>`,
    "</svg>",
  ].join("");
}
