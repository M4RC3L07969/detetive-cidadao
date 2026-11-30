// Pegada Wobbly Life: junta corpo molenga, objetos, empregos, caixas-surpresa, veículos, casa, foto/corrida e eventos.
// O jogo cria um `Wobbly`, chama `atualizar` todo quadro e pergunta `interacao()` pro botão E.
import { ITENS } from '../progresso';
import type { GestoId } from '../gestos';
import type { Ctx, Interacao } from './ctx';
import { Molenga, type MotivoTombo } from './molenga';
import { Objetos } from './objetos';
import { Futebol } from './futebol';
import { Empregos } from './empregos';
import { Presentes, TOTAL_PRESENTES } from './presentes';
import { ORDEM_VEICULOS, VEICULOS, modeloVeiculo } from './veiculos';
import { Casa } from './casa';
import { Diversao, lerFotos } from './diversao';
import { Eventos } from './eventos';
import { Pilotar } from './pilotar';
import { Estacoes } from './estacoes';
import { Estacionados, type Origem } from './estacionados';

export { criarCasa } from './casa';
export type { Ctx } from './ctx';

export class Wobbly {
  readonly molenga: Molenga;
  readonly objetos: Objetos;
  readonly futebol: Futebol;
  readonly empregos: Empregos;
  readonly presentes: Presentes;
  readonly casa: Casa;
  readonly diversao: Diversao;
  readonly eventos: Eventos;
  readonly pilotar: Pilotar;
  readonly estacoes: Estacoes;
  readonly estacionados: Estacionados;
  /** veículo pego na rua: vale enquanto o Marvin estiver em cima; ao descer, fica onde parou */
  private emprestado: { id: string; origem: Origem } | null = null;
  private veiculoId = '';
  private batida = 0;
  private esperaPedestre = 0;

  constructor(private c: Ctx, gesto: (id: GestoId) => void) {
    this.molenga = new Molenga(c);
    this.objetos = new Objetos(c);
    this.objetos.aoTropecar = (f) => this.molenga.tombar('objeto', f);
    this.futebol = new Futebol(c, this.objetos);
    this.empregos = new Empregos(c, this.objetos);
    this.presentes = new Presentes(c);
    this.casa = new Casa(c);
    this.diversao = new Diversao(c, gesto);
    // tombo NÃO tira foto sozinho: com NPC caindo toda hora (perto da casa do Marvin) o Álbum (8 fotos) lotava e empurrava as fotos manuais
    // this.molenga.aoTomboBom = (nota, frase) => this.diversao.fotoTombo(nota, frase);
    this.eventos = new Eventos(c, this.objetos,
      () => { const it = c.progresso.equipado('chapeu'); if (!it) return null; c.progresso.equipar(it); return it.id; },
      (id) => { const it = ITENS.find((i) => i.id === id); if (it && !c.progresso.equipado('chapeu')) c.progresso.equipar(it); });
    this.pilotar = new Pilotar(c, (f) => this.molenga.tombar('queda', f));
    this.estacionados = new Estacionados(c, (id, origem) => this.emprestar(id, origem));
    this.estacoes = new Estacoes(c, this.estacionados);
    this.botoes();
    addEventListener('keydown', (e) => {
      const alvo = e.target as HTMLElement | null;
      if (e.repeat || alvo?.closest('input, textarea, [contenteditable]')) return;
      const k = e.key.toLowerCase();
      if (k === 'f') this.objetos.agarrarOuJogar();
      else if (k === 'p') this.diversao.foto();
      else if (k === 'b') this.diversao.bandeira();
    });
  }

  private botoes(): void {
    const dock = document.getElementById('dock'); if (!dock) return;
    for (const [id, txt, title, f] of [
      ['btnAgarrar', '✋', 'Agarrar / arremessar (F)', () => this.objetos.agarrarOuJogar()],
      ['btnCorrida', '🏁', 'Corrida improvisada (B)', () => this.diversao.bandeira()],
    ] as const) {
      const b = document.createElement('button'); b.id = id; b.type = 'button'; b.textContent = txt; b.title = title; b.hidden = true; b.onclick = f; dock.append(b);
    }
  }
  /** mostra os botões quando a partida começa */
  mostrar(): void { for (const id of ['btnAgarrar', 'btnCorrida']) { const b = document.getElementById(id); if (b) b.hidden = false; } }

  /** o Marvin não pode andar (caído ou dirigindo o VLT) */
  get travado(): boolean { return this.molenga.caido || this.empregos.dirigindo || this.pilotar.pilotando; }
  /** distância da câmera quando está num veículo grande (VLT, avião, helicóptero, barco) */
  get distanciaCamera(): number | null { return this.empregos.dirigindo ? 24 : this.pilotar.distanciaCamera; }
  /** carro não atropela (está dentro do VLT do emprego) */
  get imune(): boolean { return this.empregos.dirigindo || this.pilotar.pilotando; }
  /** câmera lenta do tombo */
  get escalaTempo(): number { return this.molenga.lento; }

  tombar(m: MotivoTombo, forca: number, dir?: { x: number; z: number }): void { this.molenga.tombar(m, forca, dir); }

