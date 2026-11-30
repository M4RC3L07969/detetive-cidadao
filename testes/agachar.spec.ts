import { test } from '@playwright/test';
import { entrar } from './util';

test('agachar dobra os joelhos', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('done'), null, { timeout: 60_000 });
  await entrar(page, 'Teste');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'testes/saida/agachar-0-empe.png' });
  await page.keyboard.down('c'); await page.waitForTimeout(800);
  await page.screenshot({ path: 'testes/saida/agachar-1-abaixado.png' });
  await page.keyboard.down('d'); await page.waitForTimeout(1200);
  await page.screenshot({ path: 'testes/saida/agachar-2-de-lado.png' });
  await page.keyboard.up('d'); await page.waitForTimeout(600);
  await page.screenshot({ path: 'testes/saida/agachar-3-perfil-parado.png' });
  await page.keyboard.up('c'); await page.waitForTimeout(600);
  await page.screenshot({ path: 'testes/saida/agachar-4-perfil-empe.png' });
});
