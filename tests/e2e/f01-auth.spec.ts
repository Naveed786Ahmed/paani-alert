import { expect, test } from "@playwright/test";

test.describe("Paani Alert public and auth guard smoke tests", () => {
  test("public landing page and citizen tracking route load without authentication", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Report Water Point Issues\. Help Keep Communities Connected\./i,
      })
    ).toBeVisible();

    await page.getByRole("link", { name: /Track Report/i }).first().click();
    await expect(page).toHaveURL(/\/track/);
    await expect(
      page.getByRole("heading", { name: /Track Your Complaint/i })
    ).toBeVisible();
  });

  test("unauthenticated visitors are redirected from manager and technician routes to login", async ({
    page,
  }) => {
    await page.goto("/manager");
    await expect(page).toHaveURL(/\/login\?next=%2Fmanager/);

    await page.goto("/manager/water-points");
    await expect(page).toHaveURL(/\/login\?next=%2Fmanager%2Fwater-points/);

    await page.goto("/technician");
    await expect(page).toHaveURL(/\/login\?next=%2Ftechnician/);
  });
});
