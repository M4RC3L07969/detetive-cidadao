import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(180_000);
for (const qual of ['pge', 'pge_carmo', 'pge_lateral'] as const) {
  test(`entra e sai da Central do Cidadão pela porta ${{ pge: 'da esquina', pge_carmo: 'do meio da Rua do Carmo', pge_lateral: 'lateral' }[qual]}`, async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
    await entrar(page, 'Teste');
    // na calçada em frente à porta
    await page.evaluate((q) => { const d = (window as any).__detetive, p = d.mapa.pontos[q]; d.heroi.position.set(p.x, 0, p.z); }, qual);
    await expect(page.locator('#act')).toContainText('Central do Cidadão', { timeout: 15_000 });
    await page.keyboard.press('e');
    await expect(page.locator('#place')).toContainText('Dentro da Central', { timeout: 15_000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `testes/saida/central-dentro-${qual}.png` });
    // na frente da saída do mesmo lado, sai e volta pra mesma rua
    await page.evaluate((q) => {
      const d = (window as any).__detetive, porta = d.portas.find((x: any) => x.sala === 'central' && Math.hypot(x.fora.x - d.mapa.pontos[q].x, x.fora.z - d.mapa.pontos[q].z) < 1);   // a saída é do saguão; volta pela porta que entrou
      d.heroi.position.set(porta.saida.x, 0, porta.saida.z);
    }, qual);
    await expect(page.locator('#act')).toContainText('Sair', { timeout: 15_000 });
    await page.keyboard.press('e');
    await expect.poll(() => page.evaluate(() => (window as any).__detetive.sala()), { timeout: 15_000 }).toBeNull();
    const dist = await page.evaluate((q) => { const d = (window as any).__detetive, p = d.mapa.pontos[q], h = d.heroi.position; return Math.hypot(h.x - p.x, h.z - p.z); }, qual);
    expect(dist).toBeLessThan(5);
  });
}
