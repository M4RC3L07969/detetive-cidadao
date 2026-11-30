import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('carros esperam o VLT passar (ninguém atravessa o trem)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  // observa por um tempo: nenhum carro pode ficar em cima do corpo de um VLT
  const r = await page.evaluate(async () => {
    const d = (window as any).__detetive; let atravessou = 0, esperaram = 0;
    for (let k = 0; k < 60; k++) {
      await new Promise((ok) => setTimeout(ok, 150));
      const est = d.transito(), vlts = d.veiculos().filter((_: unknown, i: number) => est[i].vlt);
      esperaram = Math.max(esperaram, est.filter((e: any) => e.parado).length);
      for (const [i, e] of est.entries()) {
        if (e.vlt || !d.veiculos()[i].visible) continue;
        for (const g of vlts) {
          const a = g.rotation.y, dx = e.x - g.position.x, dz = e.z - g.position.z;
          const frente = dx * Math.sin(a) + dz * Math.cos(a), lado = dx * Math.cos(a) - dz * Math.sin(a);
          if (Math.abs(frente) < 11 && Math.abs(lado) < 1.8) atravessou++;
        }
      }
    }
    return { atravessou, esperaram };
  });
  console.log('carros esperando o VLT (máx. ao mesmo tempo):', r.esperaram);
  expect(r.atravessou).toBe(0);
});
