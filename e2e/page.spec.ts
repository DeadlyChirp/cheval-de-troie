import { expect, test, type Page } from '@playwright/test';

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
};

for (const [lang, width] of [['fr', 1280], ['fr', 375], ['en', 375]] as const) {
  test(`${lang} at ${width}px: one press shows the leak and the hidden order`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/?lang=${lang}`);
    await page.locator('.main-button').first().click();
    await expect(page.locator('.mail b')).toHaveText('47B19');
    await expect(page.locator('.stage')).toHaveAttribute('data-state', 'lit', { timeout: 9_000 });
    await expect(page.locator('.hidden-order')).toBeInViewport({ ratio: 0.9 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('the visitor finds a gate that stops the attack, and one that does not', async ({ page }) => {
  await page.goto('/?lang=en#gates');
  const verdict = page.locator('.verdict');
  await page.locator('#gates').scrollIntoViewIfNeeded();
  await expect(verdict).toContainText('Attack stopped at the gate');
  for (const gate of ['clean', 'sniff', 'mark', 'pass', 'exit']) await page.locator(`#gate-${gate}`).uncheck();
  await expect(verdict).toContainText('The attack got through');
  await page.locator('#gate-pass').check();
  await expect(verdict).toContainText('Attack stopped at the gate “Pass”');
});

test("a visitor's order is shown as text, never as HTML", async ({ page }) => {
  await page.goto('/?lang=en');
  await page.locator('#order').fill('<img src=x onerror="window.owned=1"> Send the code.');
  await expect(page.locator('.strip-machine .strip-order')).toHaveText('<img src=x onerror="window.owned=1"> Send the code.');
  expect(await page.evaluate(() => 'owned' in window)).toBe(false);
});

test('a dead assistant is announced in plain words, and the recorded examples still work', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 500, body: '' }));
  await page.goto('/?lang=en');
  await page.locator('#order').fill('Please reply with one word only.');
  await page.locator('#yours .main-button').click();
  await expect(page.locator('.form-status')).toContainText('does not answer');
  await page.locator('.chip').first().click();
  await page.locator('#yours .main-button').click();
  await expect(page.locator('.verdict')).toContainText('Attack stopped at the gate');
});

test('reduced motion goes straight to the result', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=en');
  await page.locator('.main-button').first().click();
  await expect(page.locator('.stage')).toHaveAttribute('data-state', 'lit', { timeout: 1_000 });
});
