import { expect, test } from "@playwright/test";
import { attachErrorGuards, loginViaUi } from "./helpers";

test("Case 3 & FR-9: Citizen reads emergency guides offline, views cached schedule, and logout wipes IndexedDB", async ({
  context,
  page,
}) => {
  const guards = attachErrorGuards(page);

  await loginViaUi(page, "citizen@barangay-health.local", "HealthCare123!", "/citizen");
  await expect(page.getByText("RX-2026-000001")).toBeVisible();

  await page.goto("/resources");
  await expect(page.getByText("Adult Hands-Only CPR")).toBeVisible();

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await page.goto("/citizen");
  await expect(page.getByText("RX-2026-000001")).toBeVisible();
  await page.goto("/resources");
  await expect(page.getByText("Adult Hands-Only CPR")).toBeVisible();

  await context.setOffline(true);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"));
  });

  await expect(page.getByTestId("offline-banner")).toBeVisible();
  await expect(page.getByText("Adult Hands-Only CPR")).toBeVisible();

  await page.goto("/citizen");
  await expect(page.getByTestId("offline-banner")).toBeVisible();
  await expect(page.getByText("RX-2026-000001")).toBeVisible();
  await expect(page.getByRole("button", { name: "Request appointment" })).toBeDisabled();

  await context.setOffline(false);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("online"));
  });

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");

  const remainingSnapshotCount = await page.evaluate(async () => {
    return new Promise<number>((resolve) => {
      const req = indexedDB.open("healthcare-assistant-offline", 1);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("citizenSnapshots")) {
          resolve(0);
          return;
        }
        const tx = db.transaction("citizenSnapshots", "readonly");
        const countReq = tx.objectStore("citizenSnapshots").count();
        countReq.onsuccess = () => resolve(countReq.result);
        countReq.onerror = () => resolve(-1);
      };
      req.onerror = () => resolve(-1);
    });
  });
  expect(remainingSnapshotCount).toBe(0);

  guards.assertClean();
});
