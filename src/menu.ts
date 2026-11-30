// Celular do detetive (Tailwind): tela de borda infinita com apps — Inventário e Loja (com provador 3D),
// Habilidades, Caderno de pistas, Missões (abas tipo Pip-Boy) e Contatos.
// Tecla L abre a Loja, J o Caderno, Tab as Missões; botão 📱 abre a tela inicial.
import { digitando } from './digitando';
import { CASOS, ORGAOS, type Pista } from './dados';
import { PERSONAGENS } from './historia';
import { CONQUISTAS, HABILIDADES, ITENS, NOMES_SLOT, type Habilidade, type Item, type Progresso, type Slot } from './progresso';
import type { Foco, Look, Provador } from './provador';
import type { TipoRastro } from './rastro';
import type { Ajustes } from './ajustes';

export type Aba = 'inv' | 'loja' | 'missoes' | 'hab' | 'caderno' | 'album' | 'camera' | 'gente' | 'ajustes';
/** apps: id, ícone, nome e degradê do ícone */
const APPS: [Aba, string, string, string][] = [
  ['missoes', '🎯', 'Missões', 'from-amber-300 to-orange-500'], ['inv', '🎒', 'Inventário', 'from-sky-400 to-blue-600'], ['loja', '🛍️', 'Loja', 'from-orange-400 to-rose-500'],
  ['hab', '🌳', 'Habilidades', 'from-emerald-400 to-green-600'], ['caderno', '📓', 'Caderno', 'from-amber-300 to-yellow-600'], ['album', '📒', 'Álbum', 'from-teal-400 to-emerald-700'],
  ['camera', '📷', 'Câmera', 'from-sky-300 to-cyan-600'], ['gente', '💬', 'Contatos', 'from-violet-400 to-purple-600'], ['ajustes', '⚙️', 'Ajustes', 'from-slate-400 to-slate-700'],
];
const CORES_APP: Record<Aba, string> = { missoes: 'bg-tinta', inv: 'bg-blue-600', loja: 'bg-rose-500', hab: 'bg-green-600', caderno: 'bg-yellow-600', album: 'bg-emerald-700', camera: 'bg-cyan-600', gente: 'bg-purple-600', ajustes: 'bg-slate-700' };

/** uma linha da tela de missões */
export interface LinhaMissao { txt: string; ok: boolean; atual?: boolean; prog?: string; frac?: number; premio?: string }
/** tudo que a tela de missões mostra (montado pelo jogo na hora de abrir) */
export interface PainelMissoes {
  capitulo: string; nivel: string;
  historia: LinhaMissao[];
  dia: { linhas: LinhaMissao[]; seq: number; renova: string; bonus: boolean };
  desafios: LinhaMissao[];
  casos: LinhaMissao[];
}
type SubMissoes = 'historia' | 'dia' | 'desafios' | 'casos';
const SUBS: [SubMissoes, string][] = [['historia', 'História'], ['dia', 'Do dia'], ['desafios', 'Desafios'], ['casos', 'Casos']];

export interface DadosMenu {
  missoes: () => PainelMissoes;
  caderno: Map<string, Pista[]>;
  resolvidos: Set<string>;
  capitulo: () => string;
  destacar: () => boolean;
  hora: () => string;
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export class Menu {
  readonly el: HTMLElement;
  private aba: Aba | null = null;
  private slot: Slot = 'skin';
  /** item selecionado (aparece no provador) */
  private sel: Item | null = null;
  private aviso = '';
  /** aba de dentro da tela de missões */
  private sub: SubMissoes = 'historia';
  aoAlternar: (aberto: boolean) => void = () => {};
  /** Ajustes → voltar ao menu inicial */
  aoInicio: () => void = () => {};
  /** Ajustes → recomeçar as missões do zero */
  aoRecomecar: () => void = () => {};
  /** parte extra do Álbum (caixas-surpresa, tombos, corridas e fotos) */
  extraAlbum: (() => string) | null = null;
  /** app Câmera: tirar foto com pose, trocar 1ª/3ª pessoa e ver as fotos */
  camera: { foto: () => void; alternar: () => void; primeira: () => boolean; fotos: () => string[] } | null = null;
  /** a animação de subir só toca quando o celular abre (não a cada toque) */
  private animar = false;

  constructor(private prog: Progresso, private dados: DadosMenu, private podeAbrir: () => boolean, private provador: Provador, private ajustes: Ajustes, private testarSom: () => void = () => {}) {
    this.el = document.createElement('div'); this.el.id = 'celular'; this.el.hidden = true;
    this.el.className = 'fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm font-body';
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.fechar(); });
    document.body.append(this.el);
    addEventListener('keydown', (e) => {
      if (digitando(e) || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' && !this.el.hidden) this.voltar();
      else if (k === 'tab' && (this.aba === 'missoes' || this.el.hidden)) { e.preventDefault(); if (!this.el.hidden) this.fechar(); else this.abrir('missoes'); }
      else if (k === 'l' || k === 'j' || k === 'i') { const a: Aba = k === 'l' ? 'loja' : k === 'i' ? 'inv' : 'caderno'; if (!this.el.hidden && this.aba === a) this.fechar(); else this.abrir(a); }
    });
  }

