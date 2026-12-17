import { describe, expect, it } from "vitest";
import { exportSvg } from "./svg.js";

describe("SVG point diagram export", () => {
  it("exports an SVG containing every point in the current session", () => {
    const svg = exportSvg({
      name: "Test",
      points: [
        { name: "P1", latitude: 1, longitude: 2 },
        { name: "P2", latitude: 3, longitude: 4 },
      ],
    });
    expect(svg.match(/<circle /g)).toHaveLength(2);
  });

  it("uses a 16:9 canvas", () => {
    const svg = exportSvg({ name: "Test", points: [] });
    expect(svg).toContain('viewBox="0 0 1600 900"');
    expect(svg).toContain('<rect x="1" y="1" width="1598" height="898"');
  });

  it("displays each point using its current name", () => {
    const svg = exportSvg({
      name: "Test",
      points: [{ name: "North Gate", latitude: 1, longitude: 2 }],
    });
    expect(svg).toContain(">North Gate</text>");
  });

  it("places points according to their relative GPS positions", () => {
    const svg = exportSvg({
      name: "Test",
      points: [
        { name: "West", latitude: 1, longitude: 2 },
        { name: "East", latitude: 1, longitude: 4 },
        { name: "South", latitude: 0, longitude: 2 },
      ],
    });
    const circles = [...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)];
    expect(Number(circles[1][1])).toBeGreaterThan(Number(circles[0][1]));
    expect(Number(circles[2][2])).toBeGreaterThan(Number(circles[0][2]));
  });

  it("preserves the relative proportions of the plotted coordinates", () => {
    const svg = exportSvg({
      name: "Test",
      points: [
        { name: "Southwest", latitude: 0, longitude: 0 },
        { name: "Northeast", latitude: 1, longitude: 2 },
      ],
    });
    const circles = [...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)];
    const horizontalDistance = Number(circles[1][1]) - Number(circles[0][1]);
    const verticalDistance = Number(circles[0][2]) - Number(circles[1][2]);
    expect(horizontalDistance / verticalDistance).toBeCloseTo(2);
  });

  it("centers the plotted area when the canvas has unused space", () => {
    const svg = exportSvg({
      name: "Test",
      points: [
        { name: "Southwest", latitude: 0, longitude: 0 },
        { name: "Northeast", latitude: 1, longitude: 2 },
      ],
    });
    const circles = [...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)];
    expect(Number(circles[0][2])).toBeCloseTo(826);
    expect(Number(circles[1][2])).toBeCloseTo(74);
  });

  it("does not draw connecting lines between points", () => {
    const svg = exportSvg({
      name: "Test",
      points: [
        { name: "P1", latitude: 1, longitude: 2 },
        { name: "P2", latitude: 3, longitude: 4 },
      ],
    });
    expect(svg).not.toContain("<line");
  });

  it("produces a valid SVG when the session contains no points", () => {
    const svg = exportSvg({ name: "Empty", points: [] });
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });
});
