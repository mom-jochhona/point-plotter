import { describe, it } from "vitest";

describe("point naming", () => {
  it.todo("names the first point P1");
  it.todo("increments the default name for each newly added point");
  it.todo("allows any point to be renamed");
  it.todo("uses the renamed latest point as the basis for the next name");
  it.todo("continues R2-1 as R2-2 when the latest point is renamed to R2-1");
  it.todo("continues R3-1 as R3-2 when the latest point is renamed to R3-1");
  it.todo("uses the previous remaining point as the naming basis when the latest point is deleted");
  it.todo("does not change the active naming sequence when an older point is renamed");
  it.todo("preserves existing names when another point is renamed");
  it.todo("retains a renamed point name in subsequent point listings and exports");
});
