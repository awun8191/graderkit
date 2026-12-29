import { expect, test, type Page } from "@playwright/test";

const passphrase = process.env.E2E_VAULT_PASSPHRASE ?? "correct horse battery staple";
const keyValue = "sk-mock-e2e-00001234";
const keyLabel = `E2E Fake OpenAI ${Date.now()}`;

async function ensureUnlocked(page: Page) {
  const sidebar = page.locator("aside");
  const statusLabel = sidebar.getByText(/^(NOT SET|LOCKED|UNLOCKED)$/);
  await expect(statusLabel).toBeVisible();
  const status = (await statusLabel.innerText()).toUpperCase();

  if (status === "NOT SET") {
    await page.getByRole("button", { name: "Set up the vault" }).click();
    const dialog = page.locator("dialog");
    await expect(dialog.getByRole("heading", { name: "Set up the vault" })).toBeVisible();
    await dialog.locator("#vault-passphrase").fill(passphrase);
    await dialog.locator("#vault-confirm").fill(passphrase);
    await dialog.getByRole("button", { name: "Set up vault" }).click();
    await expect(dialog).toBeHidden();
    await expect(sidebar.getByText(/^UNLOCKED$/)).toBeVisible();
    return;
  }

  if (status === "LOCKED") {
    await page.getByRole("button", { name: "Unlock the vault" }).click();
    const dialog = page.locator("dialog");
    await expect(dialog.getByRole("heading", { name: "Unlock the vault" })).toBeVisible();
    await dialog.locator("#unlock-passphrase").fill(passphrase);
    await dialog.getByRole("button", { name: "Unlock", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(sidebar.getByText(/^UNLOCKED$/)).toBeVisible();
  }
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

  // Test the key and expect the provider to list the two fake models.
  await page.getByRole("button", { name: `Actions for ${keyLabel}` }).click();
  await page.getByRole("menuitem", { name: "Test" }).click();
  await expect(row.getByText(/^OK \/ 2 MODELS \/ \d+ MS$/)).toBeVisible();

  // The key must stay reachable in the mobile card at both narrow widths.
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const mobileCard = page.locator("article", { hasText: keyLabel });
    await expect(mobileCard).toBeVisible();
    await mobileCard.getByRole("button", { name: `Actions for ${keyLabel}` }).click();
    await expect(page.getByRole("menuitem", { name: "Test" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Delete" })).toBeVisible();
    if (width === 390) {
      await page.getByRole("menuitem", { name: "Test" }).click();
      await expect(mobileCard.getByText(/^OK \/ 2 MODELS \/ \d+ MS$/)).toBeVisible();
    } else {
      await page.keyboard.press("Escape");
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // Read the models from the same key in the model browser.
  await page.locator("#browser-key").selectOption({ label: `OpenAI / ${keyLabel}` });
  const modelTable = page.locator("table");
  await expect(modelTable.getByText("mock-grader", { exact: true })).toBeVisible();
  await expect(modelTable.getByText("Mock Grader", { exact: true })).toBeVisible();
  await expect(modelTable.getByText("Mock Grader Mini", { exact: true })).toBeVisible();

  // Lock the vault and check that the key controls are replaced by the notice.
  await page.getByRole("button", { name: "Vault actions" }).click();
  await page.getByRole("menuitem", { name: "Lock vault" }).click();
  const sidebar = page.locator("aside");
  await expect(sidebar.getByText(/^LOCKED$/)).toBeVisible();
  await expect(page.getByText("The vault is locked.").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add key" })).toHaveCount(0);
  await expect(page.getByText("mock-grader", { exact: true })).toHaveCount(0);

  // Unlock the vault again from the keyboard and check that focus starts in the passphrase field.
  const unlockButton = page.getByRole("button", { name: "Unlock the vault" });
  await unlockButton.focus();
  await page.keyboard.press("Enter");
  const unlockDialog = page.locator("dialog");
  await expect(unlockDialog.getByRole("heading", { name: "Unlock the vault" })).toBeVisible();
  await expect(unlockDialog.locator("#unlock-passphrase")).toBeFocused();
  await unlockDialog.locator("#unlock-passphrase").fill(passphrase);
  await unlockDialog.getByRole("button", { name: "Unlock", exact: true }).click();
  await expect(unlockDialog).toBeHidden();
  await expect(sidebar.getByText(/^UNLOCKED$/)).toBeVisible();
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
