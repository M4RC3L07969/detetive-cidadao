// Veículos espalhados pelo mapa (pegada Wobbly Life): bikes, patinetes, patins, skates e rolimãs largados nas calçadas.
// Chega perto e aperta E: o Marvin pega EMPRESTADO. Ao descer (K) o veículo fica onde ele parou, e se o Marvin se afastar
// demais (80 m) ele volta pro lugar de origem. Só aparecem a partir do capítulo 2.
import * as THREE from 'three';
import { scene } from '../motor';
import { dist2, semente, type Ctx, type Interacao } from './ctx';
import { modeloVeiculo } from './veiculos';

/** quem pegou o veículo emprestado chama isso quando desce (ou entra num prédio) */
export interface Origem { soltar(x: number, z: number, rumo: number, dentro: boolean): void }

export interface Vaga extends Origem { tipo: string; obj: THREE.Group; casa: { x: number; y: number; z: number; rumo: number }; solto: boolean; pego: boolean }

const NOMES: Record<string, string> = { bike: '🚲 bicicleta', patinete: '🛴 patinete', patins: '🛼 patins', skate: '🛹 skate', rolima: '🛷 carrinho de rolimã', bikelaranja: '🧡 Bike Laranja' };
const ALCANCE = 2.6, LONGE = 80;

export class Estacionados {
  /** (público só pros testes) */
  readonly vagas: Vaga[] = [];
  liberado = false;

  constructor(private c: Ctx, private emprestar: (id: string, origem: Origem) => void) {
    const r = semente(4242), m = c.mapa, raio = m.dados.raio * 0.9, tipos = ['bike', 'patinete', 'skate', 'patins', 'rolima', 'bike', 'patinete', 'skate'];
    const usados: { x: number; z: number }[] = [];
    for (let i = 0, tent = 0; usados.length < 28 && tent < 400; tent++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * raio, l = m.livreNaCalcada(Math.cos(a) * d, Math.sin(a) * d);
      if (usados.some((u) => dist2(u, l) < 28) || m.bloqueado(l.x, l.z, 0.9) || m.alturaChao(l.x, l.z) < -0.2) continue;
      usados.push({ x: l.x, z: l.z });
      // encostado paralelo à rua mais perto (num sentido ou no outro); em praça sem rua, ângulo livre
      const rua = m.rumoDaRua(l.x, l.z);
      this.registrar(tipos[i++ % tipos.length]!, l.x, l.z, rua === null ? r() * Math.PI * 2 : rua + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.2);
    }
    this.mostrar(false);
  }

  /** põe um veículo parado no mundo (também usado pelas estações) */
  registrar(tipo: string, x: number, z: number, rumo: number, escala = 1): void {
    const obj = modeloVeiculo(tipo), y = this.c.mapa.alturaChao(x, z);
    obj.scale.setScalar(escala); obj.position.set(x, y + 0.02, z); obj.rotation.y = rumo; scene.add(obj);
    const v: Vaga = {
      tipo, obj, casa: { x, y: y + 0.02, z, rumo }, solto: false, pego: false,
      soltar: (px, pz, prumo, dentro) => {
        v.pego = false;
        if (dentro) { this.voltar(v); return; }
        obj.position.set(px, this.c.mapa.alturaChao(px, pz) + 0.02, pz); obj.rotation.y = prumo; v.solto = true; obj.visible = this.liberado;
      },
    };
    this.vagas.push(v);
  }

  private voltar(v: Vaga): void { v.solto = false; v.obj.position.set(v.casa.x, v.casa.y, v.casa.z); v.obj.rotation.y = v.casa.rumo; v.obj.visible = this.liberado && !v.pego; }

  mostrar(b: boolean): void { this.liberado = b; for (const v of this.vagas) v.obj.visible = b && !v.pego; }

  atualizar(): void {
    const h = this.c.heroi.position;
    for (const v of this.vagas) if (v.solto && !v.pego && dist2(v.obj.position, h) > LONGE) this.voltar(v);
  }

  interacao(): Interacao | null {
    const { c } = this;
    if (!this.liberado || c.dentro() || !c.ativo() || c.marvin.skate || !c.marvin.noChao) return null;
    const h = c.heroi.position;
    let melhor: Vaga | null = null, md = ALCANCE;
    for (const v of this.vagas) { if (v.pego || !v.obj.visible) continue; const d = dist2(v.obj.position, h); if (d < md) { md = d; melhor = v; } }
    if (!melhor) return null;
    const v = melhor;
    return { rotulo: `E · Pegar ${NOMES[v.tipo] ?? v.tipo} emprestado`, fazer: () => this.pegar(v), dist: md };
  }

  private pegar(v: Vaga): void {
    v.pego = true; v.obj.visible = false;
    this.emprestar(v.tipo === 'skate' ? '' : v.tipo, v);
    this.c.notinha('🔑 Emprestado! K desce e deixa ele aqui; se você se afastar muito, ele volta pro lugar.', 'var(--ink)');
  }
}
