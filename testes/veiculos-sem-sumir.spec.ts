import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(180_000);
test('carros e VLT não somem nem teletransportam', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  const r = await page.evaluate(async () => {
    const d = (window as any).__detetive, gs = d.veiculos();
    let ant = gs.map((g: any) => [g.position.x, g.position.z]), invisiveis = 0, pulos = 0, maior = 0;
    for (let k = 0; k < 200; k++) {
      await new Promise((ok) => setTimeout(ok, 150));
      gs.forEach((g: any, i: number) => {
        if (!g.visible) invisiveis++;
        const dd = Math.hypot(g.position.x - ant[i][0], g.position.z - ant[i][1]);
        maior = Math.max(maior, dd); if (dd > 8) pulos++;
      });
      ant = gs.map((g: any) => [g.position.x, g.position.z]);
    }
    return { invisiveis, pulos, maior: Math.round(maior * 10) / 10, total: gs.length };
  });
  console.log('veículos:', r.total, 'maior deslocamento entre amostras (m):', r.maior);
  expect(r.invisiveis).toBe(0);
  expect(r.pulos).toBe(0);
});
