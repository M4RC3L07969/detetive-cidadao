import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(180_000);
test('dois VLTs nunca se atravessam', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  const r = await page.evaluate(async () => {
    const d = (window as any).__detetive; let batidas = 0, amostras = 0;
    for (let k = 0; k < 250; k++) {
      await new Promise((ok) => setTimeout(ok, 120));
      const est = d.transito(), gs = d.veiculos(), v = gs.filter((_: unknown, i: number) => est[i].vlt);
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
        amostras++;
        // eixo de um no referencial do outro: mesmo trilho (lado < 1,4 m) e sobrepostos no comprimento
        const a = v[i].rotation.y, dx = v[j].position.x - v[i].position.x, dz = v[j].position.z - v[i].position.z;
        const frente = dx * Math.sin(a) + dz * Math.cos(a), lado = dx * Math.cos(a) - dz * Math.sin(a);
        if (Math.abs(lado) < 1.4 && Math.abs(frente) < 22) batidas++;
      }
    }
    return { batidas, amostras, vlts: d.transito().filter((e: any) => e.vlt).length };
  });
  console.log('VLTs:', r.vlts, 'pares verificados:', r.amostras);
  expect(r.batidas).toBe(0);
});
