import { expect, test } from "@playwright/test";
import { attachErrorGuards, loginViaUi } from "./helpers";

test("Case 6: BHW manages clinic stock and Admin manages weekly advisories reflected on /", async ({
  page,
}) => {
  const guards = attachErrorGuards(page);

  await loginViaUi(page, "bhw@barangay-health.local", "HealthCare123!", "/bhw");

  const stockSection = page.locator("#stock-manager");
  await expect(stockSection).toBeVisible();
  await stockSection.getByPlaceholder("Medicine or vaccine name").fill("Cetirizine 10mg");
  await stockSection
    .getByPlaceholder("Allocation detail (e.g. Hypertension • 30-day supply)")
    .fill("Allergy relief • Walk-in");
  await stockSection
    .getByPlaceholder("Optional status note (e.g. Restocking Thu)")
    .fill("New arrival");
  await stockSection.getByRole("button", { name: "Add stock item" }).click();
  await expect(stockSection.getByText('Saved stock item "Cetirizine 10mg".')).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("Cetirizine 10mg")).toBeVisible();
  await expect(page.getByText("New arrival")).toBeVisible();

  await page.goto("/bhw");
  await page.getByRole("button", { name: "Delete Cetirizine 10mg" }).click();
  await expect(stockSection.getByText('Removed "Cetirizine 10mg".')).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await loginViaUi(page, "admin@barangay-health.local", "HealthCare123!", "/admin");

  const advisorySection = page.locator("#advisory-manager");
  await expect(advisorySection).toBeVisible();
  await advisorySection.getByPlaceholder("Advisory headline").fill("Saturday Dental Mission");
  await advisorySection
    .getByPlaceholder("Schedule, location, and instructions for residents")
    .fill("Saturday 8:00 AM to 12:00 PM at Barangay San Isidro covered court.");
  await advisorySection.getByRole("button", { name: "Post advisory" }).click();
  await expect(
    advisorySection.getByText('Saved advisory "Saturday Dental Mission".')
  ).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("Saturday Dental Mission")).toBeVisible();

  await page.goto("/admin");
  await page.getByRole("button", { name: "Delete Saturday Dental Mission" }).click();
  await expect(
    advisorySection.getByText('Removed "Saturday Dental Mission".')
  ).toBeVisible();

  guards.assertClean();
});
