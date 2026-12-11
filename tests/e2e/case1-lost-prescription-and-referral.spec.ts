import { expect, test } from "@playwright/test";
import { attachErrorGuards, loginViaUi } from "./helpers";

test("Case 1: BHW searches lost prescription, exports PDF, verifies QR page, registers walk-in, and logs referral", async ({
  page,
}) => {
  const guards = attachErrorGuards(page);

  await loginViaUi(page, "bhw@barangay-health.local", "HealthCare123!", "/bhw");

  await page.locator("#bhw-patient-search-input").fill("BHC-2026-0001");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: /Juan Dela Cruz/ }).click();

  await expect(page.getByText("Penicillin")).toBeVisible();
  await expect(page.getByText("RX-2026-000001")).toBeVisible();

  const pdfHref = await page
    .getByRole("link", { name: "Download PDF" })
    .first()
    .getAttribute("href");
  expect(pdfHref).toMatch(/^\/api\/v1\/prescriptions\/.+\/pdf$/);

  const pdfResponse = await page.request.get(pdfHref as string);
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()["content-type"]).toBe("application/pdf");
  const pdfBytes = await pdfResponse.body();
  expect(pdfBytes.subarray(0, 5).toString("utf8")).toBe("%PDF-");

  await page.goto("/prescriptions/verify/RX-2026-000001");
  await expect(page.getByText("RX-2026-000001")).toBeVisible();
  await expect(page.getByText("ACTIVE")).toBeVisible();

  await page.goto("/bhw");
  await page.locator("#bhw-patient-search-input").fill("BHC-2026-0001");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: /Juan Dela Cruz/ }).click();

  await page
    .getByPlaceholder("Target facility (e.g. City General Hospital)")
    .fill("City General Hospital");
  await page.getByPlaceholder("Referral reason").fill("Cardiology follow-up");
  await page.getByRole("button", { name: "Log referral" }).click();
  await expect(page.getByText("Referral logged.")).toBeVisible();

  await page.getByLabel("Full name").fill("Lola Remedios");
  await page.getByLabel("Birth date").fill("1955-08-20");
  await page.getByRole("button", { name: "Register walk-in & issue claim code" }).click();
  await expect(
    page.getByRole("heading", { name: "One-time walk-in claim code issued" })
  ).toBeVisible();

  guards.assertClean();
});
