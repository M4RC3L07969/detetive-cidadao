import { expect, test } from '@playwright/test';
import { entrar } from './util';

test.setTimeout(400_000);
test('pedestres andam, esperam o sinal, atravessam na faixa e entram em prédios', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 300_000 });
  await entrar(page, 'Teste');
  // simula 3 minutos de rua (sem render), contando o que cada pedestre fez
  const r = await page.evaluate(() => {
    const d = (window as any).__detetive, p = d.pedestresObj, sinal = d.transitoObj.sinal;
    const visto: Record<string, number> = {};
    // jogador parado perto de uma faixa com semáforo (os pedestres em volta dele são reciclados pra perto)
    const f = sinal.faixas.find((x: any) => x.fase >= 0) ?? sinal.faixas[0];
    const perto = { x: f.x + 6, y: 0, z: f.z + 6 } as any;
    let presosNoSinal = 0;
    for (let k = 0; k < 3600; k++) {
      sinal.atualizar(0.05);
      p.atualizar(0.05, k * 0.05, perto, false);
      for (const [e, n] of Object.entries(p.estados())) visto[e] = Math.max(visto[e] ?? 0, n as number);
    }
    for (const q of p.lista) if (q.estado === 'esperar' && q.espera < -40) presosNoSinal++;
    return { visto, presosNoSinal, total: p.lista.length };
  });
  console.log('PEDESTRES', JSON.stringify(r));
  expect(r.visto.atravessar ?? 0).toBeGreaterThan(0);
  expect(r.visto.dentro ?? 0).toBeGreaterThan(0);
  expect(r.presosNoSinal).toBe(0);
});
