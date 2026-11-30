import { expect, test } from '@playwright/test';
import { darSkate, entrar } from './util';

test('veículos: sem progresso não tem nenhum; o skate vem com o 1º caso; a rua só abre no capítulo 2 e o veículo é emprestado', async ({ page }) => {
  test.setTimeout(180_000);
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  const d = <T>(f: () => T) => page.evaluate(f);
  // início: sem skate, K não sobe
  await page.evaluate(() => (window as any).__detetive.progresso.importar({ moedas: 0, itens: ['skin:classico'], equip: {}, hab: [], casos: [], conquistas: [], saber: 0 }, Date.now() + 1000));
  await page.keyboard.press('k');
  expect(await d(() => (window as any).__detetive.marvin.skate)).toBe(false);
  // com o skate (1º caso), K sobe
  await darSkate(page);
  await page.keyboard.press('k');
  expect(await d(() => (window as any).__detetive.marvin.skate)).toBe(true);
  await page.keyboard.press('k');
  // a rua ainda está fechada (capítulo 1)
  expect(await d(() => (window as any).__detetive.wob.estacionados.liberado)).toBe(false);
  // capítulo 2: abre; pega a bike da rua emprestada
  const r = await page.evaluate(async () => {
    const dt = (window as any).__detetive, w = dt.wob;
    w.ruaLiberada = true;
    const v = w.estacionados.vagas.find((x: any) => x.tipo === 'bike');
    dt.heroi.position.set(v.obj.position.x + 1, v.obj.position.y, v.obj.position.z);
    await new Promise((ok) => setTimeout(ok, 500));
    const inter = w.interacao(); const rotulo = inter?.rotulo; inter?.fazer();
    await new Promise((ok) => setTimeout(ok, 300));
    const montou = dt.marvin.skate && w.veiculo?.nome === 'Bicicleta', possui = dt.progresso.possui('veiculo:bike');
    dt.marvin.skate = false;   // desce (como o K)
    await new Promise((ok) => setTimeout(ok, 600));
    return { rotulo, montou, possui, solto: v.solto, visivel: v.obj.visible, veiculoDepois: w.veiculo?.nome ?? null };
  });
  expect(r.rotulo).toContain('emprestado'); expect(r.montou).toBe(true); expect(r.possui).toBe(false);
  expect(r.solto).toBe(true); expect(r.visivel).toBe(true); expect(r.veiculoDepois).toBeNull();
  expect(erros).toEqual([]);
});

test('veículos: bike antiga do Itaú vira Bike Laranja; patins fazem mortal; bike pedala sem erro', async ({ page }) => {
  test.setTimeout(180_000);
  const erros: string[] = []; page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  await page.evaluate(() => (window as any).__detetive.progresso.importar({ moedas: 0, itens: ['skin:classico', 'skate:preto', 'veiculo:bikeitau'], equip: { veiculo: 'veiculo:bikeitau' }, hab: [], casos: [], conquistas: [], saber: 0 }, Date.now() + 1000));
  expect(await page.evaluate(() => { const p = (window as any).__detetive.progresso; return [p.possui('veiculo:bikelaranja'), p.possui('veiculo:bikeitau'), p.equipado('veiculo')?.nome]; })).toEqual([true, false, 'Bike Laranja']);
  // sobe na bike e pedala
  await page.keyboard.press('k');
  await page.keyboard.down('w'); await page.waitForTimeout(2500);
  await page.screenshot({ path: 'testes/saida/novidades/veiculo-bike.png' });
  await page.keyboard.up('w'); await page.keyboard.press('k');
  // patins: equipa e faz mortal no ar
  const r = await page.evaluate(() => {
    const dt = (window as any).__detetive, p = dt.progresso, l = dt.marvin, passo = (n: number) => { for (let i = 0; i < n; i++) l.animar(1 / 60, 0, 0); };
    p.lojaVeiculos = true; p.ganhar(500);
    p.comprar({ id: 'veiculo:patins', slot: 'veiculo', nome: 'Patins', emoji: '🛼', preco: 110, valor: 'patins' });
    l.skate = true; passo(30);
    l.pular(); passo(3); const ok = l.manobra('mortal'); passo(60);
    const feita = l.manobraFeita; l.manobraFeita = null; passo(60);
    return { ok, feita, possui: p.possui('veiculo:patins') };
  });
  expect(r).toEqual({ ok: true, feita: 'mortal', possui: true });
  expect(erros).toEqual([]);
});
