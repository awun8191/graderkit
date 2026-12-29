import { expect, test, type Page } from "@playwright/test";

const passphrase = process.env.E2E_VAULT_PASSPHRASE ?? "correct horse battery staple";
const keyValue = "sk-test-e2e-00001234";
const keyLabel = `E2E Fake OpenAI ${Date.now()}`;

async function ensureUnlocked(page: Page) {
  const sidebar = page.locator("aside");
  const statusLabel = sidebar.getByText(
    /^Vault (checking|status unavailable|not set up|locked|unlocked)$/i,
  );
  await expect(statusLabel).toBeVisible();
  // Wait for the vault status query to settle before choosing an action.
  await expect(statusLabel).not.toHaveText(
    /^Vault (checking|status unavailable)$/i,
  );
  const status = (await statusLabel.innerText()).toLowerCase();

  if (status === "vault not set up") {
    await sidebar.getByRole("button", { name: "Set up the vault" }).click();
    const dialog = page.locator("dialog");
    await expect(dialog.getByRole("heading", { name: "Set up the vault" })).toBeVisible();
    await dialog.locator("#vault-passphrase").fill(passphrase);
    await dialog.locator("#vault-confirm").fill(passphrase);
    await dialog.getByRole("button", { name: "Set up vault" }).click();
    await expect(dialog).toBeHidden();
    await expect(sidebar.getByText(/^Vault unlocked$/i)).toBeVisible();
    return;
  }

  if (status === "vault locked") {
    await sidebar.getByRole("button", { name: "Unlock the vault" }).click();
    const dialog = page.locator("dialog");
    await expect(dialog.getByRole("heading", { name: "Unlock the vault" })).toBeVisible();
    await dialog.locator("#unlock-passphrase").fill(passphrase);
    await dialog.getByRole("button", { name: "Unlock", exact: true }).click();
    await expect(dialog).toBeHidden();
  }

  await expect(sidebar.getByText(/^Vault unlocked$/i)).toBeVisible();
}

