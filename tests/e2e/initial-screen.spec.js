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
    page.getByRole("heading", { name: "Start mapping the points", level: 2 }),
  ).toBeVisible();
});

test("keeps one page-level heading and a nested screen heading", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Point Plotter",
  );
  await expect(
    page.getByRole("heading", { name: "Start mapping the points", level: 2 }),
  ).toBeVisible();
});

test("shows the first-time welcome screen when no collections exist", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Start mapping the points", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "+ Create your first collection" }),
  ).toBeVisible();
});

test("creates the first collection and selects it", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "+ Create your first collection" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Create your first collection",
      level: 3,
    }),
  ).toBeVisible();
  await page.getByLabel("Collection name").fill("Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  await expect(
    page.getByRole("heading", { name: "Your collections", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
  await expect(page.getByText("0 points")).toBeVisible();
});

test("rejects a duplicate collection name regardless of capitalisation", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "+ Create your first collection" })
    .click();
  await page.getByLabel("Collection name").fill("Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  await page.getByRole("button", { name: "+ New collection" }).click();
  await page.getByLabel("Collection name").fill("DOKHIN HAWA PLANTATION");
  await page.getByRole("button", { name: "Create collection" }).click();
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveText(
    "A collection with this name already exists.",
  );
});

test("allows switching between existing collections", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "+ Create your first collection" })
    .click();
  await page.getByLabel("Collection name").fill("Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  await page.getByRole("button", { name: "+ New collection" }).click();
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  const collectionSelect = page.getByLabel("Current collection");
  await expect(collectionSelect).toHaveValue("2");
  await collectionSelect.selectOption("1");
  await expect(collectionSelect).toHaveValue("1");
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
});

test("shows rename and delete actions in the collection action menu", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "+ Create your first collection" })
    .click();
  await page.getByLabel("Collection name").fill("Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  await page.getByRole("button", { name: "Collection actions" }).click();
  await expect(
    page.getByRole("button", { name: "Rename collection" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete collection" }),
  ).toBeVisible();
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

async function createCollection(page, name) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "+ Create your first collection" })
    .click();
  await page.getByLabel("Collection name").fill(name);
  await page.getByRole("button", { name: "Create collection" }).click();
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
  await expect(page.getByText("0 points")).toBeVisible();
});

test("rejects renaming a collection to another collection's name", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "+ New collection" }).click();
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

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
  await page.getByRole("button", { name: "+ New collection" }).click();
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Delete collection" }).click();

  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
  await expect(
    page.getByRole("heading", { name: "Your collections", level: 2 }),
  ).toBeVisible();
});

test("deleting the last collection returns to the first-time welcome screen", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Delete collection" }).click();

  await expect(
    page.getByRole("heading", { name: "Start mapping the points", level: 2 }),
  ).toBeVisible();
});

test("restores the last selected collection after reloading", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "+ New collection" }).click();
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  const collectionSelect = page.getByLabel("Current collection");
  await expect(collectionSelect).toHaveValue("2");
  await collectionSelect.selectOption("1");
  await expect(collectionSelect).toHaveValue("1");

  await page.reload();

  await expect(page.getByLabel("Current collection")).toHaveValue("1");
  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
});

test("falls back to a remaining collection when the saved selection was deleted", async ({
  page,
}) => {
  await createCollection(page, "Dokhin Hawa Plantation");
  await page.getByRole("button", { name: "+ New collection" }).click();
  await page.getByLabel("Collection name").fill("PiyalBithi Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Collection actions" }).click();
  await page.getByRole("button", { name: "Delete collection" }).click();

  await page.reload();

  await expect(
    page.getByRole("region", { name: "Selected collection" }),
  ).toContainText("Dokhin Hawa Plantation");
});
