import { test, expect } from "@playwright/test";

test("Oversized file upload", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ali.employee@acme.io");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/expenses/);

  await page.getByRole("button", { name: "New expense" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();

  await drawer.locator('input[type="file"]').setInputFiles({
    name: "big.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(6 * 1024 * 1024),
  });

  await expect(drawer.getByRole("alert")).toHaveText("The file is larger than 5 MB.");
});
