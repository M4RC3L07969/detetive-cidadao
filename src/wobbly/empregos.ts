// Empregos rápidos e meio caóticos (pegada Wobbly Life): cada um tem um chefe com 💼 na rua.
// Entregador de processos, guia turístico, vendedor de mate, gari, motorneiro do VLT e entregador de pizza. Pagam moedas.
import * as THREE from 'three';
import { ctex, scene } from '../motor';
import { pessoa, type Boneco } from '../personagens';
import { Caminho, vlt } from '../transito';
import type { FaixaJson } from '../sinalizacao';
import { dist2, type Ctx, type Interacao } from './ctx';
import type { Objeto, Objetos } from './objetos';

type Id = 'entregador' | 'guia' | 'vendedor' | 'gari' | 'motorneiro' | 'pizza';
interface P { x: number; z: number }
/** VLT do motorneiro: anda no trilho na mão certa (o OSM desenha cada trilho no sentido de marcha) */
interface Bonde {
  g: THREE.Group; c: Caminho; s: number; vel: number; comp: number;
  paradas: { s: number; feita: boolean; px: number; pz: number }[]; acertos: number;
  /** segundos de portas abertas (embarque/desembarque) e em qual parada */
  embarque: number; servindo: number; passageiros: number;
  /** sinais (faixas com semáforo) que cortam o trilho à frente */
  sinais: { s: number; f: FaixaJson; passou: boolean; poste: THREE.Group; luz: THREE.Mesh }[];
  multas: number; esperaSino: number; subiaAntes: boolean; abaixavaAntes: boolean;
  gente: { b: Boneco; de: P; para: P; t: number; dur: number }[];
}
interface Chefe { id: Id; nome: string; emoji: string; premio: string; pos: P; b: Boneco; marca: THREE.Sprite }

