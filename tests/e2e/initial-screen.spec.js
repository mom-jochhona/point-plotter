import { readFile } from "node:fs/promises";
import { expect, test } from "./coverage.fixture.js";

test("shows a loading indicator while collections are being retrieved", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const originalOpen = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...args) {
      const request = originalOpen.apply(this, args);
      const delayedRequest = {};
      for (const property of ["result", "error"]) {
        Object.defineProperty(delayedRequest, property, {
          get: () => request[property],
        });
      }
      Object.defineProperty(delayedRequest, "onupgradeneeded", {
        set: (handler) => {
          request.onupgradeneeded = handler;
        },
      });
      Object.defineProperty(delayedRequest, "onerror", {
        set: (handler) => {
          request.onerror = handler;
        },
      });
      Object.defineProperty(delayedRequest, "onsuccess", {
        set: (handler) => {
          request.onsuccess = () =>
            setTimeout(() => handler.call(request), 500);
        },
      });
      return delayedRequest;
    };
  });

  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Loading collections…");
  await expect(
    page.getByText("Add points to the Default collection", { exact: true }),
  ).toBeVisible();
});

test("opens directly into an automatically created default collection", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Add points to the Default collection", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Default");
  await expect(page.getByText("0 points are in this collection")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Collection actions" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("persists the default collection after reloading", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Default");
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Default");
  await expect(
    page.getByRole("button", { name: "Collection actions" }),
  ).toBeVisible();
});

test("keeps Point Plotter as the only page heading and labels the collection selector", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Point Plotter",
  );
  await expect(
    page.getByText("Add points to the Default collection", { exact: true }),
  ).toBeVisible();
});

test("creates an additional collection and selects it", async ({ page }) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await expect(page.locator("#collection-select")).toHaveValue("2");
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
});

test("rejects a duplicate collection name regardless of capitalisation", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill("DOKHIN HAWA PLANTATION");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveText(
    "A collection with this name already exists.",
  );
  await expect(
    page.getByRole("button", { name: "Collection actions" }),
  ).toHaveAttribute("aria-expanded", "true");
});

test("allows switching between existing collections", async ({ page }) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  const collectionSelect = page.locator("#collection-select");
  await expect(collectionSelect).toHaveValue("3");
  await collectionSelect.selectOption({ label: "Dokhin Hawa Plantation" });
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
});

test("allows only one collection action section to be expanded at a time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Collection actions" }).click();

  const createAction = page.getByRole("button", { name: "Create collection" });
  const renameAction = page.getByRole("button", { name: "Rename collection" });
  await createAction.click();
  await expect(page.getByLabel("Collection name")).toBeVisible();
  await expect(createAction).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "Collection actions" })).toHaveAttribute("aria-expanded", "true");

  await renameAction.click();
  await expect(page.getByLabel("New collection name")).toBeVisible();
  await expect(page.getByLabel("Collection name", { exact: true })).toHaveCount(0);
  await expect(renameAction).toHaveAttribute("aria-expanded", "true");
  await expect(createAction).toHaveAttribute("aria-expanded", "false");
});

test("closes the collection actions panel when clicking outside it", async ({ page }) => {
  await page.goto("/");
  const actionsButton = page.getByRole("button", { name: "Collection actions" });
  await actionsButton.click();
  await expect(actionsButton).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("heading", { name: "Point Plotter" }).click();
  await expect(actionsButton).toHaveAttribute("aria-expanded", "false");
});

test("closes the collection actions panel when pressing Escape", async ({ page }) => {
  await page.goto("/");
  const actionsButton = page.getByRole("button", { name: "Collection actions" });
  await actionsButton.click();
  await expect(actionsButton).toHaveAttribute("aria-expanded", "true");

  await page.keyboard.press("Escape");
  await expect(actionsButton).toHaveAttribute("aria-expanded", "false");
});

test("shows rename and delete actions in the collection action menu", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "Collection actions" }).click();
  await expect(
    page.getByRole("button", { name: "Rename collection" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete collection" }),
  ).toBeEnabled();
});

test("prevents deleting the last remaining collection", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Collection actions" }).click();
  await expect(
    page.getByRole("button", { name: "Delete collection" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Delete collection" }),
  ).toHaveAttribute("title", "At least one collection must remain.");
});

test("shows an error when collection storage cannot be opened", async ({
  page,
}) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = function () {
      const request = {
        error: new Error("Storage unavailable"),
        set onupgradeneeded(handler) {},
        set onsuccess(handler) {},
        set onerror(handler) {
          setTimeout(() => handler.call(request), 0);
        },
      };
      return request;
    };
  });

  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText("Storage unavailable");
});

