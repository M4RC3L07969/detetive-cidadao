// Missões diárias: 3 tarefas por dia (uma de skate, uma da cidade, uma de passeio), iguais pra todo mundo
// naquele dia e trocadas à meia-noite. Cada uma dá moedas; fechar as 3 dá bônus e soma na sequência de dias.
// Fora da história: dá pra fazer mesmo com todos os casos resolvidos.

/** o que o jogo avisa que aconteceu (e quanto) */
export type EventoDiaria = 'skate_m' | 'pe_m' | 'manobra' | 'decolagem' | 'aceno' | 'danca' | 'faixa' | 'lugar'
  // pegada Wobbly Life
  | 'tombo' | 'presente' | 'emprego' | 'venda' | 'foto' | 'corrida' | 'arremesso' | 'agarrar' | 'derrubar' | 'gol';

interface Modelo { id: string; ev: EventoDiaria; meta: number; txt: (n: number) => string; moedas: number }

/** um sorteio por grupo, todo dia */
const GRUPOS: Modelo[][] = [
  [
    { id: 'skate', ev: 'skate_m', meta: 500, txt: (n) => `🛹 Ande ${n} m de skate, bike ou patins`, moedas: 15 },
    { id: 'manobras', ev: 'manobra', meta: 6, txt: (n) => `🤘 Acerte ${n} manobras (skate, patins, bike…)`, moedas: 15 },
    { id: 'decolagens', ev: 'decolagem', meta: 4, txt: (n) => `🛫 Decole ${n} vezes de rampa`, moedas: 15 },
  ],
  [
    { id: 'acenos', ev: 'aceno', meta: 5, txt: (n) => `👋 Acene (gesto 1) para ${n} pessoas na rua`, moedas: 15 },
    { id: 'faixas', ev: 'faixa', meta: 4, txt: (n) => `🚦 Atravesse ${n}x na faixa com o sinal fechado pros carros`, moedas: 15 },
    { id: 'dancas', ev: 'danca', meta: 3, txt: (n) => `🕺 Dance (gesto 2) ${n} vezes pela cidade`, moedas: 15 },
    { id: 'emprego', ev: 'emprego', meta: 1, txt: () => '💼 Termine um emprego (procure o 💼 na rua)', moedas: 15 },
    { id: 'presentes', ev: 'presente', meta: 2, txt: (n) => `🎁 Abra ${n} caixas-surpresa`, moedas: 15 },
  ],
  [
    { id: 'lugares', ev: 'lugar', meta: 4, txt: (n) => `🗺️ Visite ${n} lugares diferentes do Centro`, moedas: 15 },
    { id: 'pe', ev: 'pe_m', meta: 800, txt: (n) => `👟 Caminhe ${n} m a pé`, moedas: 15 },
    { id: 'fotos', ev: 'foto', meta: 2, txt: (n) => `📸 Tire ${n} fotos com pose (P)`, moedas: 15 },
    { id: 'tombos', ev: 'tombo', meta: 3, txt: (n) => `💥 Leve ${n} tombos estilosos`, moedas: 15 },
    { id: 'arremessos', ev: 'arremesso', meta: 5, txt: (n) => `✋ Agarre e arremesse ${n} objetos (F ou clique)`, moedas: 15 },
    { id: 'derrubar', ev: 'derrubar', meta: 3, txt: (n) => `🎯 Derrube ${n} pedestres com objetos arremessados`, moedas: 20 },
  ],
];
export const BONUS_MOEDAS = 30;

/** o que fica salvo no progresso do jogador */
export interface EstadoDiarias {
  dia: string;
  cont: Record<string, number>;
  feitas: string[];
  bonus: boolean;
  /** lugares já visitados hoje (pra contar só os diferentes) */
  lugares: string[];
  /** dias seguidos fechando as 3, e o último dia fechado */
  seq: number; ultimoDia: string;
}

