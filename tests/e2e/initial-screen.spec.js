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
  await page.getByRole("button", { name: "Add" }).click();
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
  await page.getByRole("button", { name: "Add" }).click();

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
  await page.getByRole("button", { name: "Add" }).click();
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
  await page.getByRole("button", { name: "Add" }).click();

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
  await page.getByRole("button", { name: "Add" }).click();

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
  await page.getByRole("button", { name: "Add" }).click();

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
  await page.getByRole("button", { name: "Add" }).click();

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
