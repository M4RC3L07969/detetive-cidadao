import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(300_000);
test('loja mostra todas as categorias em tópicos', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Loja');
  await page.evaluate(() => (window as any).__detetive.menu.abrir('loja'));
  for (const t of ['Skins', 'Chapéus', 'Veículos', 'Casa', 'Rastros', 'Títulos']) await expect(page.locator('.slots button', { hasText: t })).toBeInViewport();
  await page.locator('.slots button', { hasText: 'Veículos' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'testes/saida/loja-topicos.png' });
});
