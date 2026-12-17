/**
 * Determines the next point name from the latest point in a collection.
 *
 * Starts with "P1" for an empty collection. Otherwise, increments trailing
 * digits in the latest point's name, or appends "1" when it has no trailing
 * digits.
 *
 * @param {{name: string}[]} points - Points in collection order.
 * @returns {string} The next point name.
 */
export function getNextPointName(points) {
  if (points.length === 0) {
    return "P1";
  }

  const latestName = points.at(-1).name;
  const match = latestName.match(/^(.*?)(\d+)$/);

  if (!match) {
    return `${latestName}1`;
  }

  return `${match[1]}${BigInt(match[2]) + 1n}`;
}

/**
 * Returns a copy of the points with the selected point renamed.
 *
 * Renaming the latest point changes the basis used by getNextPointName().
 * Renaming an older point does not affect the naming sequence.
 *
 * @param {object[]} points - Points in collection order.
 * @param {number} index - Index of the point to rename.
 * @param {string} name - New point name.
 * @returns {object[]} A new points array containing the renamed point.
 * @throws {RangeError} If the index is not a valid point index.
 * @throws {TypeError} If the new name is not a string.
 */
export function renamePoint(points, index, name) {
  if (!Number.isInteger(index) || index < 0 || index >= points.length) {
    throw new RangeError("Point index is out of range");
  }

  if (typeof name !== "string") {
    throw new TypeError("Point name must be a string");
  }

  return points.map((point, pointIndex) =>
    pointIndex === index ? { ...point, name } : point,
  );
}