  get aberto(): boolean { return !this.el.hidden; }
  abrir(aba: Aba | null = null): void {
    if (this.el.hidden && !this.podeAbrir()) return;
    this.irPara(aba);
    if (this.el.hidden) { this.el.hidden = false; this.animar = true; this.aoAlternar(true); }
    this.desenhar(); this.animar = false;
  }
  fechar(): void { if (this.el.hidden) return; this.el.hidden = true; this.aoAlternar(false); }
  private voltar(): void { if (this.aba) { this.irPara(null); this.desenhar(); } else this.fechar(); }
  private irPara(aba: Aba | null): void { this.aba = aba; this.aviso = ''; this.sel = null; if (aba === 'inv' || aba === 'loja') this.slot = 'skin'; }

  /** visual equipado agora (+ o item selecionado por cima) */
  private look(): Look {
    const v = (s: Slot) => (this.sel?.slot === s ? this.sel.valor : this.prog.equipado(s)?.valor);
    const str = (x: unknown) => (typeof x === 'string' && x ? x : undefined);
    const sel = this.sel?.slot;
    return {
      skin: str(v('skin')) ?? 'classico', chapeu: str(v('chapeu')), rosto: str(v('rosto')), roupa: str(v('roupa')), calca: str(v('calca')), calcado: str(v('calcado')),
      skate: sel === 'skate' ? (v('skate') as number) : undefined,
      rastro: str(v('rastro')) as TipoRastro | undefined,
      gesto: sel === 'gesto' ? String(this.sel!.valor) : undefined,
    };
  }

  desenhar(): void {
    if (this.el.hidden) return;
    // tela inteira no celular de verdade; aparelho de borda fina (sem moldura) em tela grande
    const aparelho = document.createElement('div');
    // aparelho de borda fina: cabe na tela de qualquer celular (dvh desconta a barra do navegador)
    aparelho.className = (this.animar ? 'anim-subir ' : '') + 'relative flex h-[min(78dvh,700px)] w-[min(84vw,360px)] flex-col overflow-hidden rounded-[34px] bg-slate-50 text-tinta shadow-[0_0_0_5px_#0b0f17,0_0_0_7px_#3a4456,0_30px_60px_-10px_rgba(0,0,0,.6)] baixo:h-[92dvh] baixo:w-[min(480px,92vw)] baixo:rounded-[24px]';
    const tela = document.createElement('div'); tela.className = 'relative flex min-h-0 flex-1 flex-col';
    tela.append(this.barraStatus());
    if (!this.aba) this.inicio(tela);
    else this.app(tela);
    // barra de gesto: toque volta pra tela inicial (ou guarda o celular)
    const gesto = document.createElement('button'); gesto.type = 'button'; gesto.className = 'home group absolute inset-x-0 bottom-0 z-20 flex h-7 cursor-pointer items-center justify-center';
    gesto.setAttribute('aria-label', this.aba ? 'Tela inicial' : 'Guardar o celular');
    gesto.innerHTML = '<span class="h-1.5 w-32 rounded-full bg-slate-900/70 transition group-hover:w-40"></span>';
    gesto.onclick = () => this.voltar();
    aparelho.append(tela, gesto);
    this.el.replaceChildren(aparelho);
  }

  private barraStatus(): HTMLElement {
    const b = document.createElement('div');
    b.className = `relative z-10 flex h-9 shrink-0 items-center justify-between px-6 text-[13px] font-bold tabular-nums text-white ${this.aba ? CORES_APP[this.aba] : ''}`;
    b.innerHTML = `<span>${esc(this.dados.hora())}</span><span class="absolute left-1/2 top-2.5 size-3 -translate-x-1/2 rounded-full bg-slate-950 ring-2 ring-slate-800"></span><span class="flex items-center gap-1.5">📶 <span class="inline-flex h-3 w-6 items-center rounded-[3px] border border-current p-px"><span class="h-full w-4/5 rounded-[1px] bg-current"></span></span></span>`;
    return b;
  }

