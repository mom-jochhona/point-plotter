import { describe, it } from "vitest";

describe("GPS location capture", () => {
  it.todo("requests the current position when Add Point is explicitly selected");
  it.todo("does not request a position before the user selects Add Point");
  it.todo("uses the returned latitude and longitude for the new point");
  it.todo("does not add a point when location permission is denied");
  it.todo("does not add a point when the position is unavailable");
  it.todo("does not add a point when the location request fails");
  it.todo("does not use continuous position watching or background collection");
});
