import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(420_000);
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test('dia, noite com postes acesos e chuva com poças', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Clima');
  await page.evaluate(() => { const d = (window as any).__detetive; d.ctl.distancia = 9; });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'testes/saida/clima-1-dia.png' });
  await page.evaluate(() => { const d = (window as any).__detetive; d.clima.hora = 17.6; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/clima-2-tarde.png' });
  await page.evaluate(() => { const d = (window as any).__detetive; d.clima.hora = 21; });
  await page.waitForTimeout(1500);
  await expect(page.locator('#hora')).toContainText('🌙');
  await page.screenshot({ path: 'testes/saida/clima-3-noite.png' });
  await page.evaluate(() => { const d = (window as any).__detetive; d.clima.hora = 11; d.clima.mudarChuva(true); d.clima.chuva = 1; (d.clima as any).molhado = 1; });
  await page.waitForTimeout(1500);
  await expect(page.locator('#hora')).toContainText('🌧️');
  await page.screenshot({ path: 'testes/saida/clima-4-chuva.png' });
  expect(erros).toEqual([]);
});

test('investigação com caderno, lojinha e habilidades', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Detetive');
  // vai até o caso do Paço e abre
  await page.evaluate(() => {
    const d = (window as any).__detetive; const n = d.npcs().find((x: any) => x.id === 'paco');
    d.heroi.position.set(n.x + 0.8, 0, n.z);
  });
  await page.waitForTimeout(600);
  await page.keyboard.press('e');
  await expect(page.locator('#apontar')).toBeDisabled();
  await page.locator('.testemunha').nth(0).click();
  await page.locator('.testemunha').nth(1).click();
  await expect(page.locator('#apontar')).toBeEnabled();
  await page.screenshot({ path: 'testes/saida/inv-1-caderno.png' });
  await page.click('#apontar');
  await page.locator('.opt', { hasText: 'acessibilidade' }).click();
  await expect(page.locator('.ganhos')).toContainText('🪙 +15');
  await page.screenshot({ path: 'testes/saida/inv-2-resolvido.png' });
  await page.locator('#mcard .go').click();
  // lojinha
  await page.evaluate(() => (window as any).__detetive.progresso.ganhar(200, 3));
  await page.keyboard.press('l');
  await expect(page.locator('#celular')).toBeVisible();
  await page.locator('.slots button', { hasText: 'Chapéus' }).click();
  await page.locator('.item', { hasText: 'Boné Laranja' }).click(); await page.click('#acaoItem');
  await page.locator('.slots button', { hasText: 'Reações' }).click();
  await page.locator('.item', { hasText: 'Piscadinha' }).click(); await page.click('#acaoItem');
  await page.screenshot({ path: 'testes/saida/loja-1.png' });
  await page.click('.voltarapp'); await page.click('[data-app=hab]');
  await page.locator('.hab', { hasText: 'Olhar Atento' }).click();
  await expect(page.locator('.hab.tem')).toHaveCount(1);
  await page.screenshot({ path: 'testes/saida/loja-2-habilidades.png' });
  await page.click('.voltarapp'); await page.click('[data-app=caderno]');
  await expect(page.locator('.pagina')).toHaveCount(1);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(page.locator('#celular')).toBeHidden();
  await page.evaluate(() => { const d = (window as any).__detetive; d.ctl.distancia = 4; d.olharParaCamera(); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'testes/saida/loja-3-marvin-vestido.png' });
});
