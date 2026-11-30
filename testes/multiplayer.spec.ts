import { expect, test } from '@playwright/test';
import { BASE_MP, darSkate, entrar } from './util';

// o servidor de teste (banco separado) sobe sozinho pelo playwright.config.ts
test('criar sala, amigo entra com o código, os dois se veem; dança acaba sozinha', async ({ browser }) => {
  test.setTimeout(150_000);
  const base = BASE_MP;
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto(base); await expect(a.locator('#play')).toBeEnabled({ timeout: 200_000 });
  await a.fill('#nick', 'Ana');
  await a.click('[data-modo="criar"]');
  const codigo = (await a.locator('#codigoSala').textContent())!.trim();
  expect(codigo).toMatch(/^[A-Z0-9]{4}$/);
  await a.click('#play');

  await b.goto(base); await expect(b.locator('#play')).toBeEnabled({ timeout: 200_000 });
  await entrar(b, 'Bia', 'entrar', codigo.toLowerCase()); await darSkate(b);
  await expect(a.getByText('Bia entrou na sala')).toBeVisible({ timeout: 10_000 });

  // skate da Bia aparece pra Ana
  await b.keyboard.press('k');
  await expect.poll(() => a.evaluate(() => [...(window as any).__detetive.mp.remotos.values()].some((r: any) => r.marvin.skate)), { timeout: 15_000 }).toBe(true);
  await b.keyboard.press('k');

  // dança: começa e termina sozinha (5 s)
  await b.keyboard.press('2');
  await b.waitForTimeout(500);
  expect(await b.evaluate(() => (window as any).__detetive.marvin.fazendoGesto)).toBe('dancar');
  // termina pelo relógio (5 s); com o render por software lento o próximo quadro pode demorar
  await expect.poll(() => b.evaluate(() => (window as any).__detetive.marvin.fazendoGesto), { timeout: 15_000 }).toBeNull();
});

test('jogar sozinho não conecta', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(BASE_MP); await expect(page.locator('#play')).toBeEnabled({ timeout: 200_000 });
  await entrar(page, 'Solo');
  await page.waitForTimeout(1500);
  await expect(page.getByText(/detetive\(s\) online/)).toHaveCount(0);
});
