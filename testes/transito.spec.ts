import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('nenhum carro anda dentro de prédio', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  // observa todos os veículos visíveis por alguns segundos
  const dentro = await page.evaluate(async () => {
    const d = (window as any).__detetive, achados: string[] = [];
    for (let k = 0; k < 30; k++) {
      await new Promise((ok) => setTimeout(ok, 150));
      for (const v of d.veiculos()) if (v.visible && d.mapa.alturaEm(v.position.x, v.position.z) > 0) achados.push(`${v.position.x.toFixed(0)},${v.position.z.toFixed(0)}`);
    }
    return achados;
  });
  expect(dentro).toEqual([]);
});
