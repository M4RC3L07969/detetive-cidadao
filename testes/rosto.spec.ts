import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(400_000);
test('expressões do rosto vivo', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 1500)); });
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Rosto');
  expect(await page.evaluate(() => (window as any).__detetive.marvin.rosto?.ok)).toBe(true);
  // câmera fixa de frente pro rosto
  await page.evaluate(() => {
    const d = (window as any).__detetive; d.cameraLivre(true);
    const c = d.mapa.pontos.chafariz, h = d.heroi; h.position.set(c.x + 14, 0, c.z + 6); h.rotation.y = 0;
    const ry = 0, y = 1.25;
    d.cam.position.set(h.position.x + Math.sin(ry) * 1.7, y + 0.1, h.position.z + Math.cos(ry) * 1.7);
    d.cam.lookAt(h.position.x, y, h.position.z);
  });
  await page.waitForTimeout(1500);
  console.log(await page.evaluate(() => { const d = (window as any).__detetive; return JSON.stringify({ p: d.heroi.position, vis: d.heroi.visible, cam: d.cam.position, lay: d.cam.layers.mask }); }));
  for (const h of ['normal', 'feliz', 'surpreso', 'piscadinha', 'triste', 'apaixonado', 'tonto', 'bravo', 'estrelas', 'risada', 'choro', 'sono']) {
    await page.evaluate((h) => { const d = (window as any).__detetive; d.marvin.rosto.base = h; }, h);
    await page.waitForTimeout(1300);
    // o jogo gira o Marvin pro rumo dele: a câmera vai pra frente do rosto, onde ele estiver olhando agora
    await page.evaluate(() => {
      const d = (window as any).__detetive, hh = d.heroi, ry = hh.rotation.y, y = hh.position.y + 1.3;
      d.cam.position.set(hh.position.x + Math.sin(ry) * 1.6, y + 0.05, hh.position.z + Math.cos(ry) * 1.6);
      d.cam.lookAt(hh.position.x, y, hh.position.z);
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `testes/saida/rosto-${h}.png`, clip: { x: 390, y: 190, width: 500, height: 410 } });
  }
  expect(erros).toEqual([]);
});
