import { expect, test } from '@playwright/test';
import { BASE_MP, darSkate, entrar } from './util';

// o servidor de teste (banco separado) sobe sozinho pelo playwright.config.ts
test('ranking local: pontos entram durante a partida', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(BASE_MP); await expect(page.locator('#play')).toBeEnabled({ timeout: 200_000 });
  const nick = `Rank${Date.now() % 10000}`;
  await entrar(page, nick); await darSkate(page);
  await page.keyboard.press('k');   // desafio do skate: +20 XP
  await expect(page.locator('#desafios')).toContainText(/Desafios.*1\/\d+/, { timeout: 5000 });
  // pergunta a pontuação do próprio jogador (o Top 10 pode estar cheio de outros testes)
  const token = await page.evaluate(() => localStorage.getItem('dc_token') ?? '');
  await expect.poll(async () => {
    const r = await page.request.get(BASE_MP + '/api/ranking', { headers: { authorization: `Bearer ${token}` } });
    return ((await r.json()) as { voce: { score: number } | null }).voce?.score ?? 0;
  }, { timeout: 40_000, intervals: [2000] }).toBeGreaterThanOrEqual(20);
});