async function openCreateCollection(page) {
  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Create collection" }).click();
}

async function createCollection(page, name) {
  await page.goto("/");
  await expect(
    page.getByText("Add points to the Default collection", { exact: true }),
  ).toBeVisible();
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Collection actions" }),
  ).toHaveAttribute("aria-expanded", "false");
}

test("renames the selected collection and keeps its points count", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Rename collection" }).click();
  await expect(page.getByLabel("New collection name")).toHaveValue(
    "Dokhin Hawa Plantation",
  );
  await page.getByLabel("New collection name").fill("North Plantation");
  await page.getByRole("button", { name: "Save name" }).click();

  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("North Plantation");
  await expect(page.getByText("0 points are in this collection")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Collection actions" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("rejects renaming a collection to another collection's name", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Rename collection" }).click();
  await page.getByLabel("New collection name").fill("DOKHIN HAWA PLANTATION");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveText(
    "A collection with this name already exists.",
  );
});

test("deletes the selected collection and selects a remaining collection", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Delete collection" }).click();
  await expect(page.getByText(/Delete "PiyalBithi Plantation"/)).toBeVisible();
  await page
    .getByRole("button", { name: "Delete collection", exact: true })
    .last()
    .click();

  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Default");
});

test("restores the last selected collection after reloading", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  // Wait for the asynchronous create workflow to finish selecting the new collection.
  await expect(
    page.getByRole("button", { name: "Collection actions" }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#collection-select")).toHaveValue("3");

  const collectionSelect = page.locator("#collection-select");
  await collectionSelect.selectOption({ label: "Dokhin Hawa Plantation" });

  // Wait for the selected collection ID to finish persisting before reloading.
  await expect
    .poll(() => readSetting(page, "selectedCollectionId"))
    .toBe(2);
  await page.reload();
  await expect(page.locator("#collection-select")).toBeVisible();

  // Confirm reload did not change the persisted selection before checking the UI.
  await expect
    .poll(() => readSetting(page, "selectedCollectionId"))
    .toBe(2);

  await expect(
    page.locator("#collection-select"),
  ).toHaveValue("2");
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
});

test("falls back to a remaining collection when the saved selection was deleted", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await openCreateCollection(page);
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Delete collection" }).click();
  await page.getByRole("button", { name: "Delete collection", exact: true }).last().click();
  await page.reload();

  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Default");
});

async function readSetting(page, key) {
  return page.evaluate(
    (settingKey) =>
      new Promise((resolve) => {
        const request = indexedDB.open("point-plotter");
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("settings", "readonly");
          const settingRequest = transaction
            .objectStore("settings")
            .get(settingKey);

          let value = null;
          settingRequest.onsuccess = () => {
            value = settingRequest.result?.value ?? null;
          };
          transaction.oncomplete = () => {
            database.close();
            resolve(value);
          };
          transaction.onerror = () => {
            database.close();
            resolve(null);
          };
          transaction.onabort = () => {
            database.close();
            resolve(null);
          };
        };
        request.onerror = () => resolve(null);
      }),
    key,
  );
}

test("adds the currently displayed GPS coordinates to the selected collection", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          success({
            coords: {
              latitude: 23.8103,
              longitude: 90.4125,
            },
          });
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");

  await expect(page.getByText("GPS available")).toBeVisible();
  await expect(page.getByText("Latitude: 23.810300")).toBeVisible();
  await expect(page.getByText("Longitude: 90.412500")).toBeVisible();

  await page.getByRole("button", { name: "Add point" }).click();

  await expect(page.locator(".point-feedback")).toContainText("Added P1 to Default");
  await expect(page.locator(".point-feedback")).toContainText("Latitude: 23.810300");
  await expect(page.locator(".point-feedback")).toContainText("Longitude: 90.412500");
  await expect(page.getByText("1 point is in this collection")).toBeVisible();

  await page.reload();
  await expect(page.getByText("1 point is in this collection")).toBeVisible();
});

