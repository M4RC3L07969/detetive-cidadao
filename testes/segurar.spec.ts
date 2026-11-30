import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(300_000);
test('segura com os braços e arremessa com o clipe', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Segura');
  await page.evaluate(() => {
    const d = (window as any).__detetive, o = d.wob.objetos.lista.find((x: any) => x.tipo === 'melancia');
    d.heroi.position.set(o.g.position.x + 0.8, 0, o.g.position.z); d.ctl.distancia = 4; d.olharParaCamera();
  });
  await page.waitForTimeout(1500);
  await page.keyboard.press('f');
  await expect.poll(() => page.evaluate(() => !!(window as any).__detetive.wob.objetos.segurado), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(4000);
  await page.evaluate(() => (window as any).__detetive.olharParaCamera());
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/segurar-1.png' });
  await page.keyboard.press('f');
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'testes/saida/segurar-2-arremesso.png' });
  await expect.poll(() => page.evaluate(() => !(window as any).__detetive.wob.objetos.segurado), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/segurar-3-depois.png' });
  expect(erros).toEqual([]);
});
