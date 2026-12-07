import { expect, test } from "@playwright/test";
import { attachErrorGuards, loginViaUi } from "./helpers";

test("Case 5: Admin inspects health, creates user, changes role, filters audit logs, and deactivates user", async ({
  page,
}) => {
  const guards = attachErrorGuards(page);

  await loginViaUi(page, "admin@barangay-health.local", "HealthCare123!", "/admin");
  await expect(
    page.getByRole("heading", { name: "System operations health" })
  ).toBeVisible();

  const staffEmail = `staff-${Date.now()}@e2e.local`;
  const usersSection = page.locator("#users");
  await usersSection.getByPlaceholder("Email").fill(staffEmail);
  await usersSection.getByPlaceholder("Full name").fill("E2E Staff Member");
  await usersSection.getByPlaceholder("Password (min 8)").fill("StaffPass123!");
  await usersSection.getByRole("button", { name: "Create user" }).click();
  await expect(page.getByText(`Created user ${staffEmail}`)).toBeVisible();

  await page
    .getByLabel(`Role for ${staffEmail}`)
    .selectOption("PROFESSIONAL");
  await expect(page.getByText("User account updated.")).toBeVisible();

  const userRow = usersSection
    .locator("div.flex.flex-wrap", { hasText: staffEmail })
    .first();
  await userRow.getByRole("button", { name: "Deactivate" }).click();
  await expect(page.getByText("User account updated.")).toBeVisible();

  const auditSection = page.locator("#audit");
  await auditSection
    .getByPlaceholder("Filter action (e.g. PATIENT_RECORD_VIEWED)")
    .fill("ADMIN_USER_DEACTIVATED");
  await expect(auditSection.getByText("ADMIN_USER_DEACTIVATED").first()).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  await page.getByLabel("Email").fill(staffEmail);
  await page.getByLabel("Password").fill("StaffPass123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/Invalid email or password|deactivated/i)).toBeVisible();

  guards.assertClean();
});
