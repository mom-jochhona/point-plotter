import { describe, expect, it, vi } from "vitest";
import { getCurrentPosition } from "./location.js";

describe("getCurrentPosition", () => {
  it("requests the current position when explicitly called", async () => {
    const position = {
      coords: { latitude: 23.8103, longitude: 90.4125 },
    };
    const geolocation = {
      getCurrentPosition: vi.fn((success) => success(position)),
    };

    await getCurrentPosition({ geolocation });

    expect(geolocation.getCurrentPosition).toHaveBeenCalledOnce();
    expect(geolocation.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
    );
  });

  it("returns the latitude and longitude from the current position", async () => {
    const geolocation = {
      getCurrentPosition: vi.fn((success) =>
        success({
          coords: { latitude: 23.8103, longitude: 90.4125 },
        }),
      ),
    };

    await expect(getCurrentPosition({ geolocation })).resolves.toEqual({
      latitude: 23.8103,
      longitude: 90.4125,
    });
  });

  it("rejects when location permission is denied", async () => {
    const error = Object.assign(new Error("Permission denied"), { code: 1 });
    const geolocation = {
      getCurrentPosition: vi.fn((_, failure) => failure(error)),
    };

    await expect(getCurrentPosition({ geolocation })).rejects.toBe(error);
  });

  it("rejects when the position is unavailable", async () => {
    const error = Object.assign(new Error("Position unavailable"), {
      code: 2,
    });
    const geolocation = {
      getCurrentPosition: vi.fn((_, failure) => failure(error)),
    };

    await expect(getCurrentPosition({ geolocation })).rejects.toBe(error);
  });

  it("rejects when the location request fails", async () => {
    const error = Object.assign(new Error("Location request timed out"), {
      code: 3,
    });
    const geolocation = {
      getCurrentPosition: vi.fn((_, failure) => failure(error)),
    };

    await expect(getCurrentPosition({ geolocation })).rejects.toBe(error);
  });

  it("rejects when geolocation is unavailable in the environment", async () => {
    await expect(getCurrentPosition({ geolocation: undefined })).rejects.toThrow(
      "Geolocation is not available",
    );
  });

  it("does not use continuous position watching", async () => {
    const geolocation = {
      getCurrentPosition: vi.fn((success) =>
        success({
          coords: { latitude: 23.8103, longitude: 90.4125 },
        }),
      ),
      watchPosition: vi.fn(),
    };

    await getCurrentPosition({ geolocation });

    expect(geolocation.watchPosition).not.toHaveBeenCalled();
  });
});
