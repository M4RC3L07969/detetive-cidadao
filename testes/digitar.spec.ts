import { expect, test } from '@playwright/test';

test('dá pra digitar E, M, N, G e espaço no apelido e no código da sala', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await page.locator('#nick').pressSequentially('Detetive Mega N1');
  await expect(page.locator('#nick')).toHaveValue('Detetive Mega N1');
  await page.click('[data-modo="entrar"]');
  await page.locator('#campoSala').pressSequentially('gem2');
  await expect(page.locator('#campoSala')).toHaveValue('GEM2');
});
