import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  projectPoints,
  projectPointsFromOrigin,
} from "../lib/geometry.js";

const WIDTH = 1000;
const HEIGHT = 600;
const INITIAL_VIEW = { x: 0, y: 0, width: WIDTH, height: HEIGHT };

function zoom(view, factor) {
  const width = view.width * factor;
  const height = view.height * factor;
  return {
    x: view.x + (view.width - width) / 2,
    y: view.y + (view.height - height) / 2,
    width,
    height,
  };
}

export function PointPlot({
  points = [],
  currentPosition = null,
  collectionName = "collection",
  selectedPointName = null,
  onSelectPoint = () => {},
}) {
  const [mode, setMode] = useState("live");
  const [fitView, setFitView] = useState(INITIAL_VIEW);
  const [liveScale, setLiveScale] = useState(2);
  const svgRef = useRef(null);
  const drag = useRef(null);
  const liveAvailable = Boolean(currentPosition);
  const effectiveMode = mode === "live" && liveAvailable ? "live" : "fit";
  const fitPoints = useMemo(
    () => projectPoints(points, WIDTH, HEIGHT, 96),
    [points],
  );
  const livePoints = useMemo(
    () => currentPosition
      ? projectPointsFromOrigin(points, currentPosition, WIDTH, HEIGHT, liveScale)
      : [],
    [points, currentPosition, liveScale],
  );
  const plottedPoints = effectiveMode === "live" ? livePoints : fitPoints;

  function exportSvg() {
    const namespace = "http://www.w3.org/2000/svg";
    const createElement = (name, attributes = {}) => {
      const element = document.createElementNS(namespace, name);
      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, String(value));
      });
      return element;
    };

    const svg = createElement("svg", {
      xmlns: namespace,
      width: WIDTH,
      height: HEIGHT,
      viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
    });
    const title = createElement("title");
    title.textContent = `Point plot for ${collectionName}`;
    svg.append(title);

    const defs = createElement("defs");
    const pattern = createElement("pattern", {
      id: "plot-grid",
      width: 22,
      height: 22,
      patternUnits: "userSpaceOnUse",
    });
    pattern.append(createElement("circle", {
      cx: 1, cy: 1, r: 1, fill: "#a0a0a0", "fill-opacity": ".35",
    }));
    defs.append(pattern);
    const styles = createElement("style");
    styles.textContent = `
      .point-marker { fill: #ffffff; stroke: #202020; stroke-width: 3; }
      .latest-point .point-marker { fill: #202020; stroke: #ffffff; stroke-width: 4; }
      .selected-point .point-marker { stroke: #0b78d0; stroke-width: 6; }
      .point-label { fill: #202020; font: 650 20px system-ui, sans-serif; paint-order: stroke; stroke: #ffffff; stroke-linejoin: round; stroke-width: 5px; }
    `;
    defs.append(styles);
    svg.append(defs);

    svg.append(createElement("rect", {
      x: 0, y: 0, width: WIDTH, height: HEIGHT,
      fill: "#ffffff", stroke: "#d0d0d0", "stroke-width": 2,
    }));
    svg.append(createElement("rect", {
      x: 0, y: 0, width: WIDTH, height: HEIGHT, fill: "url(#plot-grid)",
    }));

    // Always export the complete collection, independent of the on-screen view.
    fitPoints.forEach((point, index) => {
      const isLatest = index === points.length - 1;
      const isSelected = point.name === selectedPointName;
      const marker = createElement("g", {
        class: `point-plot-marker${isLatest ? " latest-point" : ""}${isSelected ? " selected-point" : ""}`,
      });
      marker.append(createElement("circle", {
        class: "point-marker",
        cx: point.x,
        cy: point.y,
        r: isLatest ? 13 : 10,
      }));
      const label = createElement("text", {
        class: "point-label",
        x: point.x + 18,
        y: point.y - 15,
      });
      label.textContent = point.name;
      marker.append(label);
      const pointTitle = createElement("title");
      pointTitle.textContent = `${point.name}: ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`;
      marker.append(pointTitle);
      svg.append(marker);
    });

    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const safeName = collectionName.trim().replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "collection";
    anchor.href = url;
    anchor.download = `${safeName}-points.svg`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const pointSignature = points
    .map(({ name, latitude, longitude }) => `${name}:${latitude}:${longitude}`)
    .join("|");
  useEffect(() => setFitView(INITIAL_VIEW), [pointSignature]);

  function startPan(event) {
    if (effectiveMode === "live" || event.button !== 0 || event.target.closest("g[data-point]")) return;
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      view: fitView,
    };
    svgRef.current?.setPointerCapture?.(event.pointerId);
  }

  function pan(event) {
    const current = drag.current;
    const svg = svgRef.current;
    if (!current || current.pointerId !== event.pointerId || !svg) return;
    const bounds = svg.getBoundingClientRect();
    setFitView({
      ...current.view,
      x: current.view.x - ((event.clientX - current.x) / bounds.width) * current.view.width,
      y: current.view.y - ((event.clientY - current.y) / bounds.height) * current.view.height,
    });
  }

  function endPan(event) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    svgRef.current?.releasePointerCapture?.(event.pointerId);
  }

  function zoomIn() {
    if (effectiveMode === "live") setLiveScale((scale) => Math.min(scale * 1.25, 64));
    else setFitView((view) => zoom(view, 0.8));
  }

  function zoomOut() {
    if (effectiveMode === "live") setLiveScale((scale) => Math.max(scale / 1.25, 0.05));
    else setFitView((view) => zoom(view, 1.25));
  }

  return (
    <section class="point-plot" aria-label="Point visualization">
      <div class="point-plot-heading">
        <h2>Point map</h2>
        <span>{points.length} {points.length === 1 ? "point" : "points"}</span>
      </div>
      <div class="point-plot-surface">
        <div class="point-plot-toolbar" role="group" aria-label="Plot controls">
          <button
            type="button"
            aria-pressed={effectiveMode === "live"}
            disabled={!liveAvailable}
            onClick={() => setMode("live")}
          >Live</button>
          <button
            type="button"
            aria-pressed={effectiveMode === "fit"}
            onClick={() => setMode("fit")}
          >Fit all</button>
          <button type="button" aria-label="Zoom in" onClick={zoomIn}>+</button>
          <button type="button" aria-label="Zoom out" onClick={zoomOut}>−</button>
          <button type="button" onClick={exportSvg} disabled={points.length === 0}>Export SVG</button>
        </div>
        <svg
          ref={svgRef}
          class="point-plot-canvas"
          viewBox={effectiveMode === "live"
            ? `0 0 ${WIDTH} ${HEIGHT}`
            : `${fitView.x} ${fitView.y} ${fitView.width} ${fitView.height}`}
          role="group"
          aria-label={`Point plot for ${collectionName}`}
          onPointerDown={startPan}
          onPointerMove={pan}
          onPointerUp={endPan}
          onPointerCancel={endPan}
        >
          <title>{`Point plot for ${collectionName}`}</title>
          {plottedPoints.map((point, index) => {
            const isLatest = index === points.length - 1;
            const isSelected = point.name === selectedPointName;
            return (
              <g
                data-point
                data-point-name={point.name}
                class={`point-plot-marker${isLatest ? " latest-point" : ""}${isSelected ? " selected-point" : ""}`}
                key={point.name}
              >
                <circle
                  class="point-marker-hit-area"
                  cx={point.x}
                  cy={point.y}
                  r="10"
                  role="button"
                  tabindex="0"
                  aria-label={`Select ${point.name}, latitude ${point.latitude.toFixed(6)}, longitude ${point.longitude.toFixed(6)}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectPoint(point)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectPoint(point);
                    }
                  }}
                />
                <circle class="point-marker" cx={point.x} cy={point.y} r={isLatest ? 13 : 10} />
                <text class="point-label" x={point.x + 18} y={point.y - 15}>{point.name}</text>
                <title>{`${point.name}: ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`}</title>
              </g>
            );
          })}
          {effectiveMode === "live" && (
            <g class="current-position-crosshair" role="img" aria-label="Current GPS position">
              <circle cx={WIDTH / 2} cy={HEIGHT / 2} r="15" />
              <path d={`M ${WIDTH / 2 - 30} ${HEIGHT / 2} H ${WIDTH / 2 + 30} M ${WIDTH / 2} ${HEIGHT / 2 - 30} V ${HEIGHT / 2 + 30}`} />
            </g>
          )}
        </svg>
        {points.length === 0 && (
          <div class="point-plot-empty">
            <strong>No points yet</strong>
            <span>Your captured points will appear here.</span>
          </div>
        )}
        {!liveAvailable && (
          <p class="point-plot-gps-unavailable">Live view unavailable — waiting for GPS. Showing all saved points.</p>
        )}
      </div>
      <p class="point-plot-help">
        {effectiveMode === "live"
          ? "The crosshair marks your current GPS position. Saved points move relative to you."
          : "Select a marker to inspect it. Drag the plot to pan; use zoom to explore."}
      </p>
    </section>
  );
}