test("adds the latest displayed GPS update and ignores repeated clicks while saving", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          success({ coords: { latitude: 23.8, longitude: 90.4 } });
          setTimeout(() => success({ coords: { latitude: 24.1, longitude: 91.2 } }), 100);
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByText("Latitude: 23.800000")).toBeVisible();
  await expect(page.getByText("Latitude: 24.100000")).toBeVisible();

  const addButton = page.getByRole("button", { name: "Add point" });
  // Dispatch both clicks synchronously so the second reaches the handler
  // while the first save is pending, independent of IndexedDB timing.
  await addButton.evaluate((button) => {
    button.click();
    button.click();
  });

  await expect(page.locator(".point-feedback")).toContainText("Added P1 to Default");
  await expect(page.locator(".point-feedback")).toContainText("Latitude: 24.100000");
  await expect(page.locator(".point-feedback")).toContainText("Longitude: 91.200000");
  await expect(page.getByText("1 point is in this collection")).toBeVisible();

  const savedPoints = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("point-plotter");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("collections", "readonly");
          const collectionRequest = transaction.objectStore("collections").getAll();
          collectionRequest.onsuccess = () => {
            const collection = collectionRequest.result.find(({ name }) => name === "Default");
            resolve(collection?.points ?? []);
          };
          collectionRequest.onerror = () => reject(collectionRequest.error);
          transaction.oncomplete = () => database.close();
        };
      }),
  );

  expect(savedPoints).toHaveLength(1);
  expect(savedPoints[0]).toMatchObject({ name: "P1", latitude: 24.1, longitude: 91.2 });
});

test("clears point feedback when switching collections", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          success({ coords: { latitude: 23.8, longitude: 90.4 } });
          return 1;
        },
        clearWatch() {},
      },
    });
  });
  await createCollection(page, "Second collection");
  await page.locator("#collection-select").selectOption({ label: "Default" });

  await page.getByRole("button", { name: "Add point" }).click();
  await expect(page.locator(".point-feedback")).toContainText("Added P1 to Default");

  await page.locator("#collection-select").selectOption({ label: "Second collection" });
  await expect(page.locator(".gps-status")).toHaveText("GPS available");
  await expect(page.getByText(/Added P1 to Default/)).toHaveCount(0);
});

test("shows a clear error when GPS permission is denied", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success, failure) {
          failure(Object.assign(new Error("Permission denied"), { code: 1 }));
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByText("Location permission was denied.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add point" })).toBeDisabled();
  await expect(page.getByText("0 points are in this collection")).toBeVisible();
});

test("reports invalid coordinates and does not add a point", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          success({ coords: { latitude: 91, longitude: 181 } });
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.locator(".gps-status")).toHaveText("The GPS reading is invalid.");
  await expect(page.getByRole("button", { name: "Add point" })).toBeDisabled();
  await expect(page.getByText("0 points are in this collection")).toBeVisible();
});

test("reports when geolocation is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success, failure) {
          failure(Object.assign(new Error("Position unavailable"), { code: 2 }));
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByText("GPS position is unavailable.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add point" })).toBeDisabled();
  await expect(page.getByText("0 points are in this collection")).toBeVisible();
});



test("shows an empty responsive point plot before points are captured", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Point visualization" })).toBeVisible();
  await expect(page.getByText("No points yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fit all" })).toBeVisible();
});

