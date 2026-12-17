import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

async function openComponent(page, component, options = "") {
  const fixturePath = resolve(
    process.cwd(),
    "tests/fixtures/component-form-harness.html",
  );
  await page.goto(
    `/@fs${fixturePath}?form=${component}${options}`,
  );
}

test("NoCollection renders the welcome content with an accessible name", async ({
  page,
}) => {
  await openComponent(page, "welcome");
  const welcome = page.getByRole("region", {
    name: "Start mapping the points",
  });
  await expect(welcome).toBeVisible();
  await expect(
    welcome.getByText(
      "Create a collection to start recording GPS locations and organising your field points.",
    ),
  ).toBeVisible();
  await expect(
    welcome.getByRole("button", { name: "+ Create your first collection" }),
  ).toBeVisible();
});

test("NoCollection forwards the create action", async ({ page }) => {
  await openComponent(page, "welcome");
  await page
    .getByRole("button", { name: "+ Create your first collection" })
    .click();
  await expect(page.getByTestId("callback-result")).toHaveText(
    "create-collection",
  );
});

test("create form starts with an empty required name field", async ({
  page,
}) => {
  await openComponent(page, "create");
  await expect(
    page.getByRole("heading", { name: "Start a new collection", level: 3 }),
  ).toBeVisible();
  await expect(page.getByLabel("Collection name")).toHaveValue("");
  await expect(page.getByLabel("Collection name")).toHaveAttribute(
    "required",
    "",
  );
});

test("create form uses first-time wording when there are no existing collections", async ({
  page,
}) => {
  await openComponent(page, "create", "&first=true");
  await expect(
    page.getByRole("heading", {
      name: "Create your first collection",
      level: 3,
    }),
  ).toBeVisible();
});

test("create form submits the entered name through its callback", async ({
  page,
}) => {
  await openComponent(page, "create");
  await page.getByLabel("Collection name").fill("North Plantation");
  await page.getByRole("button", { name: "Create collection" }).click();
  await expect(page.getByTestId("callback-result")).toHaveText(
    "submitted:North Plantation",
  );
});

test("create form displays and clears an error when the input changes", async ({
  page,
}) => {
  await openComponent(page, "create");
  await expect(page.getByRole("alert")).toHaveText(
    "A collection with this name already exists.",
  );
  await page.getByLabel("Collection name").fill("New Plantation");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("create form disables submission and cancellation while saving", async ({
  page,
}) => {
  await openComponent(page, "create", "&saving=true");
  await expect(page.getByRole("button", { name: "Creating…" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
});

test("create form invokes its cancel callback", async ({ page }) => {
  await openComponent(page, "create");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("callback-result")).toHaveText("cancelled");
});

test("rename form starts with the existing collection name", async ({
  page,
}) => {
  await openComponent(page, "rename");
  await expect(page.getByLabel("New collection name")).toHaveValue(
    "Existing Plantation",
  );
});

test("rename form submits the updated name through its callback", async ({
  page,
}) => {
  await openComponent(page, "rename");
  await page.getByLabel("New collection name").fill("West Plantation");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByTestId("callback-result")).toHaveText(
    "submitted:West Plantation",
  );
});

test("rename form displays and clears an error when the input changes", async ({
  page,
}) => {
  await openComponent(page, "rename");
  await expect(page.getByRole("alert")).toHaveText(
    "A collection with this name already exists.",
  );
  await page.getByLabel("New collection name").fill("West Plantation");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("rename form disables saving and cancellation while saving", async ({
  page,
}) => {
  await openComponent(page, "rename", "&saving=true");
  await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
});

test("rename form invokes its cancel callback", async ({ page }) => {
  await openComponent(page, "rename");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("callback-result")).toHaveText("cancelled");
});
