import { expect, test } from '@playwright/test';
import { entrar } from './util';

test('carros param antes da faixa no vermelho', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveClass(/done/, { timeout: 60_000 });
  await entrar(page, 'Teste');
  // observa 40 s: nenhum carro cruza a linha de uma faixa com sinal vermelho
  const r = await page.evaluate(async () => {
    const d = (window as any).__detetive, s = d.sinal;
    const antes = new Map<number, number>();
    /** carro estava antes da linha de parada com o sinal já vermelho: tinha que parar (entrar no amarelo e terminar de atravessar no vermelho é certo) */
    const deviaParar = new Set<number>();
    let furou = 0, pararam = 0, cruzaramVerde = 0;
    for (let k = 0; k < 160; k++) {
      await new Promise((ok) => setTimeout(ok, 250));
      const gs = d.veiculos();
      d.transito().forEach((e: any, i: number) => {
        if (e.vlt) return;
        const rot = gs[i].rotation.y;
        for (const [j, f] of s.faixas.entries()) {
          if (f.fase < 0 || Math.abs(Math.sin(rot - f.rumo)) > 0.5) continue;   // só quem anda na rua da faixa (não a transversal)
          const dx = e.x - f.x, dz = e.z - f.z, fx = Math.sin(f.rumo), fz = Math.cos(f.rumo);
          const lado = Math.abs(dx * fz - dz * fx), ao = dx * fx + dz * fz;
          if (lado > f.larg / 2 + 1 || Math.abs(ao) > 20) continue;
          const chave = i * 100 + j, prev = antes.get(chave);
          antes.set(chave, ao);
          const sentido = Math.cos(rot - f.rumo) > 0 ? 1 : -1, antesDaLinha = ao * sentido < -6;   // centro do carro ≥ 6 m antes do meio da faixa
          if (s.cor(f) === 'vermelho' && antesDaLinha) deviaParar.add(chave); else if (s.cor(f) !== 'vermelho') deviaParar.delete(chave);
          if (e.parado && Math.abs(ao) < 15) pararam++;
          if (prev !== undefined && Math.sign(prev) !== Math.sign(ao) && Math.abs(prev - ao) < 6) {
            if (s.cor(f) === 'vermelho' && deviaParar.has(chave)) furou++; else cruzaramVerde++;
            deviaParar.delete(chave);
          }
        }
      });
    }
    return { furou, pararam, cruzaramVerde };
  });
  console.log('sinal:', r);
  expect(r.furou).toBe(0);
  expect(r.cruzaramVerde).toBeGreaterThan(0);
});
