import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { projectPoints } from "../lib/geometry.js";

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
  collectionName = "collection",
  selectedPointName = null,
  onSelectPoint = () => {},
}) {
  const plottedPoints = useMemo(
    () => projectPoints(points, WIDTH, HEIGHT, 96),
    [points],
  );
  const [view, setView] = useState(INITIAL_VIEW);
  const svgRef = useRef(null);
  const drag = useRef(null);

  // The plot uses a stable coordinate viewBox. Recomputed projected bounds
  // automatically fit all points after every collection change.
  const pointSignature = points
    .map(({ name, latitude, longitude }) => `${name}:${latitude}:${longitude}`)
    .join("|");
  useEffect(() => {
    setView(INITIAL_VIEW);
  }, [pointSignature]);

  function startPan(event) {
    if (event.button !== 0 || event.target.closest("g[data-point]")) return;
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      view,
    };
    svgRef.current?.setPointerCapture?.(event.pointerId);
  }

  function pan(event) {
    const current = drag.current;
    const svg = svgRef.current;
    if (!current || current.pointerId !== event.pointerId || !svg) return;
    const bounds = svg.getBoundingClientRect();
    setView({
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

  return (
    <section class="point-plot" aria-label="Point visualization">
      <div class="point-plot-heading">
        <h2>Point map</h2>
        <span>{points.length} {points.length === 1 ? "point" : "points"}</span>
      </div>
      <div class="point-plot-surface">
        <div class="point-plot-toolbar" role="group" aria-label="Plot controls">
          <button type="button" aria-label="Zoom in" onClick={() => setView((current) => zoom(current, 0.8))}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => setView((current) => zoom(current, 1.25))}>−</button>
          <button type="button" onClick={() => setView(INITIAL_VIEW)}>Fit all</button>
        </div>
        {points.length === 0 ? (
          <div class="point-plot-empty" role="status">
            <strong>No points yet</strong>
            <span>Your captured points will appear here.</span>
          </div>
        ) : (
          <svg
            ref={svgRef}
            class="point-plot-canvas"
            viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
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
                  class={`point-plot-marker${isLatest ? " latest-point" : ""}${isSelected ? " selected-point" : ""}`}
                  key={point.name}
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
                >
                  <circle class="point-marker-hit-area" cx={point.x} cy={point.y} r="26" />
                  <circle class="point-marker" cx={point.x} cy={point.y} r={isLatest ? 13 : 10} />
                  <text class="point-label" x={point.x + 18} y={point.y - 15}>{point.name}</text>
                  <title>{`${point.name}: ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`}</title>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <p class="point-plot-help">Select a marker to inspect it. Drag the plot to pan; use zoom to explore.</p>
    </section>
  );
}
