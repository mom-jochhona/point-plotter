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