const marcaEmprego = new THREE.SpriteMaterial({
  map: ctex(64, 64, (g) => { g.fillStyle = '#f2b705'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#13233a'; g.stroke(); g.font = '30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💼', 32, 34); }),
  depthTest: false,
});

/** "ao Paço", "à Defensoria": artigo certo pro nome do lugar */
const FEM = /^(Defensoria|Igreja|Estação)/;
const ao = (nome: string) => (FEM.test(nome) ? `à ${nome}` : `ao ${nome}`);
const DESTINOS: Record<string, string> = { defensoria: 'Defensoria Pública', mprj: 'MPRJ', mpt: 'MPT', mpf: 'MPF', paco: 'Paço Imperial', tiradentes: 'Palácio Tiradentes', convento: 'Convento do Carmo', arco: 'Arco do Teles', igreja: 'Igreja do Carmo', barcas: 'Estação das Barcas', chafariz: 'Chafariz do Mestre Valentim' };

export class Empregos {
  private chefes: Chefe[] = [];
  private atual: Id | null = null;
  private tempo = 0;
  private hud: HTMLDivElement;
  /** estado do emprego em andamento */
  private destino: (P & { nome: string }) | null = null;
  private pilha: Objeto | null = null;
  private papeis: Objeto[] = [];
  private turista: { b: Boneco; parado: number; perdido: boolean; prox: number } | null = null;
  private vendas = 0; private esperaVenda = 0; private grito = 0;
  private lixos: Objeto[] = []; private recolhidos = 0; private vassoura: THREE.Group | null = null;
  private bonde: Bonde | null = null;
  private galao: Objeto | null = null;
  /** pizza: a caixa, o cliente esperando e quantas vezes ela caiu (cada queda amassa e desconta) */
  private pizza: Objeto | null = null; private cliente: Boneco | null = null; private amassos = 0; private segurava = false;

  constructor(private c: Ctx, private obj: Objetos) {
    this.hud = document.createElement('div'); this.hud.id = 'emprego'; this.hud.hidden = true;
    Object.assign(this.hud.style, { position: 'fixed', left: '50%', top: '64px', transform: 'translateX(-50%)', zIndex: '15', background: 'rgba(19,35,58,.92)', color: '#fff', padding: '8px 14px', borderRadius: '16px', font: '700 14px Inter, sans-serif', textAlign: 'center', maxWidth: 'calc(100vw - 32px)', boxShadow: '0 4px 14px rgba(0,0,0,.25)', pointerEvents: 'none' });
    document.body.append(this.hud);
    const p = c.mapa.pontos;
    const perto = (q: P, dx: number, dz: number) => c.mapa.livreNaCalcada(q.x + dx, q.z + dz);
    const plat = c.mapa.dados.paradasVlt?.[0];
    const lista: [Id, string, string, string, P][] = [
      ['entregador', 'Entregador de processos', '📦', 'até R$ 30', perto(p.pge, 3, 3)],
      ['guia', 'Guia turístico', '📸', 'até R$ 25', perto(p.chafariz, 5, -4)],
      ['vendedor', 'Vendedor de mate', '🧉', 'R$ 2 por venda', perto(p.barcas, -6, 5)],
      ['gari', 'Gari do Centro', '🧹', 'até R$ 40', perto(p.chafariz, -6, 6)],
      ['pizza', 'Entregador de pizza', '🍕', 'até R$ 35', perto(p.arco, -5, 5)],
    ];
    if (plat) lista.push(['motorneiro', 'Motorneiro do VLT', '🚋', 'até R$ 35', c.mapa.livreNaCalcada(plat[0] + 3, plat[1] + 3)]);
    for (const [id, nome, emoji, premio, pos] of lista) {
      const b = pessoa(id === 'gari' ? 0xff7b00 : id === 'motorneiro' ? 0x1aa6b7 : id === 'pizza' ? 0xd62828 : 0x13233a, 0x8d5524, 0x2b1b10, 0x2b3a55, id === 'gari' ? { bone: 0xff7b00 } : { bone: 0xf2b705 });
      b.grupo.position.set(pos.x, c.mapa.alturaChao(pos.x, pos.z), pos.z); scene.add(b.grupo);
      c.mapa.obstaculos.push({ x: pos.x, z: pos.z, r: 0.3 });
      const marca = new THREE.Sprite(marcaEmprego); marca.scale.set(0.75, 0.75, 1); marca.position.set(pos.x, 2.6, pos.z); marca.renderOrder = 6; scene.add(marca);
      this.chefes.push({ id, nome, emoji, premio, pos, b, marca });
    }
  }

  get trabalhando(): boolean { return !!this.atual; }
  /** dirigindo o VLT: o Marvin não anda sozinho */
  get dirigindo(): boolean { return this.atual === 'motorneiro'; }
  /** chefes pro minimapa */
  get pontos(): P[] { return this.chefes.map((h) => h.pos); }
  /** chefes com nome e emoji (legenda do mapa completo) */
  get lugares(): { nome: string; emoji: string; x: number; z: number }[] { return this.chefes.map((h) => ({ nome: h.nome, emoji: h.emoji, x: h.pos.x, z: h.pos.z })); }

  interacao(): Interacao | null {
    if (this.c.dentro()) return null;
    const bo = this.bonde;
    if (this.atual === 'motorneiro' && bo) {
      if (Math.abs(bo.vel) > 0.3 || bo.embarque > 0) return null;
      const pago = Math.max(0, bo.acertos * 8 - bo.multas * 3);
      return { rotulo: '🚪 Sair do VLT (encerra o turno)', fazer: () => this.terminar(bo.acertos > 0, `Turno encerrado: ${bo.acertos} paradas, ${bo.passageiros} passageiros${bo.multas ? `, ${bo.multas} multa(s)` : ''}.`, pago), dist: 0 };
    }
    const h = this.c.heroi.position;
    if (this.atual === 'vendedor' && this.galao && this.obj.segurado === this.galao && this.esperaVenda <= 0) {
      const freguês = this.c.pedestres.posicoes().find((pe) => Math.hypot(pe.x - h.x, pe.z - h.z) < 2.6);
      if (freguês) return { rotulo: '🧉 Oferecer mate', fazer: () => this.vender(), dist: 1 };
    }
    for (const ch of this.chefes) {
      const d = dist2(ch.pos, h); if (d > 2.6) continue;
      if (this.atual === ch.id) return { rotulo: `🛑 Largar o emprego · ${ch.nome}`, fazer: () => this.terminar(false, 'Você largou o emprego.'), dist: d };
      if (this.atual) return null;
      return { rotulo: `💼 Trabalhar · ${ch.nome} (${ch.premio})`, fazer: () => this.comecar(ch), dist: d };
    }
    return null;
  }

  /** pra onde o minimapa aponta */
  alvo(): P | null {
    if (!this.atual) return null;
    if (this.atual === 'entregador') {
      const solto = this.papeis[0]; if (solto) return { x: solto.g.position.x, z: solto.g.position.z };
      if (this.pilha && this.obj.segurado !== this.pilha) return { x: this.pilha.g.position.x, z: this.pilha.g.position.z };
      return this.destino;
    }
    if (this.atual === 'guia' && this.turista?.perdido) return { x: this.turista.b.grupo.position.x, z: this.turista.b.grupo.position.z };
    if (this.atual === 'gari') {
      const h = this.c.heroi.position; let m: Objeto | null = null, dm = Infinity;
      for (const l of this.lixos) { const d = dist2(l.g.position, h); if (d < dm) { dm = d; m = l; } }
      return m ? { x: m.g.position.x, z: m.g.position.z } : null;
    }
    return this.destino;
  }

  private sortearDestino(evitar: P, min = 40): P & { nome: string } {
    const ops = Object.entries(DESTINOS).map(([k, nome]) => ({ nome, p: this.c.mapa.pontos[k as keyof typeof this.c.mapa.pontos] as P | undefined }))
      .filter((o): o is { nome: string; p: P } => !!o.p && dist2(o.p, evitar) > min);
    const o = ops[Math.floor(Math.random() * ops.length)] ?? { nome: 'Chafariz', p: this.c.mapa.pontos.chafariz };
    return { ...this.c.mapa.livreNaCalcada(o.p.x, o.p.z), nome: o.nome };
  }

  private comecar(ch: Chefe): void {
    const { c } = this, h = c.heroi.position;
    this.atual = ch.id; this.hud.hidden = false;
    c.som.tagarelar(7, 0.9);
    if (ch.id === 'entregador') {
      this.destino = this.sortearDestino(ch.pos); this.tempo = 120;
      if (this.obj.segurado) this.obj.segurado = null;
      this.pilha = this.obj.criar('processos', h.x, h.z, { temporario: true }); this.obj.segurado = this.pilha;
      c.falar(`${ch.emoji} Chefe da expedição`, `Leva essa pilha ${ao(this.destino.nome)}! Sem correr, que os papéis voam!`, 0.9);
    } else if (ch.id === 'guia') {
      this.destino = this.sortearDestino(ch.pos, 30); this.tempo = 150;
      const b = pessoa([0xff5c8a, 0xffd166, 0x48cae4][Math.floor(Math.random() * 3)]!, 0xf1c27d, 0xc9a227, 0x2b3a55, { camera: true, chapeu: 0xe8c77a, bermuda: true });
      b.grupo.position.set(ch.pos.x + 1, 0, ch.pos.z + 1); scene.add(b.grupo);
      this.turista = { b, parado: 0, perdido: false, prox: 10 + Math.random() * 8 };
      c.falar('📸 Turista', `Hello! Me leva ${ao(this.destino.nome)}? Eu vou atrás de você.`, 1.2);
    } else if (ch.id === 'vendedor') {
      this.tempo = 75; this.vendas = 0; this.esperaVenda = 0; this.grito = 2;
      if (this.obj.segurado) this.obj.segurado = null;
      this.galao = this.obj.criar('galao', h.x, h.z, { temporario: true }); this.obj.segurado = this.galao;
      c.falar(`${ch.emoji} Dona Cida do mate`, 'Segura o galão e chega perto do povo! Aperta o botão pra oferecer.', 0.8);
    } else if (ch.id === 'gari') {
      this.tempo = 100; this.recolhidos = 0;
      const base = c.mapa.pontos.chafariz;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 26, l = c.mapa.livreNaCalcada(base.x + Math.cos(a) * d, base.z + Math.sin(a) * d);
        const o = this.obj.criar('lixo', l.x, l.z, { temporario: true, fixo: true, aoTocar: (x) => this.recolher(x) });
        this.lixos.push(o);
      }
      this.vassoura = new THREE.Group();
      const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a45 })); cabo.position.y = 0.7; this.vassoura.add(cabo);
      const cerdas = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.12), new THREE.MeshStandardMaterial({ color: 0xf2c200 })); cerdas.position.y = 0.05; this.vassoura.add(cerdas);
      this.vassoura.position.set(0.35, 0, 0.5); this.vassoura.rotation.x = -0.5; c.heroi.add(this.vassoura);
      c.falar(`${ch.emoji} Seu Tião da Comlurb`, 'A praça tá uma bagunça! Varre tudo que tiver no chão em volta do chafariz.', 0.75);
    } else if (ch.id === 'pizza') {
      this.destino = this.sortearDestino(ch.pos, 50); this.tempo = 90; this.amassos = 0; this.segurava = true;
      if (this.obj.segurado) this.obj.segurado = null;
      this.pizza = this.obj.criar('caixa', h.x, h.z, { temporario: true }); this.pizza.g.scale.set(1.3, 0.3, 1.3); this.obj.segurado = this.pizza;
      // cliente acenando no destino, com balãozinho de fome
      const cl = pessoa(0x48cae4, 0xf1c27d, 0x2b1b10, 0x2b3a55, { bermuda: true });
      cl.grupo.position.set(this.destino.x, c.mapa.alturaChao(this.destino.x, this.destino.z), this.destino.z); scene.add(cl.grupo); this.cliente = cl;
      c.falar(`${ch.emoji} Seu Giuseppe da pizzaria`, `Pizza quentinha pro cliente ${ao(this.destino.nome)}! Se cair, amassa. Pega uma bike que é mais rápido!`, 0.85);
    } else if (ch.id === 'motorneiro') {
      if (!this.montarBonde()) { this.terminar(false, 'O VLT está na garagem agora.'); return; }
      this.tempo = 180;
      c.falar(`${ch.emoji} Supervisora do VLT`, 'W acelera, S freia (parado, S dá ré). Pare na parada e espere o embarque. Espaço/↑ toca o sino, respeite o sinal. Parado: C/⤓ troca de cabine e E sai.', 1.1);
    }
  }

  private montarBonde(): boolean {
    const { c } = this, h = c.heroi.position;
    // trilho mais perto do Marvin, sempre no sentido desenhado (= sentido de marcha, mão certa)
    let melhor: Caminho | null = null, sm = 0, dm = Infinity;
    const v = new THREE.Vector3();
    for (const pts of c.mapa.dados.vlt) {
      if (pts.length < 2) continue;
      const cm = new Caminho(pts); if (cm.comp < 120) continue;
      for (let s = 0; s < cm.comp - 80; s += 4) { cm.em(s, 0, v); const d = Math.hypot(v.x - h.x, v.z - h.z); if (d < dm) { dm = d; melhor = cm; sm = s; } }
    }
    if (!melhor) return false;
    const m = vlt(); scene.add(m.g);
    this.bonde = { g: m.g, c: melhor, s: Math.max(m.comp / 2, sm), vel: 0, comp: m.comp, paradas: [], acertos: 0, embarque: 0, servindo: -1, passageiros: 0,
      sinais: [], multas: 0, esperaSino: 0, subiaAntes: false, abaixavaAntes: false, gente: [] };
    this.prepararTrilho();
    c.marvin.grupo.scale.setScalar(0.001);   // Marvin “dentro” da cabine
    c.transito.vltExtra = { g: m.g, comp: m.comp };   // os VLTs do trânsito enxergam este e esperam
    return true;
  }

  /** paradas e sinais que estão à frente no trilho atual */
  private prepararTrilho(): void {
    const b = this.bonde!, c = this.c, v = new THREE.Vector3();
    const perto = (px: number, pz: number, raio: number) => {
      let bs = -1, bd = raio;
      for (let s = 0; s < b.c.comp; s += 2) { b.c.em(s, 0, v); const d = Math.hypot(v.x - px, v.z - pz); if (d < bd) { bd = d; bs = s; } }
      return bs;
    };
    b.paradas = [];
    for (const [px, pz] of c.mapa.dados.paradasVlt ?? []) { const ps = perto(px, pz, 9); if (ps > b.s + 15) b.paradas.push({ s: ps, feita: false, px, pz }); }
    b.paradas.sort((x, y) => x.s - y.s); b.paradas = b.paradas.slice(0, 4);
    for (const si of b.sinais) si.poste.removeFromParent();
    b.sinais = [];
    for (const f of c.transito.sinal.faixas) {
      if (f.fase < 0) continue;
      const fs = perto(f.x, f.z, 4); if (fs < b.s + 5) continue;
      // poste do sinal do VLT ao lado do trilho, um pouco antes da faixa
      const pos = new THREE.Vector3(), rumo = b.c.em(fs - 4, 2.2, pos), poste = new THREE.Group();
      const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x2a2f36 })); haste.position.y = 1.3; poste.add(haste);
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.18), new THREE.MeshStandardMaterial({ color: 0x15181c })); caixa.position.y = 2.75; poste.add(caixa);
      const luz = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), new THREE.MeshBasicMaterial({ color: 0x2bff6a })); luz.position.set(0, 2.75, -0.1); luz.rotation.y = Math.PI; poste.add(luz);
      poste.position.set(pos.x, c.mapa.alturaChao(pos.x, pos.z), pos.z); poste.rotation.y = rumo; scene.add(poste);
      b.sinais.push({ s: fs, f, passou: false, poste, luz });
    }
    b.sinais.sort((x, y) => x.s - y.s);
  }

  /** troca de cabine: passa pro trilho do sentido oposto ao lado (via dupla) ou volta no mesmo trilho (via singela) */
  private trocarCabine(): void {
    const b = this.bonde!, c = this.c, aqui = new THREE.Vector3(), v = new THREE.Vector3();
    const rumo = b.c.em(b.s, 0, aqui), fx = Math.sin(rumo), fz = Math.cos(rumo);
    let melhor: { cm: Caminho; s: number; d: number } | null = null;
    for (const pts of c.mapa.dados.vlt) {
      if (pts.length < 2) continue;
      const cm = new Caminho(pts); if (cm.comp < 40) continue;
      for (let s = 0; s < cm.comp; s += 2) {
        const r = cm.em(s, 0, v), d = Math.hypot(v.x - aqui.x, v.z - aqui.z);
        if (d > 1.5 && d < 7 && Math.sin(r) * fx + Math.cos(r) * fz < -0.7 && (!melhor || d < melhor.d)) melhor = { cm, s, d };
      }
    }
    if (melhor) { b.c = melhor.cm; b.s = Math.max(b.comp / 2, Math.min(melhor.cm.comp - b.comp / 2, melhor.s)); }
    else { const inv = new Caminho([...b.c.pts].reverse()); b.s = inv.comp - b.s; b.c = inv; }
    b.vel = 0;
    this.prepararTrilho();
    c.som.boing(0.2);
    c.notinha(melhor ? '🔁 Cabine trocada: agora no trilho do outro sentido' : '🔁 Cabine trocada: voltando pela mesma via', 'var(--ok)');
  }

  /** embarque/desembarque: passageiros andando entre a plataforma e as portas */
  private gentePorta(px: number, pz: number): void {
    const b = this.bonde!, c = this.c, v = new THREE.Vector3();
    const rumo = b.c.em(b.s, 0, v), fx = Math.sin(rumo), fz = Math.cos(rumo);
    const lado = Math.sign((px - v.x) * fz - (pz - v.z) * fx) || 1;   // de que lado do VLT fica a plataforma
    const nx = fz * lado, nz = -fx * lado;
    const cores = [0xe63946, 0x2a9d8f, 0xf4a261, 0x6d597a, 0x457b9d, 0xffb703];
    const sobe = 2 + Math.floor(Math.random() * 4), desce = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < sobe + desce; i++) {
      const k = (i % 3 - 1) * 7, porta = { x: v.x + fx * k + nx * 1.5, z: v.z + fz * k + nz * 1.5 };
      const fora = { x: v.x + fx * (k + (Math.random() - 0.5) * 4) + nx * (4 + Math.random() * 2.5), z: v.z + fz * (k + (Math.random() - 0.5) * 4) + nz * (4 + Math.random() * 2.5) };
      const pe = pessoa(cores[i % cores.length]!, [0xc68642, 0xf1c27d, 0x8d5524][i % 3]!);
      const entra = i < sobe, de = entra ? fora : porta, para = entra ? porta : fora;
      pe.grupo.position.set(de.x, c.mapa.alturaChao(de.x, de.z), de.z); pe.grupo.rotation.y = Math.atan2(para.x - de.x, para.z - de.z); scene.add(pe.grupo);
      b.gente.push({ b: pe, de, para, t: -i * 0.35, dur: 2.2 });
    }
    b.passageiros += sobe;
    c.notinha(`🚪 Portas abertas: ${sobe} embarcando, ${desce} descendo`, 'var(--ok)');
  }

  private vender(): void {
    const { c } = this;
    this.esperaVenda = 1.4;
    if (Math.random() < 0.6) {
      this.vendas++; c.progresso.ganhar(2); c.som.plim();
      c.falar('🙂 Freguês', ['Me vê um mate com limão!', 'Um Globo de sal, por favor!', 'Tá geladinho? Então quero dois!', 'Opa, um mate pra viagem!'][Math.floor(Math.random() * 4)]!, 1 + Math.random() * 0.4);
      c.diaria('venda');
    } else c.falar('🙄 Pedestre', ['Não, obrigado!', 'Tô com pressa!', 'Já tomei um!'][Math.floor(Math.random() * 3)]!, 1.2);
  }

  private recolher(o: Objeto): void {
    this.obj.remover(o); this.lixos = this.lixos.filter((x) => x !== o);
    this.recolhidos++; this.c.som.boing(0.1);
    if (!this.lixos.length) this.terminar(true, `Praça limpinha! ${this.recolhidos} lixos recolhidos.`, 2 * this.recolhidos + 12);
  }

  private terminar(ok: boolean, msg: string, moedas = 0): void {
    const { c } = this;
    if (ok && moedas > 0) { c.progresso.ganhar(moedas); c.ganharXp(40); c.som.plim(); c.marvin.comemorar(); c.diaria('emprego'); }
    c.avisar(`${ok ? '💼' : '🛑'} ${msg}${moedas > 0 ? ` · +R$ ${moedas}` : ''}`, ok ? 'var(--ok)' : 'var(--ink)');
    for (const o of [...this.obj.lista]) if (o.temporario) this.obj.remover(o);
    this.pilha = null; this.papeis = []; this.lixos = []; this.galao = null; this.destino = null; this.pizza = null;
    this.cliente?.grupo.removeFromParent(); this.cliente = null;
    if (this.turista) { this.turista.b.grupo.removeFromParent(); this.turista = null; }
    this.vassoura?.removeFromParent(); this.vassoura = null;
    if (this.bonde) {
      for (const si of this.bonde.sinais) si.poste.removeFromParent();
      for (const g of this.bonde.gente) g.b.grupo.removeFromParent();
      c.transito.vltExtra = null;
      this.bonde.g.removeFromParent();
      const p = c.mapa.livreNaCalcada(c.heroi.position.x, c.heroi.position.z); c.heroi.position.set(p.x, 0, p.z);
      c.marvin.grupo.scale.setScalar(1); this.bonde = null;
    }
    this.atual = null; this.hud.hidden = true;
  }

  atualizar(dt: number, t: number, velMarvin: number): void {
    // chefes acenam e o 💼 flutua
    for (const ch of this.chefes) {
      const longe = dist2(ch.pos, this.c.heroi.position) > 90;
      ch.b.grupo.visible = !longe;
      ch.marca.visible = !longe && !this.c.dentro() && this.atual !== ch.id;
      if (longe) continue;
      ch.marca.position.y = 2.6 + Math.sin(t * 3 + ch.pos.x) * 0.12;
      const d = dist2(ch.pos, this.c.heroi.position);
      if (d < 12) ch.b.grupo.rotation.y = Math.atan2(this.c.heroi.position.x - ch.pos.x, this.c.heroi.position.z - ch.pos.z);
      ch.b.bracos[1]!.rotation.z = d < 6 ? -2.4 + Math.sin(t * 8) * 0.4 : 0;
    }
    if (!this.atual || !this.c.ativo()) return;
    if (this.c.dentro() && this.atual !== 'motorneiro') { this.terminar(false, 'Você saiu do serviço.'); return; }
    this.tempo -= dt;
    if (this.tempo <= 0) {
      if (this.atual === 'vendedor') this.terminar(this.vendas > 0, `Fim do turno! ${this.vendas} vendas.`);
      else if (this.atual === 'gari') this.terminar(this.recolhidos > 0, `Acabou o tempo: ${this.recolhidos} lixos recolhidos.`, this.recolhidos * 2);
      else if (this.atual === 'motorneiro') this.terminar(!!this.bonde?.acertos, `Fim do turno: ${this.bonde?.acertos ?? 0} paradas certinhas.`, (this.bonde?.acertos ?? 0) * 8);
      else this.terminar(false, 'O tempo acabou!');
      return;
    }
    const h = this.c.heroi.position, rel = `⏱ ${Math.ceil(this.tempo)} s`;
    switch (this.atual) {
      case 'entregador': {
        // correndo ou de skate rápido: os papéis voam da pilha
        if (this.pilha && this.obj.segurado === this.pilha && (velMarvin > 8 || (this.c.ctl.correndo && velMarvin > 4)) && Math.random() < dt * 0.9) {
          const a = Math.random() * Math.PI * 2;
          const papel = this.obj.criar('papel', h.x, h.z, { temporario: true, fixo: true, aoTocar: (o) => { this.obj.remover(o); this.papeis = this.papeis.filter((x) => x !== o); this.c.som.boing(0.08); } });
          papel.g.position.y = h.y + 1.2; papel.vel.set(Math.cos(a) * 4, 5, Math.sin(a) * 4); papel.giro.set(4, 6, 3);
          this.papeis.push(papel); this.c.som.vupt(); this.c.notinha('📄 Um papel voou! Pegue de volta', 'var(--bad)');
        }
        const pilhaNoDestino = this.pilha && this.destino && dist2(this.pilha.g.position, this.destino) < 4;
        if (pilhaNoDestino && !this.papeis.length) {
          const pago = 18 + Math.round(this.tempo / 10);
          this.terminar(true, `Processos entregues: ${this.destino!.nome}!`, pago); return;
        }
        if (pilhaNoDestino && this.papeis.length && Math.random() < dt * 0.3) this.c.notinha(`📄 Falta${this.papeis.length > 1 ? 'm' : ''} ${this.papeis.length} papel(is) que voaram`, 'var(--ink)');
        this.hud.textContent = `📦 Leve a pilha ${ao(this.destino?.nome ?? '')} · ${this.papeis.length ? `📄 ${this.papeis.length} voando · ` : ''}${this.obj.segurado !== this.pilha ? '✋ pegue a pilha (F) · ' : ''}${rel}`;
        break;
      }
      case 'pizza': {
        const seg = this.obj.segurado === this.pizza;
        if (this.segurava && !seg && this.pizza && this.obj.lista.includes(this.pizza)) {   // largou/caiu: amassou
          this.amassos++; this.c.notinha(`🍕 A pizza caiu! (${this.amassos}× amassada)`, 'var(--bad)');
        }
        this.segurava = seg;
        if (this.cliente) {   // cliente acena pro Marvin
          const g = this.cliente.grupo; g.rotation.y = Math.atan2(h.x - g.position.x, h.z - g.position.z);
          this.cliente.bracos[1]!.rotation.z = -2.4 + Math.sin(t * 9) * 0.5;
        }
        if (this.pizza && this.destino && dist2(this.pizza.g.position, this.destino) < 3.5) {
          const pago = Math.max(5, 20 + Math.round(this.tempo / 6) - this.amassos * 6);
          this.terminar(true, this.amassos ? `Pizza entregue… meio amassada (${this.amassos}×)` : 'Pizza entregue inteirinha!', pago); return;
        }
        this.hud.textContent = `🍕 Leve a pizza ${ao(this.destino?.nome ?? '')} · ${seg ? '' : '✋ pegue a pizza (F) · '}${this.amassos ? `amassou ${this.amassos}× · ` : ''}${rel}`;
        break;
      }
      case 'guia': {
        const tu = this.turista!, p = tu.b.grupo.position, d = dist2(p, h);
        if (tu.perdido) { if (d < 3) { tu.perdido = false; this.c.falar('📸 Turista', 'Ah, aí está você! Pensei que tinha me perdido!', 1.2); } }
        else if (d > 20) { tu.perdido = true; this.c.som.tagarelar(5, 1.3); this.c.notinha('😟 O turista se perdeu! Volte pra buscar', 'var(--bad)'); }
        else if (tu.parado > 0) { tu.parado -= dt; tu.b.grupo.rotation.y += dt * 0.6; }
        else {
          tu.prox -= dt;
          if (tu.prox <= 0) { tu.parado = 4; tu.prox = 12 + Math.random() * 10; this.c.falar('📸 Turista', ['Wow! Que prédio lindo! Só uma foto!', 'Espera! Um pombo! Foto!', 'Selfie com o VLT!'][Math.floor(Math.random() * 3)]!, 1.3); }
          else if (d > 2.2) {
            const v = Math.min(6.5, d * 1.4), nx = p.x + ((h.x - p.x) / d) * v * dt, nz = p.z + ((h.z - p.z) / d) * v * dt;
            p.set(nx, this.c.mapa.alturaChao(nx, nz), nz); tu.b.grupo.rotation.y = Math.atan2(h.x - p.x, h.z - p.z);
            const sw = Math.sin(t * 10) * 0.6; tu.b.pernas[0]!.rotation.x = sw; tu.b.pernas[1]!.rotation.x = -sw; tu.b.bracos[0]!.rotation.x = -sw;
          }
        }
        if (this.destino && dist2(p, this.destino) < 7) { this.terminar(true, `O turista amou: ${this.destino.nome}!`, 15 + Math.round(this.tempo / 15)); return; }
        this.hud.textContent = `📸 Leve o turista ${ao(this.destino?.nome ?? '')}${tu.perdido ? ' · 😟 ele se perdeu!' : tu.parado > 0 ? ' · tirando foto…' : ''} · ${rel}`;
        break;
      }
      case 'vendedor': {
        this.esperaVenda -= dt; this.grito -= dt;
        if (this.grito <= 0) { this.grito = 7; this.c.falar('🧔 Marvin', ['Ó o mate! Ó o Globo!', 'Mate gelado, biscoito Globo!', 'Olha o mate, freguesia!'][Math.floor(Math.random() * 3)]!, 1.1); }
        this.hud.textContent = `🧉 Venda mate pros pedestres · ${this.vendas} vendas · ${this.obj.segurado !== this.galao ? '✋ pegue o galão (F) · ' : ''}${rel}`;
        break;
      }
      case 'gari': {
        if (this.vassoura) this.vassoura.rotation.z = Math.sin(t * (velMarvin > 0.5 ? 10 : 2)) * 0.5;
        this.hud.textContent = `🧹 Recolha o lixo da praça · ${this.recolhidos}/${this.recolhidos + this.lixos.length} · ${rel}`;
        break;
      }
      case 'motorneiro': {
        const b = this.bonde!, ctl = this.c.ctl, dir = ctl.direcao(), frente = -dir.z;
        // botões de toque/teclas com borda: sino (Espaço/↑) e troca de cabine (C/⤓, parado)
        const sobe = ctl.subindo, abaixa = ctl.abaixado;
        b.esperaSino -= dt;
        if (sobe && !b.subiaAntes && b.esperaSino <= 0) { this.c.som.sinoVlt(1, 0); b.esperaSino = 0.8; }
        if (abaixa && !b.abaixavaAntes && Math.abs(b.vel) < 0.3 && b.embarque <= 0) this.trocarCabine();
        b.subiaAntes = sobe; b.abaixavaAntes = abaixa;
        // portas abertas: não anda; se arrancar antes, multa
        if (b.embarque > 0) {
          b.embarque -= dt; b.vel = 0;
          if (frente > 0.2 && b.embarque > 0.4) { b.embarque = 0; b.multas++; this.c.som.tagarelar(6, 1.3); this.c.notinha('😱 Arrancou com a porta aberta! −R$ 3', 'var(--bad)'); }
          else if (b.embarque <= 0) { this.c.som.sinoVlt(1, 0); this.c.notinha('🔔 Portas fechadas: pode seguir', 'var(--ok)'); }
        } else {
          // W acelera · S freia; parado, S dá ré devagar · solto, vai parando
          const acel = frente > 0.2 ? 2.5 : frente < -0.2 ? (b.vel > 0.3 ? -6 : -1.2) : -Math.sign(b.vel) * Math.min(Math.abs(b.vel) / Math.max(dt, 1e-3), 0.5);
          b.vel = Math.max(-2.5, Math.min(11, b.vel + acel * dt));
        }
        // VLT do trânsito na frente (ou atrás, de ré): parede no trilho; rápido demais = batida
        const ns = Math.max(b.comp / 2, Math.min(b.c.comp - b.comp / 2, b.s + b.vel * dt)), ponta = new THREE.Vector3();
        b.c.em(ns + Math.sign(b.vel || 1) * b.comp / 2, 0, ponta);
        let encostou = false;
        for (const o of this.c.transito.estado()) {
          if (!o.vlt) continue;
          const ox = Math.sin(o.rumo), oz = Math.cos(o.rumo);
          for (let k = -o.comp / 2; k <= o.comp / 2; k += 2) if (Math.hypot(o.x + ox * k - ponta.x, o.z + oz * k - ponta.z) < 2.6) { encostou = true; break; }
          if (encostou) break;
        }
        if (encostou && Math.abs(b.vel) > 2) { this.c.som.pof(1); this.terminar(false, `💥 Bateu no outro VLT! O turno acabou. ${b.acertos} paradas certinhas.`, Math.max(0, b.acertos * 4 - b.multas * 3)); return; }
        if (encostou) { if (b.vel !== 0) this.c.notinha('⛔ VLT na frente: espere ele andar', 'var(--ink)'); b.vel = 0; }
        else b.s = ns;
        if (b.s >= b.c.comp - b.comp / 2 - 0.1 && b.vel > 0) { b.vel = 0; this.c.notinha('🏁 Fim da linha: troque de cabine (C/⤓) ou saia (E)', 'var(--ink)'); }
        const pos = new THREE.Vector3(), rumo = b.c.em(b.s, 0, pos);
        b.g.position.set(pos.x, this.c.mapa.alturaChao(pos.x, pos.z), pos.z); b.g.rotation.y = rumo;
        h.set(pos.x, b.g.position.y + 1, pos.z); this.c.heroi.rotation.y = rumo;
        // passageiros andando entre plataforma e porta
        for (const g of b.gente) {
          g.t += dt; const k = Math.max(0, Math.min(1, g.t / g.dur));
          const x = g.de.x + (g.para.x - g.de.x) * k, z = g.de.z + (g.para.z - g.de.z) * k;
          g.b.grupo.position.set(x, this.c.mapa.alturaChao(x, z), z);
          g.b.pernas[0]!.rotation.x = Math.sin(g.t * 10) * 0.5; g.b.pernas[1]!.rotation.x = -Math.sin(g.t * 10) * 0.5;
          if (k >= 1) g.b.grupo.removeFromParent();
        }
        b.gente = b.gente.filter((g) => g.t < g.dur);
        // paradas: parou certinho = abre as portas; passou = reclamação
        const prox = b.paradas.find((q) => !q.feita);
        if (prox && b.embarque <= 0) {
          const falta = prox.s - b.s;
          if (Math.abs(falta) < 7 && Math.abs(b.vel) < 0.3) { prox.feita = true; b.acertos++; b.embarque = 5; this.c.som.sinoVlt(1, 0); this.gentePorta(prox.px, prox.pz); }
          else if (falta < -7) { prox.feita = true; this.c.som.tagarelar(6, 1.2); this.c.notinha('😤 Passou do ponto! Os passageiros reclamaram', 'var(--bad)'); }
        }
        // sinais: luz do poste segue o semáforo da faixa; passar no vermelho = multa
        let txtSinal = '';
        for (const si of b.sinais) {
          const cor = this.c.transito.sinal.cor(si.f) ?? 'verde';
          (si.luz.material as THREE.MeshBasicMaterial).color.setHex(cor === 'vermelho' ? 0xff2a1f : cor === 'amarelo' ? 0xffc21a : 0x2bff6a);
          if (si.passou) continue;
          const d = si.s - (b.s + b.comp / 2);
          if (d < 0) { si.passou = true; if (cor === 'vermelho') { b.multas++; this.c.som.tagarelar(5, 1.4); this.c.notinha('🚦 Avançou o sinal vermelho! −R$ 3', 'var(--bad)'); } continue; }
          if (!txtSinal && d < 80) txtSinal = ` · 🚦 sinal ${cor} em ${Math.round(d)} m`;
        }
        if (b.paradas.every((q) => q.feita) && b.embarque <= 0 && b.paradas.length) {
          const pago = b.acertos * 8 + (b.acertos === b.paradas.length ? 5 : 0) - b.multas * 3;
          this.terminar(b.acertos > 0, `Fim da linha! ${b.acertos}/${b.paradas.length} paradas, ${b.passageiros} passageiros${b.multas ? `, ${b.multas} multa(s)` : ''}.`, Math.max(0, pago)); return;
        }
        const falta = prox ? Math.round(prox.s - b.s) : 0;
        this.hud.textContent = b.embarque > 0
          ? `🚪 Embarque · ${Math.ceil(b.embarque)} s · espere fechar as portas · ${rel}`
          : `🚋 ${b.vel < -0.1 ? 'RÉ · ' : ''}próxima parada em ${falta} m · ${Math.round(Math.abs(b.vel) * 3.6)} km/h${txtSinal} · W/S · ␣/↑ sino · ${rel}`;
        break;
      }
    }
  }
}
