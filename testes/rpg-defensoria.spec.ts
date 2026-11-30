import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(420_000);
test('testemunha longe, entrega na Defensoria, partida salva e figurinha no Álbum', async ({ page }) => {
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.addInitScript(() => { if (!sessionStorage.getItem('limpo')) { localStorage.clear(); sessionStorage.setItem('limpo', '1'); } });
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Detetive');
  const d = (js: string) => page.evaluate(js);
  const ir = async (x: number, z: number) => { await d(`window.__detetive.heroi.position.set(${x},0,${z})`); await page.waitForTimeout(700); };

  // missão recolhe e abre
  await page.click('#quest'); await expect(page.locator('#qtext')).toBeHidden();
  await page.click('#quest'); await expect(page.locator('#qtext')).toBeVisible();

  // caso do Protocolo (dentro do Convento): resolve a Coordenadora antes, que libera a trama
  await d(`(()=>{const x=window.__detetive;const p=x.portas.find(q=>q.nome==='Convento do Carmo');x.heroi.position.set(p.fora.x,0,p.fora.z);})()`);
  await page.waitForTimeout(700); await page.keyboard.press('e'); await page.waitForTimeout(1500);
  const info = await d(`window.__detetive.npcs().find(n=>n.id==='info')`) as { x: number; z: number };
  await ir(info.x + 0.8, info.z); await page.keyboard.press('e');
  await expect(page.locator('.testemunha.longe')).toHaveCount(1);
  await expect(page.locator('#apontar')).toBeDisabled();
  await page.click('#sairCaso');

  // vai até a advogada (no Paço) e ouve
  const r = (await d(`window.__detetive.remotas()`) as { caso: string; x: number; z: number; ativa: boolean }[]).find((x) => x.caso === 'info')!;
  expect(r.ativa).toBe(true);
  await d(`(()=>{const x=window.__detetive;x.sairSala();})()`);
  await ir(r.x + 1, r.z); await page.keyboard.press('e');
  await expect(page.locator('#balao')).toBeVisible();

  // volta ao caso e resolve
  await d(`(()=>{const x=window.__detetive;const p=x.portas.find(q=>q.nome==='Convento do Carmo');x.heroi.position.set(p.fora.x,0,p.fora.z);})()`);
  await page.waitForTimeout(700); await page.keyboard.press('e'); await page.waitForTimeout(1500);
  await ir(info.x + 0.8, info.z); await page.keyboard.press('e');
  await page.locator('.testemunha:not(.longe):not(.ouvida)').first().click();
  await expect(page.locator('#apontar')).toBeEnabled();
  await page.click('#apontar');
  await page.locator('.opt', { hasText: 'informação e petição' }).click();
  await expect(page.locator('.ganhos')).toContainText('Defensoria');
  await page.locator('#mcard .go').click();
  await page.locator('#mcard .opt').last().click();   // "Seguir investigando"
  await page.waitForTimeout(600);
  if (await page.locator('#mcard .go').isVisible()) { for (let i = 0; i < 4 && await page.locator('#mcard .go').isVisible(); i++) await page.locator('#mcard .go').click(); }
  expect(await d(`window.__detetive.aEntregar()`)).toContain('info');

  // órgão errado: o MPT explica que o caso vai para a Defensoria
  const mpt = await d(`(()=>{const p=window.__detetive.mapa.pontos.mpt;return {x:p.x+Math.sin(p.ry||0)*1.4,z:p.z+Math.cos(p.ry||0)*1.4};})()`) as { x: number; z: number };
  await d(`window.__detetive.sairSala()`); await ir(mpt.x, mpt.z);
  await expect(page.locator('#act')).toContainText('MPT');
  await page.keyboard.press('e'); await page.locator('#mcard .opt[data-id="info"]').click();
  await expect(page.locator('#mcard .art')).toContainText('Central');
  await page.screenshot({ path: 'testes/saida/novidades/orgao-errado.png' });
  await page.locator('#mcard .voltar').click();

  // Central: o erro foi de um órgão do Estado → recepção da Central (Câmara de Acordos)
  await d(`(()=>{const x=window.__detetive;x.sairSala();const p=x.portas.find(q=>q.nome==='Central do Cidadão');x.heroi.position.set(p.fora.x,0,p.fora.z);})()`);
  await page.waitForTimeout(700); await page.keyboard.press('e'); await page.waitForTimeout(1500);
  await ir(3000, -1.2);
  await expect(page.locator('#act')).toContainText('Central');
  const antes = Number(await page.locator('#coins').textContent());
  await page.keyboard.press('e');
  await page.locator('#mcard .opt[data-id="info"]').click();
  await expect(page.locator('.ganhos')).toContainText('🪙');
  await page.screenshot({ path: 'testes/saida/novidades/central-entrega.png' });
  await page.locator('#mcard .go').click();
  expect(Number(await page.locator('#coins').textContent())).toBeGreaterThan(antes);

  // partida salva: recarrega e o Jogar continua de onde parou, com o caso resolvido e entregue
  await page.waitForTimeout(2500);
  await page.reload(); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await page.click('#play');
  expect(await d(`window.__detetive.entregues()`)).toContain('info');
  expect((await d(`window.__detetive.npcs()`) as { id: string; feito: boolean }[]).find((n) => n.id === 'info')!.feito).toBe(true);

  // Álbum com a figurinha
  await page.click('#btnMochila'); await page.click('[data-app=album]');
  await expect(page.locator('.figurinha', { hasText: 'Art. 5º' }).first()).toBeVisible();
  await page.screenshot({ path: 'testes/saida/novidades/album.png' });
  // Ajustes → Recomeçar missões: a partida volta do zero, o Álbum continua
  page.once('dialog', (dlg) => void dlg.accept());
  await page.click('.voltarapp'); await page.click('[data-app=ajustes]'); await page.click('#recomecar');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await page.click('#play');
  expect(await d(`window.__detetive.entregues()`)).toEqual([]);
  await page.click('#btnMochila'); await page.click('[data-app=album]');
  await expect(page.locator('.figurinha', { hasText: 'Art. 5º' }).first()).toBeVisible();
  expect(erros).toEqual([]);
});
