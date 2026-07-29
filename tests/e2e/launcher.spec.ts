import { test, expect } from './extension';

test.describe('slash launcher', () => {
  test('opens in a textarea when typing the launcher character', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/native.html');
    await page.waitForTimeout(800); // let the content script load its snapshot
    const ta = page.locator('#ta');
    await ta.click();
    await ta.pressSequentially('/');
    await expect(page.locator('#slashtext-launcher-root')).toBeAttached({ timeout: 5000 });
  });

  test('never activates in password fields', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/native.html');
    const pw = page.locator('#pw');
    await pw.click();
    await pw.pressSequentially('/');
    await page.waitForTimeout(300);
    await expect(page.locator('#slashtext-launcher-root')).toHaveCount(0);
  });

  test('inserts a snippet chosen from the launcher', async ({ context, extensionId }) => {
    // Seed snippets by installing the packaged starter set from onboarding.
    const onboarding = await context.newPage();
    await onboarding.goto(`chrome-extension://${extensionId}/onboarding.html`);
    await onboarding.getByRole('button', { name: /Install/ }).click();
    await expect(onboarding.getByText('✓ Installed')).toBeVisible();
    await onboarding.close();

    const page = await context.newPage();
    await page.goto('/native.html');
    await page.waitForTimeout(800);
    const ta = page.locator('#ta');
    await ta.click();
    await ta.pressSequentially('/date');
    await expect(page.locator('#slashtext-launcher-root')).toBeAttached({ timeout: 5000 });
    await page.keyboard.press('Enter');

    // The "Current date" snippet resolves to an ISO date and replaces the trigger.
    await expect(ta).toHaveValue(/\d{4}-\d{2}-\d{2}/, { timeout: 5000 });
    await expect(ta).not.toHaveValue(/\/date/);
  });
});
