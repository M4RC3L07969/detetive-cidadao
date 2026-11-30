import { devices, expect, test } from '@playwright/test';
import { entrar } from './util';

async function comecar(page: import('@playwright/test').Page) {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
}

test('PC: sem joystick, dica do mouse aparece', async ({ page }) => {
  await comecar(page);
  await expect(page.locator('#joy')).toBeHidden();
  await expect(page.locator('.rbtns')).toBeHidden();
  await expect(page.locator('#dicamouse')).toBeVisible();
  await page.screenshot({ path: 'testes/saida/pc.png' });
});

test.describe('celular', () => {
  const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']!;
  test.use(pixel);
  test('celular: joystick e botões aparecem, sem dica do mouse', async ({ page }) => {
    await comecar(page);
    await expect(page.locator('#joy')).toBeVisible();
    await expect(page.locator('#bjump')).toBeVisible();
    await expect(page.locator('#dicamouse')).toBeHidden();
    await page.screenshot({ path: 'testes/saida/celular.png' });
  });
});
