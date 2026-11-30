import { expect, test } from '@playwright/test';
import { entrar } from './util';

// agachar feito girando ossos no código: refazer como a ação "Agachar" do marvin.glb (ver PENDENCIAS.md na raiz)
test.fixme('Espaço pula e C abaixa', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  await page.waitForTimeout(500);
  const y = () => page.evaluate(() => (window as any).__detetive.heroi.position.y as number);
  // altura do quadril (osso bacia) relativa aos pés: cai quando os joelhos dobram
  const sy = () => page.evaluate(() => {
    const h = (window as any).__detetive.heroi, b = h.getObjectByName('bacia');
    const p = b.getWorldPosition(b.position.clone()); return p.y - h.position.y;
  });

  // pulo: sobe e volta pro chão
  await page.keyboard.press('Space');
  await expect.poll(y, { timeout: 10_000 }).toBeGreaterThan(0.3);
  await page.screenshot({ path: 'testes/saida/pulo.png' });
  await expect.poll(y, { timeout: 15_000 }).toBeLessThan(0.05);

  // abaixar com C (segurando)
  // assenta depois do pulo: espera a altura do quadril parar de mudar (com o render por software o jogo anda devagar)
  let quadril = await sy();
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(500); const q = await sy(); if (Math.abs(q - quadril) < 0.004) break; quadril = q; }
  await page.keyboard.down('c');
  await expect.poll(sy, { timeout: 10_000 }).toBeLessThan(quadril - 0.03);
  await page.screenshot({ path: 'testes/saida/abaixado.png' });
  await page.keyboard.up('c');
  await expect.poll(sy, { timeout: 10_000 }).toBeGreaterThan(quadril - 0.03);
});
