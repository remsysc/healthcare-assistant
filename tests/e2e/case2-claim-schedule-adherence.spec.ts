import { expect, test } from "@playwright/test";
import { attachErrorGuards, loginViaUi } from "./helpers";

function currentManilaHhMm(): string {
  const manila = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const hh = String(manila.getUTCHours()).padStart(2, "0");
  const mm = String(manila.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

test("Case 2: Citizen registers, claims walk-in record, receives reminder dispatch, and logs dose TAKEN", async ({
  page,
}) => {
  const guards = attachErrorGuards(page);

  await loginViaUi(page, "bhw@barangay-health.local", "HealthCare123!", "/bhw");
  await page.getByLabel("Full name").fill("Walk-In Claimable");
  await page.getByLabel("Birth date").fill("1968-03-10");
  await page.getByRole("button", { name: "Register walk-in & issue claim code" }).click();

  const claimHeading = page.getByRole("heading", {
    name: "One-time walk-in claim code issued",
  });
  await expect(claimHeading).toBeVisible();
  const claimSection = page.locator("section", { has: claimHeading });
  const sectionText = (await claimSection.textContent()) ?? "";
  const patientCodeMatch = /BHC-\d{4}-\d{4}/.exec(sectionText);
  const claimCodeText = (await claimSection.locator("code").textContent()) ?? "";
  expect(patientCodeMatch?.[0]).toBeTruthy();
  expect(claimCodeText.trim()).toMatch(/^[A-Z0-9]{8}$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  const uniqueEmail = `citizen-${Date.now()}@e2e.local`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Walk-In Claimable");
  await page.getByLabel("Email address").fill(uniqueEmail);
  await page.getByLabel("Password (8+ characters)").fill("StrongPass123!");
  await page
    .getByLabel(
      "Create my basic patient profile now (uncheck if claiming a BHW walk-in code later)"
    )
    .uncheck();
  await page.getByRole("button", { name: "Create resident account" }).click();
  await page.waitForURL("**/citizen");

  await page.getByLabel("Patient code").fill(patientCodeMatch?.[0] ?? "");
  await page.getByLabel("8-character claim code").fill(claimCodeText.trim());
  await page.getByRole("button", { name: "Claim patient record" }).click();
  await expect(page.getByText(patientCodeMatch?.[0] ?? "")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await loginViaUi(page, "doctor@barangay-health.local", "HealthCare123!", "/professional");
  const patientSelect = page.locator("#consult-patient");
  const juanOption = await patientSelect
    .locator("option", { hasText: "BHC-2026-0001" })
    .getAttribute("value");
  await patientSelect.selectOption(juanOption as string);

  const dueHhMm = currentManilaHhMm();
  await page.getByPlaceholder("Chief complaint").fill("Routine check");
  await page.getByPlaceholder("Diagnosis").fill("Stable BP");
  await page.getByPlaceholder("Clinical notes").fill("Continue medication");
  await page.getByPlaceholder("Medication").first().fill("E2E-Vitamin-C");
  await page.getByPlaceholder("Dosage (e.g. 5mg)").first().fill("500mg");
  await page.getByPlaceholder("Times (08:00,20:00)").first().fill(dueHhMm);
  await page.getByRole("button", { name: "Save consultation" }).click();
  await expect(page.getByText(/Consultation saved and prescription/)).toBeVisible();

  const cronSecret = process.env.INTERNAL_CRON_SECRET ?? "e2e-cron-secret";
  const dispatchRes = await page.request.post("/api/internal/reminders/dispatch", {
    headers: { "x-internal-secret": cronSecret },
  });
  expect(dispatchRes.status()).toBe(200);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await loginViaUi(page, "citizen@barangay-health.local", "HealthCare123!", "/citizen");
  await expect(page.getByText("E2E-Vitamin-C").first()).toBeVisible();

  const takenButton = page.getByRole("button", { name: "Taken" }).first();
  await expect(takenButton).toBeVisible();
  await takenButton.click();
  await expect(page.getByText("Dose marked TAKEN.")).toBeVisible();

  guards.assertClean();
});
