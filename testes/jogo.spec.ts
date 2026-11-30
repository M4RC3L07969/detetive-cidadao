import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('carrega cenário e Marvin, começa o jogo e anda', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });

  await page.goto('/');
  await expect(page.locator('#ldtip')).not.toBeEmpty();
  await page.screenshot({ path: 'testes/saida/1-carregando.png' });
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await expect(page.locator('#play')).toBeEnabled();

  await entrar(page, 'Teste');
  await expect(page.locator('#start')).toBeHidden();
  await page.evaluate(() => { const d = (window as any).__detetive; d.ctl.distancia = 6; d.olharParaCamera(); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/2-marvin-de-frente.png' });

  const pos = () => page.evaluate(() => { const p = (window as any).__detetive.heroi.position; return [p.x, p.z] as [number, number]; });
  const antes = await pos();
  await page.keyboard.down('s');
  await expect.poll(async () => { const d = await pos(); return Math.hypot(d[0] - antes[0], d[1] - antes[1]); }, { timeout: 20_000 }).toBeGreaterThan(1);
  await page.keyboard.up('s');
  await page.screenshot({ path: 'testes/saida/3-andando.png' });

  expect(erros).toEqual([]);
});
