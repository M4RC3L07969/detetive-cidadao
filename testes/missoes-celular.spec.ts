import { expect, test } from '@playwright/test';
import { darSkate, entrar } from './util';

for (const [nome, tela] of [['pc', { width: 1280, height: 720 }], ['celular', { width: 390, height: 844 }]] as const) {
  test(`${nome}: painel rola inteiro, avisos pequenos ao lado da missão e tela de missões (Tab)`, async ({ page }) => {
    test.setTimeout(240_000);
    const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
    await page.setViewportSize(tela);
    await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 200_000 });
    await entrar(page, 'Teste'); await darSkate(page);
    // abre desafios e missões do dia: não cabem, a coluna rola e o último cartão fica inteiro lá embaixo
    await page.locator('#diarias').click(); await page.locator('#desafios').click();
    const lado = page.locator('#ladoDireito');
    const rola = await lado.evaluate((el) => { el.scrollTop = 99999; return { alto: el.scrollHeight, visivel: el.clientHeight, topo: el.scrollTop }; });
    expect(rola.alto).toBeGreaterThan(rola.visivel);
    expect(rola.topo).toBeGreaterThan(0);
    await expect(page.locator('#verMissoes')).toBeInViewport();
    await page.screenshot({ path: `testes/saida/painel-rolado-${nome}.png` });
    // aviso pequeno: subir no skate cumpre um desafio → plaquinha perto do painel, não no meio da tela
    await page.keyboard.press('k');
    const nota = page.locator('#feed .nota').filter({ hasText: 'Desafio' });
    await expect(nota).toBeVisible({ timeout: 5000 });
    const caixaNota = (await nota.boundingBox())!, caixaLado = (await lado.boundingBox())!;
    expect(Math.abs(caixaNota.y - caixaLado.y)).toBeLessThan(120);
    await page.screenshot({ path: `testes/saida/aviso-pequeno-${nome}.png` });
    // tela de missões: botão do painel (ou Tab), com abas
    await page.locator('#verMissoes').click();
    await expect(page.locator('.pipboy')).toBeVisible();
    await expect(page.locator('.pip-linha.atual').first()).toBeVisible();
    await page.screenshot({ path: `testes/saida/pipboy-historia-${nome}.png` });
    for (const sub of ['dia', 'desafios', 'casos']) {
      await page.locator(`.pip-abas [data-sub="${sub}"]`).click();
      await expect(page.locator(`.pip-abas [data-sub="${sub}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.pip-linha').first()).toBeVisible();
    }
    await page.locator('.pip-abas [data-sub="desafios"]').click();
    await expect(page.locator('.pip-linha.ok').first()).toContainText('skate');
    await page.screenshot({ path: `testes/saida/pipboy-desafios-${nome}.png` });
    if (nome === 'pc') {
      await page.keyboard.press('Tab'); await expect(page.locator('#celular')).toBeHidden();
      await page.keyboard.press('Tab'); await expect(page.locator('.pipboy')).toBeVisible();
    }
    expect(erros).toEqual([]);
  });
}
