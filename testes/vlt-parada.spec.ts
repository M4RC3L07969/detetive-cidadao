import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('VLT para na estação da Praça XV (12 s) e não some do mapa', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  // põe um VLT 15 m antes da parada (o navegador de teste é lento demais pra esperar ele chegar sozinho)
  await page.addInitScript(() => { (window as any).pracaXV = (ps: [number, number][]) => ps.reduce((a, b) => (Math.hypot(b[0] - 137, b[1] + 95) < Math.hypot(a[0] - 137, a[1] + 95) ? b : a)); });
  await page.reload(); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  await page.evaluate(() => {
    const pracaXV = (window as any).pracaXV;
    const t = (window as any).__detetive.transitoObj, [px, pz] = pracaXV((window as any).__detetive.mapa.dados.paradasVlt);
    const c = t.redeVlt.find((c: any) => { const f = c.pts[c.pts.length - 1]; return Math.hypot(f[0] - px, f[1] - pz) < 3; });
    const v = t.veiculos.find((v: any) => v.vlt);
    v.c = c; v.s = c.comp - 15; v.dir = 1; v.ultimaParada = undefined; v.espera = 0;
    (window as any).__vltTeste = v;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__vltTeste.espera ?? 0), { timeout: 120_000 }).toBeGreaterThan(0);
  const r = await page.evaluate(() => {
    const pracaXV = (window as any).pracaXV;
    const d = (window as any).__detetive, v = (window as any).__vltTeste, [px, pz] = pracaXV(d.mapa.dados.paradasVlt);
    return { dist: Math.hypot(v.g.position.x - px, v.g.position.z - pz), vel: v.atual, vis: d.transito().filter((e: any) => e.vlt && Math.hypot(e.x, e.z) < d.mapa.dados.raio - 10).length };
  });
  console.log('vlt:', r);
  expect(r.dist).toBeLessThan(3);
  expect(r.vel).toBe(0);
  expect(r.vis).toBeGreaterThan(0);
});
