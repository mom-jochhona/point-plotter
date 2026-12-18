import { describe, expect, it, vi } from "vitest";
import { getCurrentPosition, watchCurrentPosition } from "./location.js";

describe("watchCurrentPosition", () => {
  it("reports each valid location update and can stop watching", () => {
    let success;
    const geolocation = {
      watchPosition: vi.fn((onSuccess) => {
        success = onSuccess;
        return 42;
      }),
      clearWatch: vi.fn(),
    };
    const onSuccess = vi.fn();
    const onError = vi.fn();

    const stopWatching = watchCurrentPosition({
      geolocation,
      onSuccess,
      onError,
    });

    expect(geolocation.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 60000 },
    );

    success({ coords: { latitude: 23.8, longitude: 90.4 } });
    expect(onSuccess).toHaveBeenCalledWith({ latitude: 23.8, longitude: 90.4 });
    expect(onError).not.toHaveBeenCalled();

    stopWatching();
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
  });

  it("reports invalid coordinates as an error", () => {
    let success;
    const geolocation = {
      watchPosition: vi.fn((onSuccess) => {
        success = onSuccess;
        return 7;
      }),
      clearWatch: vi.fn(),
    };
    const onError = vi.fn();

    watchCurrentPosition({ geolocation, onSuccess: vi.fn(), onError });
    success({ coords: { latitude: 91, longitude: 0 } });

    expect(onError).toHaveBeenCalledWith(expect.any(TypeError));
  });

  it("reports unavailable geolocation", () => {
    const onError = vi.fn();
    const stopWatching = watchCurrentPosition({
      geolocation: undefined,
      onSuccess: vi.fn(),
      onError,
    });

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Geolocation is not available" }),
    );
    expect(stopWatching).toBeTypeOf("function");
  });
});
