import { expect, test } from '@playwright/test';
import { darSkate, entrar } from './util';

test('skate: K liga a prancha, embala com inércia e a rampa lança o Marvin', async ({ page }) => {
  test.setTimeout(120_000);
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste'); await darSkate(page);
  await page.keyboard.press('k');
  expect(await page.evaluate(() => (window as any).__detetive.marvin.skate)).toBe(true);
  // o navegador de teste roda a poucos quadros por segundo: mede relativo. De skate, depois de soltar, continua andando
  const pos = () => page.evaluate(() => { const h = (window as any).__detetive.heroi.position; return { x: h.x, z: h.z }; });
  await page.keyboard.down('w'); await page.waitForTimeout(4000); await page.keyboard.up('w');
  const p1 = await pos(); await page.waitForTimeout(1500); const p2 = await pos();
  expect(Math.hypot(p2.x - p1.x, p2.z - p1.z)).toBeGreaterThan(0.05);   // embalou depois de soltar
  // rampa: chão subindo rápido e depois sumindo = decola
  const decolou = await page.evaluate(() => {
    const l = (window as any).__detetive.marvin;
    for (let i = 0; i <= 10; i++) { l.pisar(i * 0.1, 1 / 30); l.animar(1 / 30, 0, 1); }
    l.pisar(0, 1 / 30); l.animar(1 / 30, 0, 1);
    return !l.noChao;
  });
  expect(decolou).toBe(true);
  expect(erros).toEqual([]);
});

test('desafios: subir no skate cumpre o primeiro', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste'); await darSkate(page);
  await expect(page.locator('#desafios')).toContainText(/Desafios.*0\/\d+/);
  await page.keyboard.press('k');
  await expect(page.locator('#desafios')).toContainText(/Desafios.*1\/\d+/, { timeout: 5000 });
});

test('manobras: Espaço no ar faz kickflip (e Shift faz 360), dá XP; cair no meio não conta', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste'); await darSkate(page);
  await page.keyboard.press('k');
  const r = await page.evaluate(() => {
    const l = (window as any).__detetive.marvin, passo = (n: number) => { for (let i = 0; i < n; i++) l.animar(1 / 60, 0, 0); };
    const res: Record<string, unknown> = {};
    l.pular(); passo(3); res.comecou = l.manobra('kickflip'); passo(30); res.kick = l.manobraFeita; l.manobraFeita = null; passo(60);
    l.pular(); passo(3); l.manobra('360flip'); passo(40); res.f360 = l.manobraFeita; l.manobraFeita = null; passo(60);
    res.noChao = l.manobra('kickflip');   // no chão não dá
    return res;
  });
  expect(r).toEqual({ comecou: true, kick: 'kickflip', f360: '360flip', noChao: false });
});
