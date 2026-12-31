import { test, expect } from "@playwright/test";

const inputs = [
  { name: "XSS payload", vendor: "<script>alert(1)</script>" },
  { name: "long unbroken string", vendor: "A".repeat(80) },
];

test.describe.configure({ mode: "default" });

for (const { name, vendor } of inputs) {
  test(`vendor is displayed safely: ${name}`, async ({ page }) => {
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
    await drawer.getByLabel("Vendor").fill(vendor);
    await drawer.getByRole("button", { name: "Save draft" }).click();
    await expect(drawer).toBeHidden();

    const saved = page.getByRole("row").filter({ has: page.getByText(vendor, { exact: true }) });
    await expect(saved).toHaveCount(1);
    await expect(saved.locator("td").nth(1).locator("p").first()).toHaveText(vendor);

    const fits = await page
      .getByRole("table")
      .evaluate((table) => table.scrollWidth <= table.parentElement!.clientWidth);
    expect(fits).toBe(true);

    expect(alerts).toEqual([]);
  });
}