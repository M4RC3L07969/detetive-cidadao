import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(180_000);
test('carros não se amontoam e NPC não fica na pista', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  const r = await page.evaluate(async () => {
    const d = (window as any).__detetive; let sobrepostos = 0, naPista = 0, maxPilha = 0;
    // deixa o trânsito se acomodar um pouco (carros que nasceram colados se separam)
    await new Promise((ok) => setTimeout(ok, 3000));
    for (let k = 0; k < 120; k++) {
      await new Promise((ok) => setTimeout(ok, 150));
      const est = d.transito(), gs = d.veiculos();
      const carros = gs.filter((_: unknown, i: number) => !est[i].vlt);
      for (let i = 0; i < carros.length; i++) {
        let pilha = 0;
        for (let j = 0; j < carros.length; j++) {
          if (i === j) continue;
          if (Math.hypot(carros[i].position.x - carros[j].position.x, carros[i].position.z - carros[j].position.z) < 1.5) { pilha++; if (j > i) sobrepostos++; }
        }
        maxPilha = Math.max(maxPilha, pilha);
      }
      // NPCs ao redor do Marvin (os visíveis)
      for (const p of d.pedestres()) if (d.mapa.naPista(p.x, p.z)) naPista++;
    }
    return { sobrepostos, maxPilha, naPista };
  });
  console.log(JSON.stringify(r));
  expect(r.sobrepostos).toBe(0);
  expect(r.naPista).toBe(0);
});
