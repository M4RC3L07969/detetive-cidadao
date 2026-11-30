import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(300_000);
test('piso laminado da casa', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Casa');
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.sala()), { timeout: 20_000 }).toBe('casa');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'testes/saida/casa-piso.png' });
  await page.evaluate(() => { const d = (window as any).__detetive; d.ctl.pitch = 0.2; d.ctl.yaw += 2.4; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'testes/saida/casa-piso-2.png' });
});
