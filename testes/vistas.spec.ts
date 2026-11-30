import { test } from '@playwright/test';
import { entrar } from './util';

// fotografa os marcos do mapa real (pra comparar com o satélite / Street View)
test('vistas dos marcos', async ({ page }) => {
  await page.goto('/');
  await page.locator('#loading.done').waitFor({ timeout: 60_000 });
  await entrar(page, 'Teste');
  const lugares: [string, number, number, number][] = await page.evaluate(() => (window as any).__detetive.lugares());
  for (const [nome, x, z, yaw] of lugares) {
    await page.evaluate(([x, z, yaw]) => { const d = (window as any).__detetive; d.heroi.position.set(x, 0, z); d.ctl.yaw = yaw; d.ctl.distancia = 22; }, [x, z, yaw] as const);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `testes/saida/vista-${nome}.png` });
  }
});
