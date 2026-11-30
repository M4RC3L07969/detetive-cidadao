import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('começa nas Barcas e renasce perto de onde morreu, depois da contagem', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  const ini = await page.evaluate(() => { const d = (window as any).__detetive; return Math.hypot(d.heroi.position.x - d.inicioCasa.x, d.heroi.position.z - d.inicioCasa.z); });
  expect(ini).toBeLessThan(3);
  await page.screenshot({ path: 'test-results/inicio-casa.png' });
  // morre num ponto longe da casa
  const morte = await page.evaluate(() => { const d = (window as any).__detetive; d.heroi.position.set(-20, 0, 60); d.atropelar(); return { x: -20, z: 60 }; });
  await expect(page.locator('#renascer')).toBeVisible();
  await expect(page.locator('#renascer')).toBeHidden({ timeout: 6000 });
  const r = await page.evaluate(({ x, z }) => { const d = (window as any).__detetive; return { dist: Math.hypot(d.heroi.position.x - x, d.heroi.position.z - z), naPista: d.mapa.naPista(d.heroi.position.x, d.heroi.position.z) }; }, morte);
  expect(r.dist).toBeLessThan(15);
  expect(r.naPista).toBe(false);
});
