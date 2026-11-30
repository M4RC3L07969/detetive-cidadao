import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('câmera não entra em prédio e mapinha aparece', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await expect(page.locator('#minimapa')).toBeHidden();
  await entrar(page, 'Teste');
  await expect(page.locator('#minimapa')).toBeVisible();

  // gira a câmera 360° colada no Convento, baixa e longe: em nenhum ângulo ela pode ficar dentro de prédio
  const dentro: number[] = [];
  for (let i = 0; i < 16; i++) {
    const r = await page.evaluate((a) => {
      const D = (window as any).__detetive;
      D.ctl.yaw = a; D.ctl.pitch = 0.35; D.ctl.distancia = 22;
      return new Promise<number>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const c = D.cam.position; ok(D.mapa.alturaEm(c.x, c.z) - c.y);
      })));
    }, (i / 16) * Math.PI * 2);
    if (r > 0) dentro.push(i);
  }
  expect(dentro).toEqual([]);
  await page.screenshot({ path: 'testes/saida/camera-minimapa.png' });

  // M aumenta o mapinha
  const antes = (await page.locator('#minimapa').boundingBox())!.width;
  await page.keyboard.press('m');
  await expect.poll(async () => (await page.locator('#minimapa').boundingBox())!.width).toBeGreaterThan(antes + 50);
  await page.screenshot({ path: 'testes/saida/minimapa-grande.png' });
});
