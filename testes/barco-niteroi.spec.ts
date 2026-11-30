import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(400_000);
test('barquinho até Niterói e volta', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Marujo');
  const info = await page.evaluate(() => { const p = (window as any).__detetive.wob.pilotar; return { porto: p.portoRio, barco: p.veics.find((v: any) => v.tipo === 'barco')?.base }; });
  console.log(JSON.stringify(info));
  // sobe no barco e aponta pra boia
  await page.evaluate(() => { const d = (window as any).__detetive, b = d.wob.pilotar.veics.find((v: any) => v.tipo === 'barco'); d.heroi.position.set(b.g.position.x + 3, 0, b.g.position.z); });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.interacao()?.rotulo ?? ''), { timeout: 20_000 }).toContain('Barquinho');
  await page.evaluate(() => (window as any).__detetive.wob.interacao().fazer());
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/barco-1-boia.png' });
  // leva o barco pertinho da boia (o caminho todo demora no render por software)
  await page.evaluate(() => { const p = (window as any).__detetive.wob.pilotar, b = p.atual, r = p.portoRio; b.g.position.x = r.x + 12; b.g.position.z = r.z; b.rumo = -Math.PI / 2; });
  await page.keyboard.down('w');
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.sala()), { timeout: 60_000 }).toBe('niteroi');
  await page.keyboard.up('w');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/barco-2-niteroi.png' });
  // volta pelo píer
  await page.evaluate(() => { const d = (window as any).__detetive, pr = d.wob.pilotar.pierNiteroi; d.heroi.position.set(pr.x, 0, pr.z + 1.5); });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.interacao()?.rotulo ?? ''), { timeout: 20_000 }).toContain('Voltar de barquinho');
  await page.screenshot({ path: 'testes/saida/barco-3-pier.png' });
  await page.evaluate(() => (window as any).__detetive.wob.interacao().fazer());
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.sala()), { timeout: 20_000 }).toBe(null);
  expect(await page.evaluate(() => (window as any).__detetive.wob.pilotar.pilotando)).toBe(true);
  await page.waitForTimeout(1500);
  console.log(await page.evaluate(() => { const d = (window as any).__detetive, b = d.wob.pilotar.atual; return JSON.stringify({ h: d.heroi.position, s: d.heroi.scale.x, cam: d.cam.position, b: b.g.position, vis: d.heroi.visible }); }));
  await page.screenshot({ path: 'testes/saida/barco-4-volta.png' });
  expect(erros).toEqual([]);
});
