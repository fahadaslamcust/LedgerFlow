# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: lf-18.spec.ts >> XSS payload
- Location: e2e\lf-18.spec.ts:6:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByRole('row').filter({ has: getByText('<script>alert(1)</script>AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', { exact: true }) })
Expected: 1
Received: 0
Timeout:  5000ms

Call log:
  - Expect "toHaveCount" getByRole('row').filter({ has: getByText('<script>alert(1)</script>AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', { exact: true }) }) with timeout 5000ms
  - waiting for getByRole('row').filter({ has: getByText('<script>alert(1)</script>AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', { exact: true }) })
    14 × locator resolved to 0 elements
       - unexpected value "0"

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - main [ref=e2]:
    - generic [ref=e3]:
      - generic [ref=e4]:
        - heading "Expenses" [level=1] [ref=e5]
        - paragraph [ref=e6]: Track submissions, approvals, and reimbursements.
      - generic [ref=e7]:
        - button "Log out" [ref=e8]
        - button "Import CSV" [ref=e9]
        - button "New expense" [ref=e10]
    - region "Key figures" [ref=e11]:
      - generic [ref=e12]:
        - paragraph [ref=e13]: Total pending approval
        - paragraph [ref=e14]: $0.00
        - paragraph [ref=e15]: USD equivalent
      - generic [ref=e16]:
        - paragraph [ref=e17]: Approved, awaiting reimbursement
        - paragraph [ref=e18]: $0.00
        - paragraph [ref=e19]: USD equivalent
      - generic [ref=e20]:
        - paragraph [ref=e21]: Total reimbursed
        - paragraph [ref=e22]: $0.00
        - paragraph [ref=e23]: USD equivalent
      - generic [ref=e24]:
        - paragraph [ref=e25]: My drafts
        - paragraph [ref=e26]: "1"
        - paragraph [ref=e27]: Expenses not yet submitted
    - region "Filters" [ref=e28]:
      - generic [ref=e29]:
        - generic [ref=e30]:
          - generic [ref=e31]: Search vendor / description
          - textbox "Search vendor / description" [ref=e32]:
            - /placeholder: Search vendor or description…
        - generic [ref=e33]:
          - generic [ref=e34]: Category
          - combobox "Category" [ref=e35]:
            - option "All categories" [selected]
            - option "Travel"
            - option "Meals"
            - option "Software"
            - option "Equipment"
            - option "Office"
            - option "Other"
        - generic [ref=e36]:
          - generic [ref=e37]: Currency
          - combobox "Currency" [ref=e38]:
            - option "All currencies" [selected]
            - option "USD"
            - option "EUR"
            - option "GBP"
        - generic [ref=e39]:
          - generic [ref=e40]: Date from
          - textbox "Date from" [ref=e41]
        - generic [ref=e42]:
          - generic [ref=e43]: Date to
          - textbox "Date to" [ref=e44]
        - button "Reset filters" [ref=e45]
      - group "Filter by status" [ref=e46]:
        - button "All" [ref=e47]
        - button "Draft" [pressed] [ref=e48]
        - button "Pending approval" [ref=e49]
        - button "Approved" [ref=e50]
        - button "Rejected" [ref=e51]
        - button "Reimbursed" [ref=e52]
    - generic [ref=e53]:
      - table "Expenses matching the current filters" [ref=e55]:
        - caption [ref=e56]: Expenses matching the current filters
        - rowgroup [ref=e57]:
          - row [ref=e58]:
            - columnheader "Date" [ref=e59]
            - columnheader "Vendor" [ref=e60]
            - columnheader "Category" [ref=e61]
            - columnheader "Amount" [ref=e62]
            - columnheader "USD equivalent" [ref=e63]
            - columnheader "Status" [ref=e64]
            - columnheader "Actions" [ref=e65]
        - rowgroup [ref=e66]:
          - row [ref=e67]:
            - cell "Jul 16, 2026" [ref=e68]
            - cell [ref=e69]:
              - paragraph [ref=e70]: Daftar
              - paragraph [ref=e71]: Five tissue boxes
            - cell "Office" [ref=e72]
            - cell "$32.00" [ref=e74]
            - cell "$32.00" [ref=e75]
            - cell "Draft" [ref=e76]
            - cell [ref=e78]:
              - generic [ref=e79]:
                - button "View" [ref=e80]
                - button "Edit" [ref=e81]
                - button "Submit" [ref=e82]
                - button "Delete" [ref=e83]
      - generic [ref=e84]:
        - paragraph [ref=e85]: Showing 1–1 of 1
        - generic [ref=e86]:
          - button "Previous" [disabled] [ref=e87]
          - generic [ref=e88]: Page 1 of 1
          - button "Next" [disabled] [ref=e89]
    - dialog "Edit expense" [ref=e90]:
      - generic [ref=e91]:
        - generic [ref=e92]:
          - heading "Edit expense" [level=2] [ref=e93]
          - button "Close" [ref=e94]: ✕
        - generic [ref=e95]:
          - generic [ref=e96]:
            - generic [ref=e97]:
              - text: Amount
              - textbox "Amount" [ref=e98]:
                - /placeholder: "0.00"
                - text: "32.00"
            - generic [ref=e99]:
              - text: Currency
              - combobox "Currency" [ref=e100]:
                - option "USD" [selected]
                - option "EUR"
                - option "GBP"
          - paragraph [ref=e101]: "USD equivalent: $32.00"
          - generic [ref=e102]:
            - text: Date
            - textbox "Date" [ref=e103]: 2026-07-16
          - generic [ref=e104]:
            - text: Category
            - combobox "Category" [ref=e105]:
              - option "TRAVEL"
              - option "MEALS"
              - option "SOFTWARE"
              - option "EQUIPMENT"
              - option "OFFICE" [selected]
              - option "OTHER"
          - generic [ref=e106]:
            - text: Vendor
            - textbox "Vendor" [ref=e107]: <script>alert(1)</script>AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA
          - generic [ref=e108]:
            - text: Description
            - textbox "Description" [ref=e109]: Five tissue boxes
          - alert [ref=e110]: vendor must be at most 100 characters
        - button "Save draft" [active] [ref=e112]
  - generic [ref=e115]:
    - generic [ref=e116]: Drag to move the badge to another corner. To move it with a keyboard, open Preferences and choose Position.
    - button "Open Next.js Dev Tools" [ref=e119]
  - alert [ref=e123]: Expenses
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | 
  3  | const SCRIPT = "<script>alert(1)</script>";
  4  | const VENDOR = SCRIPT + "A".repeat(80); 
  5  | 
  6  | test("XSS payload", async ({ page }) => {
  7  |   const alerts: string[] = [];
  8  |   page.on("dialog", async (dialog) => {
  9  |     alerts.push(dialog.message());
  10 |     await dialog.dismiss();
  11 |   });
  12 | 
  13 |   await page.goto("/login");
  14 |   await page.getByLabel("Email").fill("ali.employee@acme.io");
  15 |   await page.getByRole("button", { name: "Sign in" }).click();
  16 |   await expect(page).toHaveURL(/\/expenses/);
  17 | 
  18 |   const list = await (
  19 |     await page.request.get("/api/expenses?status=DRAFT&limit=4&sortBy=expenseDate&sortOrder=desc")
  20 |   ).json();
  21 |   const draft = list.data[0];
  22 |   test.skip(!draft, "no draft expense to edit");
  23 | 
  24 |   await page
  25 |     .getByRole("group", { name: "Filter by status" })
  26 |     .getByRole("button", { name: "Draft" })
  27 |     .click();
  28 |   const row = page.locator("tbody tr").first();
  29 |   await expect(row.locator("td").nth(1).locator("p").first()).toHaveText(draft.vendor);
  30 |   await row.getByRole("button", { name: "Edit" }).click();
  31 | 
  32 |   const drawer = page.getByRole("dialog", { name: "Edit expense" });
  33 |   await drawer.getByLabel("Vendor").fill(VENDOR);
  34 |   await drawer.getByRole("button", { name: "Save draft" }).click();
  35 | //   await expect(drawer).toBeHidden();
  36 | 
  37 |   const saved = page.getByRole("row").filter({ has: page.getByText(VENDOR, { exact: true }) });
> 38 |   await expect(saved).toHaveCount(1);
     |                       ^ Error: expect(locator).toHaveCount(expected) failed
  39 |   await expect(saved.locator("td").nth(1).locator("p").first()).toHaveText(VENDOR);
  40 | 
  41 |   expect(alerts).toEqual([]);
  42 |   await expect(page.locator("script", { hasText: "alert(1)" })).toHaveCount(0);
  43 | });
  44 | 
```