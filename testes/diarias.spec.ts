import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('missões do dia: 3 por dia, dão moedas, bônus ao fechar e trocam à meia-noite', async ({ page }) => {
  test.setTimeout(240_000);
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.clock.install({ time: new Date('2026-11-16T23:58:00') });
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 200_000 });
  await entrar(page, 'Teste');
  const painel = page.locator('#diarias');
  await expect(painel).toBeVisible();
  await expect(painel).toContainText('0/3');
  await expect(page.locator('#desafios')).toBeVisible();
  await page.screenshot({ path: 'testes/saida/diarias-fechado.png' });
  // uma de skate, uma da cidade, uma de passeio; mesma lista pra todo mundo no dia
  // o mesmo lugar não conta duas vezes
  await page.evaluate(() => { const d = (window as any).__detetive.diarias; d.registrar('lugar', 1, 'x'); d.registrar('lugar', 1, 'x'); });
  expect(await page.evaluate(() => (window as any).__detetive.diarias.estado.lugares.filter((l: string) => l === 'x'))).toEqual(['x']);
  const lista = await page.evaluate(() => (window as any).__detetive.diarias.lista.map((m: any) => ({ ev: m.ev, meta: m.meta })));
  expect(lista).toHaveLength(3);
  const moedas0 = await page.evaluate(() => (window as any).__detetive.progresso.moedas);
  const saber0 = await page.evaluate(() => (window as any).__detetive.progresso.saber);
  // cumpre as três (lugar: precisa de lugares diferentes, o mesmo não conta duas vezes)
  await page.evaluate((l) => {
    const d = (window as any).__detetive.diarias;
    for (const m of l) for (let i = 0; i < m.meta; i++) d.registrar(m.ev, 1, `lugar${i}`);
  }, lista);
  await expect(painel).toContainText('3/3');
  await painel.click();   // fechado mostra só o título; aberto, as 3 e o rodapé
  await expect(painel.locator('li')).toHaveCount(4);
  await expect(painel).toContainText('Dia completo');
  expect(await page.evaluate(() => (window as any).__detetive.progresso.moedas)).toBe(moedas0 + 15 * 3 + 30);
  expect(await page.evaluate(() => (window as any).__detetive.progresso.saber)).toBe(saber0 + 1);
  expect(await page.evaluate(() => (window as any).__detetive.diarias.estado.seq)).toBe(1);
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('dc_save')!).diarias);
  expect(salvo.feitas).toHaveLength(3);
  // passa da meia-noite: lista nova, contagem zerada, sequência guardada pra continuar
  await page.clock.setSystemTime(new Date('2026-11-17T00:01:00'));
  await page.evaluate(() => (window as any).__detetive.diarias.salvarSePreciso());
  await expect(painel).toContainText('0/3');
  const novo = await page.evaluate(() => (window as any).__detetive.diarias.estado);
  expect(novo.dia).toBe('2026-11-17'); expect(novo.feitas).toHaveLength(0); expect(novo.seq).toBe(1);
  await page.screenshot({ path: 'testes/saida/diarias.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'testes/saida/diarias-celular.png' });
  expect(erros).toEqual([]);
});
