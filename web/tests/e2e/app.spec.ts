import { expect, test } from '@playwright/test';

test.describe('MiniShell Web App', () => {
  test('navigates across pages and renders overview hero', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Explore how a shell works.' })).toBeVisible();

    await page.getByRole('button', { name: 'Open Playground' }).click();
    await expect(page.getByRole('heading', { name: 'Interactive Playground' })).toBeVisible();

    await page.getByRole('link', { name: 'Architecture' }).first().click();
    await expect(page.getByRole('heading', { name: 'Architecture' })).toBeVisible();
    await page.getByRole('button', { name: /Parser/i }).click();
    await expect(page.getByText('native/src/parser.cpp')).toBeVisible();

    await page.getByRole('link', { name: 'Docs' }).first().click();
    await expect(page.getByRole('heading', { name: 'Documentation' })).toBeVisible();

    await page.getByRole('link', { name: 'Case Study' }).first().click();
    await expect(page.getByRole('heading', { name: /Designing MiniShell/i })).toBeVisible();
  });

  test('playground runs commands, examples, and resets session', async ({ page }) => {
    await page.goto('/playground');
    const input = page.locator('#playground-command-input');
    await input.fill('export NAME=Gunjan; echo "Hello $NAME"');
    await input.press('Enter');

    await expect(page.getByText('Command Explanation')).toBeVisible();
    await expect(page.getByText('Educational Process Tree')).toBeVisible();
    await expect(page.getByText('exit 0')).toBeVisible();

    // Trigger an example command
    await page.getByRole('button', { name: /3-stage deduplication/i }).click();
    await expect(page.getByText('Multi-stage pipeline')).toBeVisible();

    // Keyboard help toggle
    await page.getByRole('button', { name: /Keys/i }).click();
    await expect(page.getByText('Keyboard shortcuts')).toBeVisible();

    // Reset session
    await page.getByRole('button', { name: /Reset session/i }).click();
    await expect(page.getByText(/Execute a command or pick an example/i)).toBeVisible();
  });

  test('responsive layouts have no horizontal overflow', async ({ page }) => {
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Overflow detected on / at ${width}px`).toBe(false);

      await page.goto('/playground');
      const pgOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(pgOverflow, `Overflow detected on /playground at ${width}px`).toBe(false);
    }
  });
});