test("vault, keys, model browser, lock and unlock work with the real API", async ({ page }) => {
  await page.goto("/settings/providers");
  await ensureUnlocked(page);

  // Add a fake OpenAI key. The API uses the fake provider base URL override.
  await page.getByRole("button", { name: "Add key" }).first().click();
  const addDialog = page.locator("dialog");
  await expect(addDialog.getByRole("heading", { name: "Add key" })).toBeVisible();
  await addDialog.locator("#key-provider").selectOption("openai");
  await addDialog.locator("#key-label").fill(keyLabel);
  await addDialog.locator("#key-value").fill(keyValue);
  await addDialog.getByRole("button", { name: "Save key" }).click();
  await expect(addDialog).toBeHidden();
  await expect(page.getByText("Key saved.")).toBeVisible();

  const row = page.locator("tr", { hasText: keyLabel });
  await expect(row).toBeVisible();
  await expect(row.getByText("1234", { exact: true })).toBeVisible();
  // The key value must never appear after save.
  await expect(page.getByText(keyValue)).toHaveCount(0);

  // The key must stay reachable in the mobile card at both narrow widths.
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const mobileCard = page.locator("article", { hasText: keyLabel });
    await expect(mobileCard).toBeVisible();
    await mobileCard.getByRole("button", { name: `Actions for ${keyLabel}` }).click();
    await expect(page.getByRole("menuitem", { name: "Test" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Delete" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitem", { name: "Test" })).toHaveCount(0);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // Read the live models from the same key in the model browser.
  await page.locator("#browser-key").selectOption({ label: `OpenAI / ${keyLabel}` });
  const modelTable = page.getByRole("table", {
    name: "Models from the selected provider key",
  });
  await expect(modelTable.getByText("test-grader", { exact: true })).toBeVisible();
  await expect(modelTable.getByText("Test Grader", { exact: true })).toBeVisible();
  await expect(modelTable.getByText("Test Grader Mini", { exact: true })).toBeVisible();
  const modelRows = modelTable.locator("tbody tr");
  await expect(modelRows.nth(0)).toContainText("Test Grader");
  await expect(modelRows.nth(1)).toContainText("Test Grader Mini");

  // Search filters the list by name and ID.
  const search = page.locator("#browser-search");
  await search.fill("mini");
  await expect(modelTable.getByText("test-grader-mini", { exact: true })).toBeVisible();
  await expect(modelTable.getByText("test-grader", { exact: true })).toHaveCount(0);
  await search.fill("missing-model");
  await expect(
    modelTable.getByText("No model matches this search."),
  ).toBeVisible();
  await search.fill("");
  await expect(modelTable.getByText("test-grader", { exact: true })).toBeVisible();

  // The refresh action asks the API to bypass its cache.
  const refreshRequest = page.waitForRequest(
    (request) =>
      request.method() === "GET" &&
      request.url().includes("/models") &&
      request.url().includes("refresh=true"),
  );
  await page.getByRole("button", { name: `Refresh models for ${keyLabel}` }).click();
  await refreshRequest;
  const refreshToast = page
    .getByRole("status")
    .filter({ hasText: "Model list refreshed." });
  await expect(refreshToast).toBeVisible();
  await refreshToast
    .getByRole("button", { name: "Dismiss notification" })
    .click();
  await expect(refreshToast).toHaveCount(0);

  // Test the key. The model list reloads after the successful test.
  const modelsAfterTest = page.waitForRequest(
    (request) =>
      request.method() === "GET" &&
      request.url().includes("/models") &&
      !request.url().includes("refresh=true"),
  );
  await page.getByRole("button", { name: `Actions for ${keyLabel}` }).click();
  await page.getByRole("menuitem", { name: "Test" }).click();
  await expect(row.getByText(/^Passed · 2 models · \d+ ms$/)).toBeVisible();
  await modelsAfterTest;
  await expect(modelTable.getByText("test-grader", { exact: true })).toBeVisible();

  // Lock the vault and check that the key controls are replaced by the notice.
  const sidebar = page.locator("aside");
  await sidebar.getByRole("button", { name: "Lock vault" }).click();
  await expect(sidebar.getByText(/^Vault locked$/i)).toBeVisible();
  await expect(page.getByText("The vault is locked.").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add key" })).toHaveCount(0);
  await expect(page.getByText("test-grader", { exact: true })).toHaveCount(0);

  // Unlock the vault again from the keyboard and check that focus starts in the passphrase field.
  const unlockButton = sidebar.getByRole("button", { name: "Unlock the vault" });
  await unlockButton.focus();
  await page.keyboard.press("Enter");
  const unlockDialog = page.locator("dialog");
  await expect(unlockDialog.getByRole("heading", { name: "Unlock the vault" })).toBeVisible();
  await expect(unlockDialog.locator("#unlock-passphrase")).toBeFocused();
  await unlockDialog.locator("#unlock-passphrase").fill(passphrase);
  await unlockDialog.getByRole("button", { name: "Unlock", exact: true }).click();
  await expect(unlockDialog).toBeHidden();
  await expect(sidebar.getByText(/^Vault unlocked$/i)).toBeVisible();
  await expect(page.locator("tr", { hasText: keyLabel })).toBeVisible();

  // Delete the key so the smoke test can run again on the same data dir.
  // Wait for the unlock toast to clear so it cannot cover the row menu.
  await expect(page.getByRole("button", { name: "Dismiss notification" })).toHaveCount(0, {
    timeout: 10_000,
  });
  await page.getByRole("button", { name: `Actions for ${keyLabel}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const deleteDialog = page.locator("dialog");
  await expect(deleteDialog.getByRole("heading", { name: "Delete key" })).toBeVisible();
  await deleteDialog.getByRole("button", { name: "Delete key" }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(page.locator("tr", { hasText: keyLabel })).toHaveCount(0);
});