test("plots captured points, reports nearest distance, and supports point actions", async ({ page }) => {
  await page.addInitScript(() => {
    let successCallback;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          successCallback = success;
          success({ coords: { latitude: 23.8, longitude: 90.4 } });
          window.__updateGps = (latitude, longitude) =>
            successCallback({ coords: { latitude, longitude } });
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByText("Latitude: 23.800000")).toBeVisible();
  await page.getByRole("button", { name: "Add point" }).click();
  await expect(page.getByRole("button", { name: /Select P1/ })).toBeVisible();

  await page.evaluate(() => window.__updateGps(23.801, 90.4));
  await expect(page.getByText("Latitude: 23.801000")).toBeVisible();
  await page.getByRole("button", { name: "Add point" }).click();

  await expect(page.getByRole("button", { name: /Select P2/ })).toBeVisible();
  await expect(page.locator(".point-feedback")).toContainText("Nearest point: P1");
  await expect(page.locator(".point-feedback")).toContainText("111.2 m");

  await page.getByRole("button", { name: /Select P1/ }).click();
  await expect(page.getByRole("region", { name: "Selected point" })).toContainText("P1");
  await page.getByLabel("Point name").fill("Boundary A");
  await page.getByRole("button", { name: "Rename point" }).click();

  await expect(page.getByRole("button", { name: /Select Boundary A/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Selected point" })).toContainText("Boundary A");

  await page.getByRole("button", { name: "Delete point" }).click();
  await page.getByRole("button", { name: "Confirm delete Boundary A" }).click();
  await expect(page.getByRole("button", { name: /Select Boundary A/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Select P2/ })).toBeVisible();
  await expect(page.getByText("1 point is in this collection")).toBeVisible();
});


test("keeps the live GPS position at the plot centre while saved points move relative to it", async ({ page }) => {
  await page.addInitScript(() => {
    let successCallback;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          successCallback = success;
          success({ coords: { latitude: 23.8, longitude: 90.4 } });
          window.__updateGps = (latitude, longitude) =>
            successCallback({ coords: { latitude, longitude } });
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Live" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".current-position-crosshair")).toBeVisible();
  await page.getByRole("button", { name: "Add point" }).click();
  const marker = page.getByRole("button", { name: /Select P1/ });
  await expect(marker).toBeVisible();
  const initialY = await marker.locator("..").locator("circle.point-marker").getAttribute("cy");

  await page.evaluate(() => window.__updateGps(23.8001, 90.4));
  await expect(page.getByText("Latitude: 23.800100")).toBeVisible();
  await expect(page.locator(".current-position-crosshair")).toBeVisible();
  const movedY = await marker.locator("..").locator("circle.point-marker").getAttribute("cy");
  expect(movedY).not.toBe(initialY);

  await page.getByRole("button", { name: "Fit all" }).click();
  await expect(page.getByRole("button", { name: "Fit all" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".current-position-crosshair")).toHaveCount(0);
});

test("disables point capture when GPS becomes unavailable after a valid reading", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success, failure) {
          success({ coords: { latitude: 23.8, longitude: 90.4 } });
          setTimeout(() => {
            failure(Object.assign(new Error("Position unavailable"), { code: 2 }));
          }, 100);
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByText("GPS available")).toBeVisible();
  await expect(page.locator(".current-position-crosshair")).toBeVisible();

  await expect(page.locator(".gps-status")).toHaveText(
    "GPS position is unavailable.",
  );
  await expect(page.getByRole("button", { name: "Add point" })).toBeDisabled();
  await expect(page.locator(".current-position-crosshair")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fit all" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("0 points are in this collection")).toBeVisible();
});


test("exports the complete fitted collection plot regardless of the current view", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          success({ coords: { latitude: 23.8, longitude: 90.4 } });
          return 1;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Add point" }).click();
  await expect(page.getByRole("button", { name: /Select P1/ })).toBeVisible();

  let firstExport;
  for (const mode of ["Live", "Fit all"]) {
    await page.getByRole("button", { name: mode }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export SVG" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe("Default-points.svg");
    const svg = await readFile(await download.path(), "utf8");
    expect(svg).toContain('<svg');
    expect(svg).toContain("Point plot for Default");
    expect(svg).toContain(">P1</text>");
    expect(svg).toContain("plot-grid");
    expect(svg).toContain('viewBox="0 0 1000 600"');
    expect(svg).not.toContain("Zoom in");
    expect(svg).not.toContain("Export SVG");
    expect(svg).not.toContain("current-position-crosshair");
    if (firstExport) expect(svg).toBe(firstExport);
    firstExport = svg;
  }
});


test("continuous tracking is opt-in and records points at the configured distance interval", async ({ page }) => {
  await page.addInitScript(() => {
    let watchCount = 0;
    let trackingSuccess;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        watchPosition(success) {
          watchCount += 1;
          if (watchCount === 1) {
            success({ coords: { latitude: 0, longitude: 0, accuracy: 5 } });
          } else {
            trackingSuccess = success;
            window.__updateTrackingGps = (longitude, accuracy = 5) =>
              trackingSuccess({ coords: { latitude: 0, longitude, accuracy } });
          }
          return watchCount;
        },
        clearWatch() {},
      },
    });
  });

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Start tracking" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start tracking" })).toBeEnabled();
  await expect(page.getByLabel("Keep screen awake")).not.toBeChecked();
  await expect(page.getByLabel("Keep screen awake")).toBeDisabled();
  await expect(page.getByText("Tracking is off.")).toBeVisible();
  await expect(page.getByText("0 points are in this collection")).toBeVisible();

  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(page.getByText("Tracking active — keep this app in the foreground.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause tracking" })).toBeVisible();

  await page.evaluate(() => window.__updateTrackingGps(0));
  await expect(page.getByText("1 point is in this collection")).toBeVisible();

  await page.evaluate(() => window.__updateTrackingGps(0.000004));
  await expect(page.getByText("1 point is in this collection")).toBeVisible();

  await page.evaluate(() => window.__updateTrackingGps(0.000012));
  await expect(page.getByText("2 points are in this collection")).toBeVisible();

  await page.getByRole("button", { name: "Pause tracking" }).click();
  await expect(page.getByText("Tracking paused.")).toBeVisible();
  await page.getByRole("button", { name: "Resume tracking" }).click();
  await expect(page.getByRole("button", { name: "Pause tracking" })).toBeVisible();
  await page.getByRole("button", { name: "Stop tracking" }).click();
  await expect(page.getByText("Tracking is off.")).toBeVisible();
});
