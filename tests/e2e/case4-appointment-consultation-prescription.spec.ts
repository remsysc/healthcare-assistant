import { expect, test } from "@playwright/test";
import { attachErrorGuards, loginViaUi } from "./helpers";

test("Case 4: Professional publishes slot, Citizen books, Professional completes consultation and issues prescription", async ({
  page,
}) => {
  const guards = attachErrorGuards(page);

  await loginViaUi(page, "doctor@barangay-health.local", "HealthCare123!", "/professional");

  const futureStart = new Date(Date.now() + 48 * 60 * 60 * 1000);
  futureStart.setSeconds(0, 0);
  const futureEnd = new Date(futureStart.getTime() + 30 * 60 * 1000);
  const toLocalInput = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);

  await page.locator("#slot-start").fill(toLocalInput(futureStart));
  await page.locator("#slot-end").fill(toLocalInput(futureEnd));
  await page.getByRole("button", { name: "Publish slot" }).click();
  await expect(page.getByText("Availability slot published.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await loginViaUi(page, "citizen@barangay-health.local", "HealthCare123!", "/citizen");
  const visitReason = `E2E Follow-up ${Date.now()}`;
  await page.getByPlaceholder("Reason for visit").fill(visitReason);
  await page.getByRole("button", { name: "Request appointment" }).click();
  await expect(page.getByText("Appointment requested.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await loginViaUi(page, "doctor@barangay-health.local", "HealthCare123!", "/professional");
  const apptCard = page
    .locator("div", { hasText: visitReason })
    .filter({ has: page.getByRole("button", { name: "Confirm" }) })
    .first();
  await apptCard.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Appointment marked CONFIRMED.")).toBeVisible();

  const confirmedCard = page
    .locator("div", { hasText: visitReason })
    .filter({ has: page.getByRole("button", { name: "Start consultation" }) })
    .first();
  await confirmedCard.getByRole("button", { name: "Start consultation" }).click();
  await expect(page.getByText("Appointment marked IN_PROGRESS.")).toBeVisible();

  const apptSelect = page.locator("#consult-appt");
  const optionValue = await apptSelect
    .locator("option", { hasText: visitReason })
    .getAttribute("value");
  await apptSelect.selectOption(optionValue as string);

  await page.getByPlaceholder("Chief complaint").fill("Mild dizziness");
  await page.getByPlaceholder("Diagnosis").fill("Controlled hypertension");
  await page.getByPlaceholder("Clinical notes").fill("Continue maintenance");
  await page.getByPlaceholder("Medication").first().fill("E2E-Atorvastatin");
  await page.getByPlaceholder("Dosage (e.g. 5mg)").first().fill("20mg");
  await page.getByPlaceholder("Times (08:00,20:00)").first().fill("20:00");
  await page.getByRole("button", { name: "Save consultation" }).click();
  await expect(page.getByText(/Consultation saved and prescription/)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await loginViaUi(page, "citizen@barangay-health.local", "HealthCare123!", "/citizen");
  await expect(page.getByText("E2E-Atorvastatin").first()).toBeVisible();

  guards.assertClean();
});
