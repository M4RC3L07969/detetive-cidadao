import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('Shift corre e Barcas vira checkpoint', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  const pos = () => page.evaluate(() => { const h = (window as any).__detetive.heroi.position; return { x: h.x as number, z: h.z as number }; });
  const anda = async (shift: boolean) => {
    const a = await pos();
    if (shift) await page.keyboard.down('Shift');
    await page.keyboard.down('w'); await page.waitForTimeout(3000); await page.keyboard.up('w');
    if (shift) await page.keyboard.up('Shift');
    const b = await pos(); return Math.hypot(b.x - a.x, b.z - a.z);
  };
  // volta pro início entre as medidas
  const volta = () => page.evaluate(() => { const d = (window as any).__detetive; d.heroi.position.set(d.inicio.x, 0, d.inicio.z); d.ctl.yaw = d.inicio.ry; });
  await volta(); const normal = await anda(false);
  await volta(); const correndo = await anda(true);
  expect(correndo).toBeGreaterThan(normal * 1.3);

  // leva o Marvin até a bandeira das Barcas
  await page.evaluate(() => { const d = (window as any).__detetive; d.heroi.position.set(d.checkpointBarcas.x, 0, d.checkpointBarcas.z); });
  await page.evaluate(() => { const d = (window as any).__detetive; d.ctl.yaw = 2.5; d.ctl.pitch = 0.4; d.ctl.distancia = 14; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/checkpoint-barcas.png' });

  // Praça XV: árvores e Chafariz
  await page.evaluate(() => { const d = (window as any).__detetive, c = d.mapa.pontos.chafariz; d.heroi.position.set(c.x - 20, 0, c.z + 8); d.ctl.yaw = -1.9; d.ctl.pitch = 0.35; d.ctl.distancia = 12; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'testes/saida/praca-xv.png' });
});
