import { expect, test } from '@playwright/test';
test('skin autismo aparece mesmo com progresso antigo do servidor', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/'); await page.waitForSelector('#loading.done', { timeout: 300000 });
  // progresso antigo (sem a skin), como se viesse do servidor
  await page.evaluate(() => (window as any).__detetive.progresso.importar({ moedas: 50, itens: ['skin:classico', 'skate:preto'], equip: {}, hab: [], casos: [], conquistas: [], saber: 0 }, Date.now() + 1000));
  await page.click('#menuPersonalizar');
  await expect(page.locator('.item', { hasText: 'Neurodiversidade' })).toBeVisible();
  await page.click('.voltarapp'); await page.click('[data-app=loja]');
  await expect(page.locator('.item', { hasText: 'Neurodiversidade' })).toBeVisible();
  await page.screenshot({ path: 'testes/saida/novidades/loja-com-autismo.png' });
});