  /** veículo escolhido no inventário (K sobe nele no lugar do skate) */
  get veiculo(): (typeof VEICULOS)[string] | null { return VEICULOS[this.veiculoId] ?? null; }
  sincronizarVeiculo(): void {
    const v = this.c.progresso.equipado('veiculo'), id = this.emprestado ? this.emprestado.id : v ? String(v.valor) : '';
    if (id === this.veiculoId) return;
    this.veiculoId = id; this.c.marvin.trocarVeiculo(id ? modeloVeiculo(id) : null, VEICULOS[id]?.pose, VEICULOS[id]?.agacho);
  }
  private emprestar(id: string, origem: Origem): void {
    this.emprestado = { id, origem }; this.sincronizarVeiculo(); this.c.marvin.skate = true;
  }
  /** capítulo 2: os veículos da rua e a loja de veículos abrem */
  set ruaLiberada(b: boolean) {
    if (this.estacionados.liberado === b) return;
    this.estacionados.mostrar(b); this.estacoes.mostrar(b); this.c.progresso.lojaVeiculos = b;
  }
  /** número do veículo pro multiplayer: 0 a pé, 1 skate, 2+ posição em ORDEM_VEICULOS */
  get codigoVeiculo(): number { return !this.c.marvin.skate ? 0 : VEICULOS[this.veiculoId] ? 2 + ORDEM_VEICULOS.indexOf(this.veiculoId) : 1; }

  /**
   * todo quadro, depois do Marvin se mover.
   * @param bateu o Marvin tentou andar e não conseguiu (parede/poste); @param vel velocidade horizontal (m/s)
   */
  atualizar(dt: number, t: number, info: { vel: number; correndo: boolean; bateu: boolean }): void {
    const { c } = this;
    // correu e deu de cara na parede: tombo (andando devagar só para)
    if (info.bateu && info.vel > 0 && !c.dentro() && !this.imune) { this.batida += dt; if (this.batida > 0.08 && (info.correndo || c.marvin.skate)) this.molenga.tombar(c.marvin.skate ? 'skate' : 'parede', c.marvin.skate ? 10 : 7); }
    else this.batida = 0;
    // trombada com pedestre correndo ou de skate
    this.esperaPedestre -= dt;
    if (!c.dentro() && info.vel > 6.5 && this.esperaPedestre <= 0 && !this.imune) {
      const h = c.heroi.position;
      const p = c.pedestres.posicoes().find((pe) => Math.hypot(pe.x - h.x, pe.z - h.z) < 0.7);
      if (p) { this.esperaPedestre = 3; c.som.tagarelar(5, 1.2); c.pedestres.derrubar(p.x, p.z, p.x - h.x, p.z - h.z, 0.5);   // o atingido cai pra frente, empurrado pelo impacto
         this.molenga.tombar('pedestre', info.vel, { x: h.x - p.x, z: h.z - p.z }); }
    }
    // desceu do veículo emprestado: ele fica onde o Marvin parou
    if (this.emprestado && !c.marvin.skate) { const e = this.emprestado; this.emprestado = null; e.origem.soltar(c.heroi.position.x, c.heroi.position.z, c.heroi.rotation.y, c.dentro()); this.sincronizarVeiculo(); }
    this.estacionados.atualizar();
    this.molenga.atualizar(dt);
    this.pilotar.atualizar(dt, t);
    this.objetos.atualizar(dt, this.imune ? 0 : info.vel);
    this.futebol.atualizar(dt);
    this.empregos.atualizar(dt, t, info.vel);
    this.presentes.atualizar(dt, t);
    this.diversao.atualizar(dt, t);
    this.eventos.atualizar(dt, t);
  }

  interacao(): Interacao | null {
    return this.estacionados.interacao() ?? this.pilotar.interacao() ?? this.casa.interacao() ?? this.empregos.interacao();
  }

  /**
   * o minimapa só deixa de apontar pra missão quando o jogador escolheu fazer outra coisa (emprego ou corrida).
   * Eventos aleatórios (bloco, pombo, processo voando) NÃO roubam a seta: senão a testemunha do caso some do mapa.
   */
  alvoMinimapa(): { x: number; z: number } | null {
    // pilotando o barquinho: a seta aponta pra boia da rota de Niterói
    if (this.pilotar.pilotando && this.pilotar.distanciaCamera === 9 && this.pilotar.portoRio) return this.pilotar.portoRio;
    return this.empregos.alvo() ?? this.diversao.alvo();
  }

  /** resumo pro Álbum */
  album(): string {
    const r = this.molenga.recordes, fotos = lerFotos(), melhor = this.diversao.melhorTempo;
    const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
    return `<div class="rounded-2xl bg-violet-50 p-3 ring-1 ring-violet-200 text-sm">
      <b class="block font-extrabold text-violet-800">🎁 Caixas-surpresa: ${this.presentes.abertas}/${TOTAL_PRESENTES}</b>
      <div class="mt-1 h-2 overflow-hidden rounded-full bg-violet-100"><i class="block h-full rounded-full bg-violet-500" style="width:${(this.presentes.abertas / TOTAL_PRESENTES) * 100}%"></i></div>
      <p class="mt-2">💥 Tombos: <b>${r.tombos}</b> · melhor nota <b>${r.melhorNota.toFixed(1)}</b>${r.ultimo ? ` <span class="text-slate-500">(${esc(r.ultimo)})</span>` : ''}</p>
      <p>🏁 Melhor corrida: <b>${melhor === null ? '—' : `${melhor.toFixed(1)} s`}</b></p>
    </div>
    <p class="text-center text-xs text-slate-500">📷 Suas ${fotos.length} foto(s) ficam no app Câmera.</p>`;
  }
}