  private inicio(t: HTMLElement): void {
    t.classList.add('bg-gradient-to-br', 'from-indigo-600', 'via-violet-600', 'to-orange-400');
    t.insertAdjacentHTML('beforeend', `
      <div class="pointer-events-none absolute -right-16 top-24 size-56 rounded-full bg-white/10 blur-2xl"></div>
      <div class="pointer-events-none absolute -left-10 bottom-32 size-48 rounded-full bg-orange-300/30 blur-2xl"></div>
      <div class="relative mt-6 text-center text-white">
        <div class="font-display text-6xl max-sm:text-5xl baixo:text-5xl font-extrabold leading-none tracking-tight drop-shadow">${esc(this.dados.hora().replace(/^\S+\s*/, ''))}</div>
        <div class="mt-1 text-sm font-semibold text-white/80">Detetive Cidadão · Centro do Rio</div>
      </div>
      <div class="relative mx-auto mt-5 flex gap-2">
        <span class="rounded-full bg-white/20 px-3 py-1 text-sm font-bold text-white backdrop-blur">R$ ${this.prog.moedas}</span>
        <span class="rounded-full bg-white/20 px-3 py-1 text-sm font-bold text-white backdrop-blur">🧠 ${this.prog.saber}</span>
      </div>`);
    const grade = document.createElement('div'); grade.className = 'apps relative mt-8 baixo:mt-4 grid grid-cols-4 baixo:grid-cols-6 gap-x-2 gap-y-6 px-5';
    for (const [id, ic, nome, cor] of APPS) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.app = id;
      b.className = 'app group relative flex cursor-pointer flex-col items-center gap-1.5 text-[11px] font-semibold text-white';
      const n = id === 'caderno' ? [...this.dados.caderno.values()].reduce((s, l) => s + l.length, 0) : id === 'hab' ? this.prog.saber : 0;
      b.innerHTML = `<span class="grid size-[60px] max-sm:size-[52px] place-items-center rounded-[20px] max-sm:rounded-[17px] bg-gradient-to-br ${cor} text-3xl shadow-lg shadow-black/25 ring-1 ring-white/30 transition group-hover:-translate-y-0.5 group-active:scale-95">${ic}</span>${esc(nome)}${n ? `<i class="absolute -top-1.5 right-1 min-w-5 rounded-full bg-red-500 px-1 text-center text-[11px] font-extrabold not-italic leading-5 text-white ring-2 ring-white">${n}</i>` : ''}`;
      b.onclick = () => { this.irPara(id); this.desenhar(); };
      grade.append(b);
    }
    t.append(grade);
    t.insertAdjacentHTML('beforeend', `<div class="relative mx-4 mt-auto rounded-2xl bg-white/15 p-3 text-center text-xs font-bold text-white backdrop-blur">📖 ${esc(this.dados.capitulo())}</div>`);
    // saída bem visível (no celular de verdade o aparelho ocupa a tela toda)
    const sair = document.createElement('button'); sair.type = 'button'; sair.id = 'sairCelular';
    sair.className = 'relative mx-4 mb-10 mt-3 cursor-pointer rounded-2xl bg-white py-3.5 text-center font-display text-base font-extrabold text-tinta shadow-lg shadow-black/20 active:scale-[.98]';
    sair.textContent = '▶ Voltar ao jogo'; sair.onclick = () => this.fechar();
    t.append(sair);
    // e um ✕ no canto, como atalho
    const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar o celular');
    x.className = 'absolute right-4 top-11 z-10 grid size-10 cursor-pointer place-items-center rounded-full bg-white/25 text-xl font-bold text-white backdrop-blur hover:bg-white/35';
    x.textContent = '✕'; x.onclick = () => this.fechar();
    t.append(x);
  }

  private app(t: HTMLElement): void {
    const app = APPS.find((a) => a[0] === this.aba)!;
    const topo = document.createElement('div'); topo.className = `flex shrink-0 items-center gap-2 px-3 pb-3 pt-1 text-white ${CORES_APP[this.aba!]}`;
    const voltar = document.createElement('button'); voltar.type = 'button'; voltar.className = 'voltarapp grid size-9 cursor-pointer place-items-center rounded-full bg-white/20 text-2xl font-bold leading-none hover:bg-white/30';
    voltar.textContent = '‹'; voltar.setAttribute('aria-label', 'Voltar'); voltar.onclick = () => this.voltar();
    topo.append(voltar);
    topo.insertAdjacentHTML('beforeend', `<b class="flex-1 font-display text-lg font-extrabold">${app[1]} ${esc(app[2])}</b>${this.aba === 'ajustes' ? '' : `<span class="rounded-full bg-white px-3 py-0.5 text-sm font-extrabold tabular-nums text-tinta">${this.aba === 'hab' ? `🧠 ${this.prog.saber}` : `R$ ${this.prog.moedas}`}</span>`}`);
    const corpo = document.createElement('div'); corpo.className = 'mcorpo flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-3 pb-10 pt-3';
    t.append(topo, corpo);
    if (this.aba === 'inv' || this.aba === 'loja') this.vitrine(corpo, this.aba === 'loja');
    else if (this.aba === 'hab') this.habilidades(corpo);
    else if (this.aba === 'caderno') this.caderno(corpo);
    else if (this.aba === 'ajustes') this.configuracoes(corpo);
    else if (this.aba === 'album') this.album(corpo);
    else if (this.aba === 'camera') this.appCamera(corpo);
    else if (this.aba === 'missoes') this.missoes(t, corpo);
    else this.gente(corpo);
  }

  /** Missões: tudo num lugar só, com abas (ideia do Pip-Boy, nas cores do jogo) */
  private missoes(t: HTMLElement, c: HTMLElement): void {
    const d = this.dados.missoes();
    t.classList.add('pipboy');
    c.className = 'mcorpo pip-corpo flex min-h-0 flex-1 flex-col overflow-hidden';
    const abas = document.createElement('div'); abas.className = 'pip-abas';
    for (const [id, nome] of SUBS) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.sub = id; b.textContent = nome;
      b.setAttribute('aria-pressed', String(id === this.sub));
      b.onclick = () => { this.sub = id; this.desenhar(); };
      abas.append(b);
    }
    const lista = document.createElement('div'); lista.className = 'pip-lista';
    const cab = (txt: string) => lista.insertAdjacentHTML('beforeend', `<p class="pip-cab">${esc(txt)}</p>`);
    const linhas = (ls: LinhaMissao[], vazio: string) => {
      if (!ls.length) { lista.insertAdjacentHTML('beforeend', `<p class="pip-vazio">${esc(vazio)}</p>`); return; }
      for (const l of ls) {
        const li = document.createElement('div'); li.className = `pip-linha${l.ok ? ' ok' : ''}${l.atual ? ' atual' : ''}`;
        const marca = l.ok ? '■' : l.atual ? '▶' : '□';
        li.innerHTML = `<span class="pip-marca">${marca}</span><span class="pip-txt">${esc(l.txt)}</span>${l.premio ? `<span class="pip-premio">${esc(l.premio)}</span>` : ''}`
          + (l.prog ? `<span class="pip-prog">${l.frac !== undefined ? `<i class="pip-barra"><i style="width:${Math.round(l.frac * 100)}%"></i></i>` : ''}${esc(l.prog)}</span>` : '');
        lista.append(li);
      }
    };
    if (this.sub === 'historia') { cab(d.capitulo); linhas(d.historia, 'Nada por aqui.'); }
    else if (this.sub === 'dia') {
      cab(`Missões de hoje · ${d.dia.renova}`);
      linhas(d.dia.linhas, '');
      lista.insertAdjacentHTML('beforeend', `<p class="pip-nota">${d.dia.bonus ? '★ DIA COMPLETO!' : 'Feche as 3: +R$ 30 e 🧠 +1'}${d.dia.seq ? ` · 🔥 ${d.dia.seq} dia(s) seguidos` : ''}</p>`);
    } else if (this.sub === 'desafios') { cab(`${d.desafios.filter((l) => l.ok).length} de ${d.desafios.length} feitos`); linhas(d.desafios, ''); }
    else { cab(`${d.casos.filter((l) => l.ok).length} de ${d.casos.length} resolvidos`); linhas(d.casos, 'Nenhum caso ainda.'); }
    const rodape = document.createElement('div'); rodape.className = 'pip-rodape';
    rodape.innerHTML = `<span>R$ ${this.prog.moedas}</span><span>🧠 ${this.prog.saber}</span><span class="truncate">${esc(d.nivel)}</span>`;
    c.append(abas, lista, rodape);
  }

  /** Inventário (o que você tem) e Loja (o que falta): provador 3D em cima, categorias, itens */
  private vitrine(c: HTMLElement, loja: boolean): void {
    // loja mostra tudo (o que você já tem fica com "Seu"); inventário só o que você tem
    const lista = (s: Slot) => ITENS.filter((i) => i.slot === s && (loja || this.prog.possui(i.id)));
    const slots = (Object.keys(NOMES_SLOT) as Slot[]).filter((s) => lista(s).length || s === this.slot);
    const prov = document.createElement('div'); prov.className = 'relative h-56 max-sm:h-44 baixo:h-44 shrink-0 overflow-hidden rounded-3xl bg-gradient-to-b from-sky-100 via-white to-amber-50 ring-1 ring-slate-200';
    prov.append(this.provador.canvas);
    this.provador.mostrar(this.look());
    const it = this.sel;
    const info = document.createElement('div'); info.className = 'absolute inset-x-2 bottom-2 flex items-end gap-2';
    if (it) {
      const tem = this.prog.possui(it.id), vestido = this.prog.equipado(it.slot)?.id === it.id, opcional = it.slot === 'chapeu' || it.slot === 'rosto' || it.slot === 'roupa' || it.slot === 'calca' || it.slot === 'calcado' || it.slot === 'rastro' || it.slot === 'veiculo';
      const acao = tem ? (it.slot === 'gesto' || it.slot === 'movel' ? null : vestido ? (opcional ? 'Tirar' : 'Usando ✓') : 'Usar') : it.preco === null ? null : `Comprar · R$ ${it.preco}`;
      const extra = it.slot === 'cor' ? `<span class="ml-1 inline-block size-3 rounded-full align-middle" style="background:${esc(String(it.valor) || '#94a3b8')}"></span>` : it.slot === 'titulo' && it.valor ? `<span class="mt-1 block w-fit rounded-full bg-amber-500 px-2 text-[11px] font-bold text-white">${esc(String(it.valor))}</span>` : '';
      info.innerHTML = `<div class="min-w-0 flex-1 rounded-2xl bg-white/90 px-3 py-2 shadow backdrop-blur"><b class="block truncate text-sm">${it.emoji} ${esc(it.nome)}</b>${extra}<small class="block text-[11px] leading-tight text-slate-500">${esc(it.raro && !tem ? `✦ ${CONQUISTAS[it.raro]}` : it.presente && !tem ? `🎁 Ache numa caixa-surpresa pela cidade · ${it.desc ?? ''}` : it.slot === 'movel' && tem ? `${it.desc ?? ''} Monte na Casa do Marvin (Rua do Ouvidor).` : it.desc ?? '')}</small></div>`;
      if (acao) {
        const b = document.createElement('button'); b.type = 'button'; b.id = 'acaoItem';
        const caro = !tem && (it.preco ?? 0) > this.prog.moedas;
        b.className = `shrink-0 cursor-pointer rounded-2xl px-4 py-3 text-sm font-extrabold text-white shadow-md active:scale-95 ${tem ? 'bg-ok' : caro ? 'bg-slate-400' : 'bg-laranja'}`;
        b.textContent = acao;
        b.onclick = () => {
          if (tem) this.prog.equipar(it);
          else { const erro = this.prog.comprar(it); this.aviso = erro ?? `✅ ${it.nome} é seu! Já está no Inventário.`; if (!erro && loja) this.sel = null; }
          this.desenhar();
        };
        info.append(b);
      }
    } else {
      info.innerHTML = `<p class="w-full rounded-2xl bg-white/80 px-3 py-2 text-center text-xs font-semibold text-slate-500 backdrop-blur">${loja ? 'Toque num item para provar no Marvin 👇' : 'Toque num item para ver e vestir 👇'}</p>`;
    }
    prov.append(info);
    c.append(prov);
    if (this.aviso) c.insertAdjacentHTML('beforeend', `<p class="maviso rounded-xl bg-tinta px-3 py-2 text-center text-sm font-bold text-white">${esc(this.aviso)}</p>`);
    // categorias separadas por tópico; os botões quebram linha (nada fica escondido rolando pro lado)
    const TOPICOS: [string, Slot[]][] = [['👕 Visual', ['skin', 'roupa', 'calca', 'calcado', 'chapeu', 'rosto']], ['🛞 Transporte', ['skate', 'veiculo']], ['🏠 Casa', ['movel']], ['✨ Estilo', ['rastro', 'gesto', 'cor', 'titulo']]];
    const cats = document.createElement('div'); cats.className = 'slots flex shrink-0 flex-col gap-1.5';
    for (const [nome, grupo] of TOPICOS) {
      const meus = grupo.filter((s) => slots.includes(s)); if (!meus.length) continue;
      const linha = document.createElement('div'); linha.className = 'flex flex-wrap items-center gap-1.5';
      linha.innerHTML = `<b class="w-full text-[11px] font-extrabold uppercase tracking-wider text-slate-400">${nome}</b>`;
      for (const s of meus) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = NOMES_SLOT[s]; b.setAttribute('aria-pressed', String(s === this.slot));
        b.className = `cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${s === this.slot ? 'bg-tinta text-white ring-tinta' : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-400'}`;
        b.onclick = () => { this.slot = s; this.sel = null; this.aviso = ''; this.desenhar(); };
        linha.append(b);
      }
      cats.append(linha);
    }
    c.append(cats);
    const grade = document.createElement('div'); grade.className = 'itens grid grid-cols-3 gap-2';
    const itens = lista(this.slot);
    for (const i of itens) grade.append(this.cartao(i));
    if (!itens.length) grade.innerHTML = `<p class="col-span-3 py-6 text-center text-sm text-slate-500">${loja ? 'Você já tem tudo daqui! 🎉' : 'Nada aqui ainda. Passe na Loja!'}</p>`;
    c.append(grade);
    if (loja) c.insertAdjacentHTML('beforeend', '<p class="text-center text-[11px] text-slate-400">Moedas só se ganham jogando. Itens ✦ raros só se ganham aprendendo.</p>');
  }

  /** look com só esse item vestido (pra miniatura), e onde enquadrar */
  private miniatura(it: Item): [Look, Foco] | null {
    const v = String(it.valor);
    switch (it.slot) {
      case 'skin': return [{ skin: v }, 'corpo'];
      case 'chapeu': return [{ skin: 'classico', chapeu: v }, 'cabeca'];
      case 'rosto': return [{ skin: 'classico', rosto: v }, 'cabeca'];
      case 'roupa': return [{ skin: 'classico', roupa: v }, /^(capa|mochila|asas)/.test(v) ? 'costas' : 'peito'];
      case 'calca': return [{ skin: 'classico', calca: v }, 'corpo'];
      case 'calcado': return [{ skin: 'classico', calcado: v }, 'pes'];
      case 'skate': return [{ skin: 'classico', skate: it.valor as number }, 'pes'];
      default: return null;
    }
  }

  private cartao(it: Item): HTMLElement {
    const tem = this.prog.possui(it.id), vestido = this.prog.equipado(it.slot)?.id === it.id, sel = this.sel?.id === it.id;
    const cor = typeof it.valor === 'number' ? hex(it.valor) : it.slot === 'cor' && it.valor ? String(it.valor) : /:#/.test(String(it.valor)) ? String(it.valor).split(':')[1]! : '';
    const b = document.createElement('button'); b.type = 'button';
    b.className = `item relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl bg-white p-2 text-center ring-2 transition active:scale-95 ${sel ? 'ring-laranja shadow-lg' : vestido ? 'ring-ok' : it.raro ? 'ring-roxo/50 bg-gradient-to-b from-white to-violet-50' : 'ring-slate-100 hover:ring-slate-300'}`;
    const etiqueta = tem ? (vestido ? '<span class="text-ok">Usando</span>' : it.slot === 'gesto' ? 'Liberado' : 'Seu') : it.preco === null ? (it.presente ? '<span class="text-roxo">🎁 Presente</span>' : '<span class="text-roxo">✦ Raro</span>') : it.preco === 0 ? 'Grátis' : `R$ ${it.preco}`;
    b.innerHTML = `<span class="grid size-12 place-items-center rounded-2xl text-2xl" style="background:${cor ? `${cor}33` : '#f1f5f9'}">${it.emoji}</span><b class="line-clamp-2 text-[11px] leading-tight"></b><small class="text-[10px] font-bold text-slate-500">${etiqueta}</small>`;
    b.querySelector('b')!.textContent = it.nome;
    // miniatura 3D do item no Marvin (troca o emoji quando a foto fica pronta)
    const m = this.miniatura(it);
    if (m) {
      const caixa = b.querySelector('span')!, por = (url: string) => { caixa.innerHTML = `<img alt="" src="${url}" class="size-full object-contain">`; caixa.className = 'grid size-16 place-items-center overflow-hidden rounded-2xl bg-gradient-to-b from-sky-100 to-amber-50'; };
      const pronta = this.provador.foto(it.id);
      if (pronta) por(pronta); else void this.provador.miniatura(it.id, m[0], m[1]).then(por);
    }
    b.onclick = () => { this.sel = sel ? null : it; this.aviso = ''; this.desenhar(); };
    return b;
  }

  private habilidades(c: HTMLElement): void {
    c.insertAdjacentHTML('beforeend', '<p class="rounded-2xl bg-green-50 p-3 text-xs font-semibold text-green-800">Cada caso resolvido dá 🧠 1 ponto de saber. Gaste aqui para aprender.</p>');
    // árvore em qualquer profundidade (ex.: Fôlego → Reflexo → Casca Grossa)
    const galho = (pai: HTMLElement, h: Habilidade): void => {
      pai.append(this.no(h));
      const filhos = HABILIDADES.filter((x) => x.requer === h.id);
      if (filhos.length) { const f = document.createElement('div'); f.className = 'ml-6 flex flex-col gap-2 border-l-4 border-green-200 pl-3'; for (const x of filhos) galho(f, x); pai.append(f); }
    };
    for (const r of HABILIDADES.filter((h) => !h.requer)) galho(c, r);
    if (this.aviso) c.insertAdjacentHTML('beforeend', `<p class="maviso rounded-xl bg-tinta px-3 py-2 text-center text-sm font-bold text-white">${esc(this.aviso)}</p>`);
  }
  private no(h: Habilidade): HTMLElement {
    const tem = this.prog.tem(h.id), pode = !h.requer || this.prog.tem(h.requer);
    const b = document.createElement('button'); b.type = 'button';
    b.className = `hab ${tem ? 'tem' : ''} flex cursor-pointer items-center gap-3 rounded-2xl p-3 text-left ring-2 transition active:scale-[.98] ${tem ? 'bg-green-50 ring-ok' : pode ? 'bg-white ring-slate-200 hover:ring-green-400' : 'bg-slate-100 opacity-60 ring-slate-200'}`;
    b.innerHTML = `<span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-300 to-green-600 text-2xl">${h.emoji}</span><span class="min-w-0 flex-1"><b class="block text-sm">${esc(h.nome)}</b><small class="block text-xs text-slate-500">${esc(h.txt)}</small></span><em class="shrink-0 text-xs font-extrabold not-italic">${tem ? '✅' : pode ? `🧠 ${h.custo}` : '🔒'}</em>`;
    b.onclick = () => { const e = this.prog.aprender(h); this.aviso = e ?? `🌟 Você aprendeu ${h.nome}!`; this.desenhar(); };
    return b;
  }

  private caderno(c: HTMLElement): void {
    c.insertAdjacentHTML('beforeend', `<p class="font-display text-sm font-extrabold text-purple-700">📖 ${esc(this.dados.capitulo())}</p>`);
    const comPistas = CASOS.filter((k) => this.dados.caderno.get(k.id)?.length);
    if (!comPistas.length) { c.insertAdjacentHTML('beforeend', '<p class="rounded-2xl bg-amber-50 p-4 text-center text-sm text-amber-800">Nenhuma pista ainda. Converse com as testemunhas dos casos (os ? laranjas).</p>'); return; }
    for (const k of comPistas) {
      const sec = document.createElement('section'); sec.className = 'pagina rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200';
      sec.innerHTML = `<h3 class="text-sm font-extrabold">${this.dados.resolvidos.has(k.id) ? '✅' : '🔍'} ${esc(k.t)}</h3><small class="text-xs text-slate-500">${esc(k.p)}</small><ul class="mt-2 flex flex-col gap-1.5 text-xs">${this.dados.caderno.get(k.id)!.map((p) => `<li class="rounded-lg px-2 py-1 ${p.chave && this.dados.destacar() ? 'bg-yellow-200 font-semibold' : 'bg-white'}">${p.emoji} <b>${esc(p.quem)}:</b> ${esc(p.fala)}</li>`).join('')}</ul>`;
      c.append(sec);
    }
  }

  /** 📒 Álbum da Constituição: uma figurinha por caso resolvido (vale pra sempre, entre partidas) */
  private album(c: HTMLElement): void {
    const casos = CASOS.filter((k) => k.id !== 'proc'), tem = new Set(this.prog.casosResolvidos);
    const n = casos.filter((k) => tem.has(k.id)).length;
    c.insertAdjacentHTML('beforeend', `<div class="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200"><div class="flex items-center justify-between text-sm font-extrabold text-emerald-800"><span>Figurinhas</span><span>${n}/${casos.length}</span></div><div class="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100"><i class="block h-full rounded-full bg-emerald-500" style="width:${(n / casos.length) * 100}%"></i></div><p class="mt-1.5 text-[11px] text-emerald-800/80">Cada caso resolvido cola a figurinha do artigo da Constituição.</p></div>`);
    const grade = document.createElement('div'); grade.className = 'grid grid-cols-2 gap-2';
    for (const k of casos) {
      const ok = tem.has(k.id), artigo = k.art.split(':')[0]!;
      const d = document.createElement('div');
      d.className = `figurinha relative flex aspect-[3/4] flex-col overflow-hidden rounded-2xl p-2.5 text-left ring-2 ${ok ? 'bg-gradient-to-br from-amber-50 to-orange-100 ring-amber-300 shadow' : 'bg-slate-200 ring-slate-300'}`;
      d.innerHTML = ok
        ? `<span class="pr-6 font-display text-lg leading-tight font-extrabold text-amber-700">${esc(artigo)}</span><b class="mt-1 text-xs leading-tight">${esc(k.t)}</b><small class="mt-auto line-clamp-4 text-[10px] leading-snug text-slate-600">${esc(k.art.split(':').slice(1).join(':').trim())}</small><span class="absolute top-2 right-2 text-lg">📜</span>`
        : `<span class="m-auto font-display text-4xl font-extrabold text-slate-400">?</span><small class="text-center text-[10px] font-semibold text-slate-500">${esc(k.p)}</small>`;
      grade.append(d);
    }
    c.append(grade);
    if (this.extraAlbum) c.insertAdjacentHTML('beforeend', this.extraAlbum());
  }

  /** 📷 Câmera: foto com pose (fecha o celular e o Marvin posa), 1ª/3ª pessoa e galeria */
  private appCamera(c: HTMLElement): void {
    const cam = this.camera; if (!cam) return;
    const botao = (txt: string, sub: string, cor: string, f: () => void) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = `flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3 text-left text-white shadow active:scale-[.98] ${cor}`;
      b.innerHTML = `<span class="text-3xl">${txt.split(' ')[0]}</span><span><b class="block">${esc(txt.split(' ').slice(1).join(' '))}</b><small class="text-xs opacity-90">${esc(sub)}</small></span>`;
      b.onclick = f; c.append(b);
    };
    botao('📸 Tirar foto', 'O Marvin faz uma pose e a foto vem pra cá (tecla P)', 'bg-cyan-600', () => { this.fechar(); cam.foto(); });
    const pp = cam.primeira();
    botao(pp ? '🎥 Voltar pra 3ª pessoa' : '👁️ Ver em 1ª pessoa', 'Pelos olhos do Marvin ou de fora (tecla V)', 'bg-slate-700', () => { cam.alternar(); this.fechar(); });
    const fotos = cam.fotos();
    c.insertAdjacentHTML('beforeend', `<h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Galeria (${fotos.length})</h4>`);
    if (!fotos.length) c.insertAdjacentHTML('beforeend', '<p class="rounded-2xl bg-sky-50 p-4 text-center text-sm text-sky-800">Nenhuma foto ainda. Tire a primeira!</p>');
    else c.insertAdjacentHTML('beforeend', `<div class="fotos grid grid-cols-2 gap-2">${fotos.map((f) => `<img alt="Foto do jogo" src="${f}" class="w-full rounded-xl ring-1 ring-sky-200">`).join('')}</div>`);
  }

  /** ⚙️ Ajustes: canhoto, volume, mudo e sensibilidade */
  private configuracoes(c: HTMLElement): void {
    const v = this.ajustes.v;
    const linha = (rotulo: string, sub: string, ctrl: HTMLElement) => {
      const l = document.createElement('label'); l.className = 'flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200';
      l.innerHTML = `<span class="min-w-0 flex-1"><b class="block text-sm">${rotulo}</b><small class="block text-xs text-slate-500">${sub}</small></span>`;
      l.append(ctrl); c.append(l);
    };
    const chave = (id: string, ligado: boolean, mudar: (sim: boolean) => void) => {
      const b = document.createElement('button'); b.type = 'button'; b.id = id; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(ligado));
      b.className = `relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition ${ligado ? 'bg-ok' : 'bg-slate-300'}`;
      b.innerHTML = `<span class="absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${ligado ? 'left-[22px]' : 'left-0.5'}"></span>`;
      b.onclick = (e) => { e.preventDefault(); mudar(!ligado); this.desenhar(); };
      return b;
    };
    const faixa = (id: string, valor: number, min: number, max: number, passo: number, mudar: (n: number) => void, soltar?: () => void) => {
      const r = document.createElement('input'); r.type = 'range'; r.id = id; r.min = String(min); r.max = String(max); r.step = String(passo); r.value = String(valor);
      r.className = 'w-32 shrink-0 cursor-pointer accent-slate-700';
      r.oninput = () => mudar(Number(r.value)); if (soltar) r.onchange = soltar;
      return r;
    };
    const inicio = document.createElement('button'); inicio.type = 'button'; inicio.id = 'voltarInicio';
    inicio.className = 'rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200 hover:ring-slate-400';
    inicio.innerHTML = '<b class="block text-sm">🏠 Voltar ao menu inicial</b><small class="block text-xs text-slate-500">Seu progresso fica salvo.</small>';
    inicio.onclick = () => { if (confirm('Voltar ao menu inicial? Seu progresso fica salvo.')) this.aoInicio(); };
    c.append(inicio);
    c.insertAdjacentHTML('beforeend', '<h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Controles</h4>');
    linha('🫲 Modo canhoto', 'Joystick na direita e botões na esquerda', chave('ajCanhoto', v.canhoto, (sim) => this.ajustes.mudar({ canhoto: sim })));
    linha('🎥 Sensibilidade da câmera', `${Math.round(v.sensibilidade * 100)}%`, faixa('ajSens', v.sensibilidade, 0.4, 2, 0.1, (n) => { this.ajustes.mudar({ sensibilidade: n }); const s = c.querySelector('#ajSens')?.closest('label')?.querySelector('small'); if (s) s.textContent = `${Math.round(n * 100)}%`; }));
    linha('↔️ Inverter eixo horizontal', 'Arrastar pra direita gira a câmera pra esquerda', chave('ajInvX', v.inverterX, (sim) => this.ajustes.mudar({ inverterX: sim })));
    linha('↕️ Inverter eixo vertical', 'Arrastar pra cima olha pra baixo (como em avião)', chave('ajInvY', v.inverterY, (sim) => this.ajustes.mudar({ inverterY: sim })));
    c.insertAdjacentHTML('beforeend', '<h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Som</h4>');
    linha('🔇 Mudo', 'Desliga todos os sons (tecla N)', chave('ajMudo', v.mudo, (sim) => this.ajustes.mudar({ mudo: sim })));
    linha('🔊 Volume', `${Math.round(v.volume * 100)}%`, faixa('ajVolume', v.volume, 0, 1, 0.05, (n) => { this.ajustes.mudar({ volume: n }); const s = c.querySelector('#ajVolume')?.closest('label')?.querySelector('small'); if (s) s.textContent = `${Math.round(n * 100)}%`; }, this.testarSom));
    linha('🚋 Som do VLT', 'O sino quando o VLT passa por perto', chave('ajSomVlt', v.somVlt, (sim) => this.ajustes.mudar({ somVlt: sim })));
    linha('🗣️ Voz do GPS', 'Fala as instruções da rota (também no mapa)', chave('ajVozGps', v.vozGps, (sim) => this.ajustes.mudar({ vozGps: sim })));
    c.insertAdjacentHTML('beforeend', '<h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Missões</h4>');
    const reset = document.createElement('button'); reset.type = 'button'; reset.id = 'recomecar';
    reset.className = 'rounded-2xl bg-white p-3 text-left ring-1 ring-red-200 hover:ring-red-400';
    reset.innerHTML = '<b class="block text-sm text-red-600">↺ Recomeçar missões</b><small class="block text-xs text-slate-500">Volta pro capítulo 1. Moedas, itens, habilidades e o Álbum continuam seus.</small>';
    reset.onclick = () => { if (confirm('Recomeçar as missões do zero? Os casos desta partida serão perdidos.')) { this.aviso = '↺ Missões recomeçadas.'; this.aoRecomecar(); this.desenhar(); } };
    c.append(reset);
    c.insertAdjacentHTML('beforeend', '<p class="text-center text-[11px] text-slate-400">Os ajustes ficam salvos neste aparelho.</p>');
  }

  private gente(c: HTMLElement): void {
    c.insertAdjacentHTML('beforeend', '<h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Rede de proteção · para onde levar os casos</h4>');
    for (const o of Object.values(ORGAOS)) {
      c.insertAdjacentHTML('beforeend', `<div class="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200"><span class="grid size-12 shrink-0 place-items-center rounded-2xl text-2xl" style="background:${o.cor}22">${o.emoji}</span><span class="min-w-0"><b class="block text-sm">${esc(o.nome)}</b><small class="block text-[11px] font-semibold text-slate-500">📍 ${esc(o.endereco)}</small><small class="mt-0.5 block text-xs text-slate-600">${esc(o.faz.charAt(0).toUpperCase() + o.faz.slice(1))}.</small></span></div>`);
    }
    c.insertAdjacentHTML('beforeend', '<h4 class="mt-1 text-xs font-extrabold uppercase tracking-wider text-slate-500">Personagens</h4>');
    for (const p of Object.values(PERSONAGENS)) {
      c.insertAdjacentHTML('beforeend', `<div class="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200"><span class="grid size-14 shrink-0 place-items-center rounded-full text-3xl ring-4" style="--tw-ring-color:${p.cor};background:${p.cor}22">${p.emoji}</span><span><b class="block font-display">${esc(p.nome)}</b><small class="text-xs text-slate-500">${esc(p.papel)}</small></span></div>`);
    }
  }
}
