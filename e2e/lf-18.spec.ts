import { test, expect } from "@playwright/test";

const SCRIPT = "<script>alert(1)</script>";
const VENDOR = SCRIPT + "A".repeat(80); 

test("XSS payload", async ({ page }) => {
  const alerts: string[] = [];
  page.on("dialog", async (dialog) => {
    alerts.push(dialog.message());
    await dialog.dismiss();
  });

  await page.goto("/login");
  await page.getByLabel("Email").fill("ali.employee@acme.io");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/expenses/);

  const list = await (
    await page.request.get("/api/expenses?status=DRAFT&limit=4&sortBy=expenseDate&sortOrder=desc")
  ).json();
  const draft = list.data[0];
  test.skip(!draft, "no draft expense to edit");

  await page
    .getByRole("group", { name: "Filter by status" })
    .getByRole("button", { name: "Draft" })
    .click();
  const row = page.locator("tbody tr").first();
  await expect(row.locator("td").nth(1).locator("p").first()).toHaveText(draft.vendor);
  await row.getByRole("button", { name: "Edit" }).click();

  const drawer = page.getByRole("dialog", { name: "Edit expense" });
  await drawer.getByLabel("Vendor").fill(VENDOR);
  await drawer.getByRole("button", { name: "Save draft" }).click();
  await expect(drawer).toBeHidden();

  const saved = page.getByRole("row").filter({ has: page.getByText(VENDOR, { exact: true }) });
  await expect(saved).toHaveCount(1);
  await expect(saved.locator("td").nth(1).locator("p").first()).toHaveText(VENDOR);

  expect(alerts).toEqual([]);
  await expect(page.locator("script", { hasText: "alert(1)" })).toHaveCount(0);
});
