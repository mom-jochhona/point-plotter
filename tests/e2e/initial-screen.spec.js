import { expect, test } from "@playwright/test";

test("shows a loading indicator while collections are being retrieved", async ({ page }) => {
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
        set: (handler) => { request.onupgradeneeded = handler; },
      });
      Object.defineProperty(delayedRequest, "onerror", {
        set: (handler) => { request.onerror = handler; },
      });
      Object.defineProperty(delayedRequest, "onsuccess", {
        set: (handler) => {
          request.onsuccess = () => setTimeout(() => handler.call(request), 500);
        },
      });

      return delayedRequest;
    };
  });

  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Loading collections…");
  await expect(page.getByRole("heading", { name: "Start mapping the points" })).toBeVisible();
});

test("shows the first-time welcome screen when no collections exist", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Start mapping the points" })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Create your first collection" })).toBeVisible();
});

test("opens the create-collection placeholder from the welcome screen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "+ Create your first collection" }).click();

  await expect(page.getByRole("heading", { name: "Create your first collection" })).toBeVisible();
  await expect(page.getByText("Collection creation will be added in the next step.")).toBeVisible();
});

test("shows the collections screen when a collection already exists", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Start mapping the points" })
  ).toBeVisible();

  await page.evaluate(async () => {
    const request = indexedDB.open("point-plotter", 1);
    const database = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    await new Promise((resolve, reject) => {
      const transaction = database.transaction("collections", "readwrite");
      transaction.objectStore("collections").add({
        name: "Sambrahma Plantation",
        points: [],
      });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Your collections" })).toBeVisible();
  await expect(page.getByText("1 collection available.")).toBeVisible();
});

test("shows an error when collection storage cannot be opened", async ({ page }) => {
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
