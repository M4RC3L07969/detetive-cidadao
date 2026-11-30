import { expect, test } from '@playwright/test';
import { entrar } from './util';
test.setTimeout(400_000);
test('helicóptero, avião e barquinho', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Piloto');
  const veics = await page.evaluate(() => (window as any).__detetive.wob.pilotar.veics.map((v: any) => [v.tipo, Math.round(v.g.position.x), Math.round(v.g.position.z)]));
  console.log(JSON.stringify(veics));
  for (const tipo of ['heli', 'aviao', 'barco']) {
    const ok = await page.evaluate((tipo) => { const d = (window as any).__detetive, v = d.wob.pilotar.veics.find((x: any) => x.tipo === tipo); if (!v) return false; d.heroi.position.set(v.g.position.x + 3, 0, v.g.position.z); return true; }, tipo);
    if (!ok) { console.log('sem', tipo); continue; }
    await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.interacao()?.rotulo ?? ''), { timeout: 20_000 }).toContain('Pilotar');
    await page.evaluate(() => (window as any).__detetive.wob.interacao().fazer());
    if (tipo === 'heli') { await page.keyboard.down(' '); await page.waitForTimeout(5000); await page.keyboard.up(' '); await page.keyboard.down('w'); await page.waitForTimeout(3000); await page.keyboard.up('w'); }
    else { await page.keyboard.down('w'); await page.waitForTimeout(tipo === 'aviao' ? 9000 : 5000); if (tipo === 'aviao') { await page.keyboard.down(' '); await page.waitForTimeout(4000); await page.keyboard.up(' '); } await page.keyboard.up('w'); }
    const st = await page.evaluate(() => { const d = (window as any).__detetive, v = d.wob.pilotar.atual; return v ? { y: v.g.position.y.toFixed(1), vel: v.vel.length().toFixed(1) } : 'saiu/bateu'; });
    console.log(tipo, JSON.stringify(st));
    await page.screenshot({ path: `testes/saida/pilotar-${tipo}.png` });
    await page.evaluate(() => { const p = (window as any).__detetive.wob.pilotar; if (p.atual) { p.atual.vel.set(0, 0, 0); p.sair(); } });
  }
  expect(erros).toEqual([]);
});