/** data local "AAAA-MM-DD" */
export const hoje = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ontem = (d: string): string => { const [a, m, dd] = d.split('-').map(Number); return hoje(new Date(a!, m! - 1, dd! - 1)); };

/** número fixo a partir da data (todo mundo recebe as mesmas missões no mesmo dia) */
function semente(dia: string, i: number): number {
  let h = 2166136261 ^ i;
  for (const c of dia) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

export interface MissaoDiaria { id: string; ev: EventoDiaria; meta: number; txt: string; moedas: number }
export function missoesDoDia(dia: string): MissaoDiaria[] {
  return GRUPOS.map((g, i) => { const m = g[Math.floor(semente(dia, i) * g.length)]!; return { id: m.id, ev: m.ev, meta: m.meta, txt: m.txt(m.meta), moedas: m.moedas }; });
}

const VAZIO = (dia: string, antigo?: EstadoDiarias): EstadoDiarias => ({
  dia, cont: {}, feitas: [], bonus: false, lugares: [],
  // a sequência só continua se ontem fechou as 3
  seq: antigo && antigo.ultimoDia === ontem(dia) ? antigo.seq : 0, ultimoDia: antigo?.ultimoDia ?? '',
});

export interface Recompensa { missao?: MissaoDiaria; moedas: number; saber: number; todas: boolean }

export class Diarias {
  private e: EstadoDiarias;
  private missoes: MissaoDiaria[];
  private el: HTMLElement;
  private aberto = false;
  private sujo = false;

  /**
   * @param ler estado salvo (ou null)
   * @param guardar grava o estado (chamado com espera, não a cada metro)
   * @param aoCumprir dá a recompensa e avisa
   */
  constructor(ler: () => EstadoDiarias | null, private guardar: (e: EstadoDiarias) => void, private aoCumprir: (r: Recompensa) => void, private agora = () => new Date()) {
    this.e = VAZIO(hoje(this.agora()));
    this.missoes = missoesDoDia(this.e.dia);
    this.carregar(ler());
    this.el = document.createElement('div'); this.el.id = 'diarias'; this.el.hidden = true;
    this.el.title = 'Toque para ver as missões do dia (trocam à meia-noite)';
    this.el.addEventListener('click', () => { this.aberto = !this.aberto; this.el.classList.toggle('aberto', this.aberto); this.desenhar(); });
    const lado = document.getElementById('ladoDireito');
    const desafios = document.getElementById('desafios');
    if (lado && desafios?.parentElement === lado) lado.insertBefore(this.el, desafios); else (lado ?? document.body).append(this.el);
  }

  /** estado salvo (do aparelho ou do servidor); se for de outro dia, começa o dia novo */
  carregar(s: EstadoDiarias | null): void {
    const dia = hoje(this.agora());
    this.e = s && s.dia === dia ? { ...VAZIO(dia), ...s } : VAZIO(dia, s ?? undefined);
    this.missoes = missoesDoDia(dia);
    if (this.el) this.desenhar();
  }

  get estado(): EstadoDiarias { return this.e; }
  get lista(): MissaoDiaria[] { return this.missoes; }
  get feitas(): number { return this.e.feitas.length; }

  /** as 3 de hoje, com contagem (pra tela de missões do celular) */
  linhas(): { txt: string; ok: boolean; prog?: string; frac: number; premio: string }[] {
    return this.missoes.map((m) => {
      const ok = this.e.feitas.includes(m.id), n = Math.min(m.meta, Math.floor(this.e.cont[m.id] ?? 0));
      return { txt: m.txt, ok, prog: ok ? undefined : `${n}/${m.meta}${m.ev.endsWith('_m') ? ' m' : ''}`, frac: ok ? 1 : n / m.meta, premio: `R$ ${m.moedas}` };
    });
  }

  mostrar(sim: boolean): void { this.el.hidden = !sim; this.desenhar(); }

  /** o jogo conta algo (metros, manobras...). `lugar` recebe o nome do lugar em `qual` */
  registrar(ev: EventoDiaria, n = 1, qual?: string): void {
    this.virouODia();
    if (ev === 'lugar') { if (!qual || this.e.lugares.includes(qual)) return; this.e.lugares.push(qual); }
    const m = this.missoes.find((x) => x.ev === ev);
    if (!m || this.e.feitas.includes(m.id)) return;
    this.e.cont[m.id] = (this.e.cont[m.id] ?? 0) + n;
    this.sujo = true;
    if (this.e.cont[m.id]! >= m.meta) this.cumprir(m);
  }

  /** grava o que mudou (chamar de vez em quando) e redesenha a contagem */
  salvarSePreciso(): void {
    this.virouODia();
    if (!this.sujo) return;
    this.sujo = false; this.guardar(this.e);
    if (!this.el.hidden) this.desenhar();
  }

  private virouODia(): void { if (this.e.dia !== hoje(this.agora())) { this.carregar(this.e); this.guardar(this.e); } }

  private cumprir(m: MissaoDiaria): void {
    this.e.feitas.push(m.id);
    const todas = this.missoes.every((x) => this.e.feitas.includes(x.id)) && !this.e.bonus;
    let moedas = m.moedas, saber = 0;
    if (todas) {
      this.e.bonus = true; moedas += BONUS_MOEDAS; saber = 1;
      this.e.seq = this.e.ultimoDia === ontem(this.e.dia) ? this.e.seq + 1 : 1; this.e.ultimoDia = this.e.dia;
    }
    this.sujo = false; this.guardar(this.e);
    this.aoCumprir({ missao: m, moedas, saber, todas });
    this.desenhar();
  }

  /** quanto falta pra trocar (texto curto) */
  renova(): string {
    const a = this.agora(), meia = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
    const min = Math.max(1, Math.round((meia.getTime() - a.getTime()) / 60000));
    return min >= 60 ? `novas em ${Math.floor(min / 60)}h` : `novas em ${min} min`;
  }

  private desenhar(): void {
    const feitas = this.e.feitas.length, total = this.missoes.length;
    const h = document.createElement('div'); h.className = 'dtit';
    h.innerHTML = `<span class="qicone" aria-hidden="true">📅</span><small>Missões do dia</small><b>${feitas}/${total}</b><span aria-hidden="true">${this.aberto ? '▴' : '▾'}</span>`;
    const barra = document.createElement('div'); barra.className = 'dbarra';
    barra.innerHTML = `<i style="width:${(feitas / total) * 100}%"></i>`;
    const ul = document.createElement('ul');
    for (const m of this.aberto ? this.missoes : []) {
      const li = document.createElement('li'), ok = this.e.feitas.includes(m.id);
      li.className = ok ? 'ok' : '';
      const marca = document.createElement('span'); marca.className = 'dmarca'; marca.textContent = ok ? '✓' : '';
      const txt = document.createElement('span'); txt.textContent = m.txt;
      li.append(marca, txt);
      if (!ok) {
        const pr = document.createElement('em'), n = Math.min(m.meta, Math.floor(this.e.cont[m.id] ?? 0));
        pr.textContent = `${n}/${m.meta}${m.ev.endsWith('_m') ? ' m' : ''}`; li.append(pr);
      }
      const ganho = document.createElement('b'); ganho.textContent = `R$ ${m.moedas}`; li.append(ganho);
      ul.append(li);
    }
    const rodape = document.createElement('li'); rodape.className = 'drodape';
    rodape.textContent = this.e.bonus
      ? `🎉 Dia completo!${this.e.seq > 1 ? ` 🔥 ${this.e.seq} dias seguidos` : ''} · ${this.renova()}`
      : `Feche as 3: +R$ ${BONUS_MOEDAS} e 🧠 +1${this.e.seq ? ` · 🔥 ${this.e.seq} dia(s) seguidos` : ''} · ${this.renova()}`;
    if (this.aberto) ul.append(rodape);
    this.el.replaceChildren(h, barra, ...(this.aberto ? [ul] : []));
  }
}
