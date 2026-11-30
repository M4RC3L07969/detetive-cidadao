import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(180_000);
test('Marvin sobe a escada da estátua', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  // fica 3 m fora do primeiro degrau, olhando pro centro da plataforma, e anda pra frente
  await page.evaluate(() => {
    const d = (window as any).__detetive, ps = d.mapa.dados.pisos.filter((p: any) => p.h > 0.8)[0].anel;
    let cx = 0, cz = 0; for (const [x, z] of ps) { cx += x; cz += z; } cx /= ps.length; cz /= ps.length;
    const [ax, az] = ps[0], [bx, bz] = ps[1], mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(mx - cx, mz - cz);
    const ux = (mx - cx) / L, uz = (mz - cz) / L;
    d.heroi.position.set(cx + ux * (L + 4), 0, cz + uz * (L + 4));
    d.ctl.yaw = Math.atan2(ux, uz);   // câmera atrás do Marvin, olhando pra plataforma: W anda pra ela
    d.alvoEscada = { cx, cz };
  });
  await page.keyboard.down('w');
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.heroi.position.y), { timeout: 40_000 }).toBeGreaterThan(0.7);
  await page.keyboard.up('w');
  await page.screenshot({ path: 'testes/saida/escada.png' });
});

test('sino do VLT toca quando ele se aproxima', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  // põe o Marvin na calçada à frente do VLT (25 m adiante, 6 m de lado)
  await page.evaluate(() => {
    const d = (window as any).__detetive, est = d.transito(), gs = d.veiculos();
    const i = est.findIndex((e: any) => e.vlt), g = gs[i], a = g.rotation.y;
    d.heroi.position.set(g.position.x + Math.sin(a) * 25 + Math.cos(a) * 6, 0, g.position.z + Math.cos(a) * 25 - Math.sin(a) * 6);
  });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.som.toques), { timeout: 40_000 }).toBeGreaterThan(0);
});
