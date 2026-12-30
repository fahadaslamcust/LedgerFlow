import { test, expect, type Locator, type Page } from "@playwright/test";

const EMPLOYEE_EMAIL = "ali.employee@acme.io";
const STALE_EDIT_MESSAGE ="Only DRAFT expenses can be edited. Please refresh this page";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMPLOYEE_EMAIL);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/expenses/);
  await expect(page.getByRole("heading", { name: "Expenses" })).toBeVisible();
}

async function findExpenseRow(page: Page, vendor: string): Promise<Locator> {
  await page.getByLabel("Search vendor / description").fill(vendor);
  const row = page.getByRole("row").filter({ hasText: vendor });
  return row;
}

test("Stale edit after submission", async ({ context, page: tabA }) => {
  const vendor = `Stale Edit ${Date.now()}`;
  const editedVendor = `${vendor} (edited)`;
  await signIn(tabA);
  await tabA.getByRole("button", { name: "New expense" }).click();
  const createDrawer = tabA.getByRole("dialog", { name: "New expense" });
  await expect(createDrawer).toBeVisible();
  await createDrawer.getByLabel("Amount").fill("12.34");
  await createDrawer.getByLabel("Vendor").fill(vendor);
  await createDrawer
    .getByLabel("Description")
    .fill("Draft created for the stale edit scenario");
  await createDrawer.getByRole("button", { name: "Save draft" }).click();
  await expect(createDrawer).toBeHidden();
  const rowA = await findExpenseRow(tabA, vendor);
  await rowA.getByRole("button", { name: "Edit" }).click();
  const editDrawer = tabA.getByRole("dialog", { name: "Edit expense" });
  await expect(editDrawer).toBeVisible();
  const tabB = await context.newPage();
  await tabB.goto("/expenses");
  const rowB = await findExpenseRow(tabB, vendor);
  await rowB.getByRole("button", { name: "Submit" }).click();
  await expect(rowB.getByText("Pending approval")).toBeVisible();
  await editDrawer.getByLabel("Vendor").fill(editedVendor);
  const patchResponse = tabA.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      /\/api\/expenses\/\d+$/.test(new URL(response.url()).pathname)
  );
  await editDrawer.getByRole("button", { name: "Save draft" }).click();
  const payload = await (await patchResponse).json();
  expect(payload.error.code).toBe("CONFLICT");
  await expect(editDrawer.getByRole("alert")).toHaveText(STALE_EDIT_MESSAGE);
});
