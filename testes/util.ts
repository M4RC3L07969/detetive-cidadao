import type { Page } from '@playwright/test';

/** servidor do jogo dos testes (banco separado, ver playwright.config.ts); BASE_MP aponta pra outro se quiser */
export const BASE_MP = process.env.BASE_MP ?? 'http://localhost:8798';

/** menu inicial: apelido, modo (sozinho/criar/entrar) e Jogar */
export async function entrar(page: Page, nick: string, modo: 'solo' | 'criar' | 'entrar' = 'solo', sala = ''): Promise<void> {
  await page.fill('#nick', nick);
  await page.click(`[data-modo="${modo}"]`);
  if (modo === 'entrar') await page.fill('#campoSala', sala);
  await page.click('#play');
}

/** dá o skate (que só vem com o 1º caso) e, se pedir, libera o capítulo 2 pra rua e a loja de veículos */
export async function darSkate(page: Page): Promise<void> {
  await page.evaluate(() => {
    const d = (window as any).__detetive;
    d.progresso.importar({ moedas: 500, itens: ['skin:classico', 'skin:autismo', 'skate:preto', 'cor:padrao', 'titulo:nenhum'], equip: {}, hab: [], casos: [], conquistas: [], saber: 0 }, Date.now() + 5000);
  });
}
