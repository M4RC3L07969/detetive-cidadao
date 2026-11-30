import { expect, test } from '@playwright/test';
import { darSkate, entrar } from './util';

// Pegada Wobbly Life: tombo, agarrar/arremessar, caixa-surpresa, emprego, veículo, casa, foto, corrida e eventos.
test.setTimeout(600_000);
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
});

test('pegada Wobbly Life funciona de ponta a ponta', async ({ page }) => {
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 240_000 });
  await entrar(page, 'Wobbly'); await darSkate(page);
  await page.evaluate(() => { (window as any).__detetive.ctl.distancia = 7; });

  // 1) tombo: cai, ganha moeda e nota, levanta sozinho
  const moedas0 = await page.evaluate(() => (window as any).__detetive.progresso.moedas);
  await page.evaluate(() => (window as any).__detetive.wob.tombar('parede', 9));
  expect(await page.evaluate(() => (window as any).__detetive.wob.travado)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.heroi.rotation.x), { timeout: 20_000 }).toBeGreaterThan(1.2);
  await page.screenshot({ path: 'testes/saida/wobbly-1-tombo.png' });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.travado), { timeout: 40_000 }).toBe(false);
  expect(await page.evaluate(() => (window as any).__detetive.progresso.moedas)).toBeGreaterThan(moedas0);
  expect(await page.evaluate(() => (window as any).__detetive.heroi.rotation.x)).toBe(0);

  // 2) agarrar e arremessar o objeto mais perto
  const voou = await page.evaluate(async () => {
    const d = (window as any).__detetive, o = d.wob.objetos.lista.find((x: any) => !x.fixo);
    d.heroi.position.set(o.g.position.x + 0.8, 0, o.g.position.z);
    await new Promise((r) => setTimeout(r, 300 * 4));
    d.wob.objetos.agarrarOuJogar();
    const pego = d.wob.objetos.segurado === o;
    await new Promise((r) => setTimeout(r, 400 * 4));
    const antes = o.g.position.clone();
    d.wob.objetos.agarrarOuJogar();
    await new Promise((r) => setTimeout(r, 600 * 4));
    return { pego, dist: antes.distanceTo(o.g.position) };
  });
  expect(voou.pego).toBe(true);
  expect(voou.dist).toBeGreaterThan(1);
  await page.screenshot({ path: 'testes/saida/wobbly-2-arremesso.png' });

  // 3) caixa-surpresa: encostar abre e conta 1/50
  await page.evaluate(() => { const d = (window as any).__detetive, p = d.wob.presentes.posicoes[0]; d.heroi.position.set(p.x, 0, p.z); });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.presentes.abertas), { timeout: 20_000 }).toBe(1);
  await page.screenshot({ path: 'testes/saida/wobbly-3-presente.png' });

  // 4) emprego de entregador: chefe → pilha nos braços → leva ao destino
  const entrega = await page.evaluate(async () => {
    const d = (window as any).__detetive, e = d.wob.empregos, ch = e.chefes.find((c: any) => c.id === 'entregador');
    d.heroi.position.set(ch.pos.x + 1, 0, ch.pos.z);
    await new Promise((r) => setTimeout(r, 400 * 4));
    const i = d.wob.interacao(); if (!i) return { rotulo: null };
    i.fazer();
    const rotulo = i.rotulo, dest = e.destino;
    await new Promise((r) => setTimeout(r, 500 * 4));
    d.heroi.position.set(dest.x, 0, dest.z);
    await new Promise((r) => setTimeout(r, 900 * 4));
    return { rotulo, trabalhando: e.trabalhando };
  });
  expect(entrega.rotulo).toContain('Entregador');
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.empregos.trabalhando), { timeout: 30_000 }).toBe(false);

  // 5) guia turístico começa e o turista segue o Marvin
  await page.evaluate(async () => {
    const d = (window as any).__detetive, e = d.wob.empregos, ch = e.chefes.find((c: any) => c.id === 'guia');
    d.heroi.position.set(ch.pos.x + 1, 0, ch.pos.z); await new Promise((r) => setTimeout(r, 300 * 4)); d.wob.interacao().fazer();
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'testes/saida/wobbly-4-guia.png' });
  await expect(page.locator('#emprego')).toContainText('turista');
  await page.evaluate(() => { const d = (window as any).__detetive, e = d.wob.empregos; const ch = e.chefes.find((c: any) => c.id === 'guia'); d.heroi.position.set(ch.pos.x + 1, 0, ch.pos.z); });
  await page.waitForTimeout(300);
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.interacao()?.rotulo ?? ''), { timeout: 20_000 }).toContain('Largar');
  await page.evaluate(() => (window as any).__detetive.wob.interacao().fazer());   // larga o emprego
  expect(await page.evaluate(() => (window as any).__detetive.wob.empregos.trabalhando)).toBe(false);

  // 6) motorneiro do VLT: dirige o bonde
  const vlt = await page.evaluate(async () => {
    const d = (window as any).__detetive, e = d.wob.empregos, ch = e.chefes.find((c: any) => c.id === 'motorneiro');
    if (!ch) return 'sem chefe';
    d.heroi.position.set(ch.pos.x + 1, 0, ch.pos.z); await new Promise((r) => setTimeout(r, 300 * 4)); d.wob.interacao().fazer();
    await new Promise((r) => setTimeout(r, 300 * 4));
    return e.dirigindo ? 'dirigindo' : 'nao';
  });
  if (vlt === 'dirigindo') {
    await page.keyboard.down('w'); await page.waitForTimeout(2500); await page.keyboard.up('w');
    await page.screenshot({ path: 'testes/saida/wobbly-5-vlt.png' });
    await expect(page.locator('#emprego')).toContainText('km/h');
    await page.evaluate(() => (window as any).__detetive.wob.empregos.terminar(false, 'teste'));
  }
  console.log('motorneiro:', vlt);

  // 7) veículo: compra bicicleta, equipa e sobe com K
  await page.evaluate(() => {
    const d = (window as any).__detetive; d.progresso.ganhar(500); d.progresso.lojaVeiculos = true;
    const p = d.wob.presentes.posicoes[5]; d.heroi.position.set(p.x + 4, 0, p.z + 4);
  });
  await page.evaluate(() => { const d = (window as any).__detetive; const it = { id: 'veiculo:bike', slot: 'veiculo', nome: 'Bicicleta', emoji: '🚲', preco: 140, valor: 'bike' }; d.progresso.comprar(it); });
  await page.keyboard.press('k');
  await page.keyboard.down('w'); await page.waitForTimeout(1200); await page.keyboard.up('w');
  await page.screenshot({ path: 'testes/saida/wobbly-6-bike.png' });
  expect(await page.evaluate(() => (window as any).__detetive.wob.veiculo?.nome)).toBe('Bicicleta');
  await page.keyboard.press('k');

  // 8) casa do Marvin: entra e monta um sofá
  await page.evaluate(() => { const d = (window as any).__detetive; d.progresso.comprar({ id: 'movel:sofa', slot: 'movel', nome: 'Sofá', emoji: '🛋️', preco: 60, valor: 'sofa:#3d8bfd' }); });
  await page.evaluate(() => { const d = (window as any).__detetive, p = d.portas.find((x: any) => x.sala === 'casa'); d.heroi.position.set(p.fora.x, 0, p.fora.z); });
  await expect(page.locator('#act')).toContainText('Casa do Marvin', { timeout: 20_000 });
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.sala()), { timeout: 20_000 }).toBe('casa');
  await page.evaluate(() => { const d = (window as any).__detetive, c = d.wob.casa.caixa; d.heroi.position.set(c.x - 1, 0, c.z); });
  await expect(page.locator('#act')).toContainText('Montar', { timeout: 20_000 });
  await page.keyboard.press('e');
  await page.locator('#painelCasa button').first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'testes/saida/wobbly-7-casa.png' });
  expect(await page.evaluate(() => (window as any).__detetive.progresso.extra('casa', []).length)).toBe(1);
  await page.evaluate(() => (window as any).__detetive.sairSala());

  // 9) foto vai pro álbum; corrida improvisada
  await page.keyboard.press('p');
  await page.waitForTimeout(1200);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dc_fotos') ?? '[]').length), { timeout: 20_000 }).toBe(1);
  // app Câmera no celular mostra a foto
  await page.evaluate(() => (window as any).__detetive.menu.abrir('camera'));
  await expect(page.locator('.fotos img')).toHaveCount(1);
  await page.screenshot({ path: 'testes/saida/wobbly-10-camera.png' });
  await page.evaluate(() => (window as any).__detetive.menu.fechar());
  await page.keyboard.press('b');
  await page.evaluate(() => { const d = (window as any).__detetive; d.heroi.position.x += 30; });
  await page.waitForTimeout(200);
  await page.keyboard.press('b');
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.diversao.correndo), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => { const d = (window as any).__detetive; d.heroi.position.x -= 30; });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.diversao.melhorTempo), { timeout: 20_000 }).not.toBeNull();

  // 10) evento aleatório (bloco de carnaval) aparece
  await page.evaluate(() => { const ev = (window as any).__detetive.wob.eventos; ev.espera = 0; });
  await expect.poll(() => page.evaluate(() => (window as any).__detetive.wob.eventos.atual), { timeout: 20_000 }).not.toBeNull();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'testes/saida/wobbly-8-evento.png' });

  // Álbum mostra a parte nova
  await page.evaluate(() => (window as any).__detetive.menu.abrir('album'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'testes/saida/wobbly-9-album.png' });
  expect(erros).toEqual([]);
});
