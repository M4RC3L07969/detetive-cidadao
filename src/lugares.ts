// Onde as coisas ficam no mapa real: casos, zonas, páginas da CF, placas e pontos de partida.
import type { Local } from './dados';
import type { Mapa, Ponto } from './mapa';

export interface Lugares {
  /** onde o jogador nasce (na calçada em frente ao Convento) */
  inicio: Ponto;
  /** porta do Convento, do lado de fora */
  portaConvento: Ponto;
  casos: Record<Local, Ponto>;
  zonas: [string, number, number, number][];
  paginas: [number, number][];
  placas: { texto: string; w: number; h: number; bg: string; fg: string; x: number; y: number; z: number; ry: number }[];
  barcas: Ponto;
}

export function calcularLugares(m: Mapa): Lugares {
  const p = m.pontos;
  const perto = (a: Ponto, b: Ponto, k: number): Ponto => m.livrePerto(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k);
  const rua = (nome: string, t: number, lado = 1): Ponto => { const r = m.naRua(nome, t, lado); return r ? m.livrePerto(r.x, r.z) : p.chafariz; };

  const casos: Record<Local, Ponto> = {
    paco: m.livrePerto(p.paco.x, p.paco.z),
    arco: m.livrePerto(p.arco.x, p.arco.z),
    barcas: m.livrePerto(p.barcas.x, p.barcas.z),
    praca: perto(p.chafariz, p.paco, 0.45),
    ouvidor: rua('Rua do Ouvidor', 0.7),
    comercio: rua('Travessa do Comércio', 0.5),
    assembleia: rua('Rua da Assembléia', 0.45),
  };

  // zonas: o nome que aparece no topo da tela quando o jogador passa perto
  const zonas: Lugares['zonas'] = [
    ['Convento do Carmo · Central do Cidadão', p.convento.x, p.convento.z, 22],
    ['Igreja do Carmo', p.igreja.x, p.igreja.z, 14],
    ['Paço Imperial', p.paco.x, p.paco.z, 22],
    ['Arco do Teles', p.arco.x, p.arco.z, 12],
    ['Estação das Barcas', p.barcas.x, p.barcas.z, 30],
    ['Palácio Tiradentes', p.tiradentes.x, p.tiradentes.z, 18],
    ['Travessa do Comércio', casos.comercio.x, casos.comercio.z, 14],
    ['Rua do Ouvidor', casos.ouvidor.x, casos.ouvidor.z, 14],
    ['Rua da Assembléia', casos.assembleia.x, casos.assembleia.z, 14],
    ['Praça XV', p.chafariz.x, p.chafariz.z, 70],
  ];

  // 10 páginas espalhadas no caminho entre os marcos (sempre em lugar alcançável)
  const marcos = [p.convento, p.paco, p.arco, p.barcas, p.chafariz, casos.ouvidor, casos.comercio, casos.assembleia, p.tiradentes, p.igreja];
  const paginas = marcos.map((a, i) => {
    const b = marcos[(i + 1) % marcos.length]!, q = perto(a, b, 0.5);
    return [q.x, q.z] as [number, number];
  });

  const placa = (texto: string, w: number, bg: string, fg: string, pt: Ponto, y: number) =>
    ({ texto, w, h: w * 0.16, bg, fg, x: pt.fx ?? pt.x, y, z: pt.fz ?? pt.z, ry: pt.ry ?? 0 });

  const portaConvento: Ponto = { x: p.convento.x, z: p.convento.z, ry: p.convento.ry };
  const frente = p.convento.ry ?? 0;
  return {
    portaConvento,
    inicio: m.livrePerto(p.convento.x + Math.sin(frente) * 4, p.convento.z + Math.cos(frente) * 4),
    casos, zonas, paginas,
    placas: [
      placa('CENTRAL DO CIDADÃO · CONVENTO DO CARMO', 5, '#13233a', '#f2b705', p.convento, 5.0),
      placa('PAÇO IMPERIAL', 4.4, '#ffffff', '#2b6c3f', p.paco, 4.2),
      placa('ESTAÇÃO DAS BARCAS', 6, '#1c6aa3', '#ffffff', p.barcas, 5.2),
      placa('ARCO DO TELES', 4, '#ffffff', '#7a3b12', p.arco, 4.6),
      placa('IGREJA DO CARMO', 4, '#ffffff', '#13233a', p.igreja, 5),
    ],
    barcas: p.barcas,
  };
}
