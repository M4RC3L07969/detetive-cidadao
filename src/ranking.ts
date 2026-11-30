// Ranking Top 10. Publicado como Artifact do Claude usa o db do Claude (window.claude com db + user);
// fora dele usa o servidor do jogo (servidor/index.mjs, /api). Sem nenhum dos dois, avisa que está indisponível.

interface Doc { id: string; data(): Record<string, unknown> }
interface DocRef { get(): Promise<{ data(): Record<string, unknown> | undefined }>; set(v: Record<string, unknown>): Promise<void> }
interface Colecao {
  doc(id: string): DocRef;
  orderBy(campo: string, dir: 'asc' | 'desc'): Colecao;
  limit(n: number): Colecao;
  onSnapshot(ok: (s: { docs: Doc[] }) => void, erro: (e: unknown) => void): void;
}
interface ClaudeRuntime { use(cap: 'db'): Promise<{ collection(n: string): Colecao } | null>; use(cap: 'user'): Promise<{ id(): Promise<string> } | null> }
declare global { interface Window { claude?: ClaudeRuntime } }

export interface Linha { id: string; nick?: string; score?: number; medal?: string }

export class Ranking {
  private linhas: Linha[] | null = null;
  private erro = false;
  private db: { collection(n: string): Colecao } | null = null;
  private uid: string | null = null;
  /** modo servidor local (fora do Claude) */
  private local = false;

  constructor() {
    this.render();
    void this.conectar();
  }

  private async conectar(): Promise<void> {
    const prazo = setTimeout(() => { if (this.linhas === null) { this.erro = true; this.render(); } }, 10000);
    try {
      const c = window.claude;
      if (!c?.use) { clearTimeout(prazo); await this.conectarLocal(); return; }
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      if (!db) throw new Error('sem db');
      this.db = db;
      if (user) this.uid = await user.id();
      db.collection('ranking').orderBy('score', 'desc').limit(10).onSnapshot(
        (s) => { clearTimeout(prazo); this.linhas = s.docs.map((d) => ({ id: d.id, ...d.data() })); this.render(); },
        () => { clearTimeout(prazo); this.erro = true; this.linhas = null; this.render(); },
      );
    } catch {
      clearTimeout(prazo); this.erro = true; this.render();
    }
  }

  /** ranking no servidor do jogo (servidor/index.mjs): jogador com chave secreta, partidas validadas pelo servidor */
  token = '';
  private partida = '';
  private periodo: 'geral' | 'semana' | 'hoje' = 'geral';
  private voce: { pos: number; score: number } | null = null;
  private async conectarLocal(): Promise<void> {
    try {
      try { this.token = localStorage.getItem('dc_token') ?? ''; } catch { /* */ }
      this.local = true;
      await this.buscarLocal().catch((e) => { this.local = false; throw e; });
      if (!this.token) {
        const r = await fetch('api/jogador', { method: 'POST', body: JSON.stringify({ nick: 'Detetive' }) });
        if (r.ok) { this.token = ((await r.json()) as { token: string }).token; try { localStorage.setItem('dc_token', this.token); } catch { /* */ } }
      }
      this.uid = this.token.slice(0, this.token.lastIndexOf('.')) || null;
      setInterval(() => void this.buscarLocal().catch(() => {}), 10000);
      this.aoConectar();
    } catch { this.erro = true; this.linhas = null; this.render(); }
  }
  /** chamado quando o servidor responde (pra sincronizar o progresso) */
  aoConectar: () => void = () => {};
  get online(): boolean { return this.local && !!this.token; }
  /** pedido autenticado à API */
  api(caminho: string, init: RequestInit = {}): Promise<Response> {
    return fetch(`api/${caminho}`, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${this.token}`, ...init.headers } });
  }

  private async buscarLocal(): Promise<void> {
    const r = await this.api(`ranking?periodo=${this.periodo}`); if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { top: Linha[]; voce: { pos: number; score: number } | null };
    this.linhas = j.top; this.voce = j.voce; this.erro = false; this.render();
  }

  /** começo da partida: o servidor marca a hora (pra recusar pontos impossíveis) */
  async iniciar(nick: string): Promise<void> {
    if (!this.online) return;
    try { const r = await this.api('partida', { method: 'POST', body: JSON.stringify({ nick }) }); if (r.ok) this.partida = ((await r.json()) as { id: string }).id; } catch { /* sem rede: joga sem ranking */ }
  }

  render(): void {
    for (const el of document.querySelectorAll<HTMLElement>('.rlist')) {
      el.textContent = '';
      if (this.local) {   // abas de período e a sua posição
        const abas = document.createElement('div'); abas.className = 'rabas';
        for (const [p, nome] of [['geral', 'Geral'], ['semana', 'Semana'], ['hoje', 'Hoje']] as const) {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = nome; b.setAttribute('aria-pressed', String(p === this.periodo));
          b.onclick = () => { this.periodo = p; void this.buscarLocal().catch(() => {}); };
          abas.append(b);
        }
        el.append(abas);
      }
      const aviso = (txt: string) => { const m = document.createElement('span'); m.className = 'muted'; m.textContent = txt; el.appendChild(m); };
      if (this.linhas === null) { aviso(this.erro ? 'Ranking indisponível aqui (entre com sua conta no Claude para participar).' : 'Carregando ranking…'); continue; }
      if (!this.linhas.length) { aviso('Ninguém no ranking ainda. Seja o primeiro!'); continue; }
      this.linhas.forEach((r, i) => {
        const row = document.createElement('div'); row.className = 'row' + (r.id === this.uid ? ' me' : '');
        const a = document.createElement('b'); a.textContent = ['🥇', '🥈', '🥉'][i] ?? `${i + 1}º`;
        const n = document.createElement('span'); n.className = 'n'; n.textContent = String(r.nick || 'Anônimo') + (r.medal ? ` ${r.medal}` : '');
        const s = document.createElement('b'); s.textContent = `${Number(r.score) || 0} pts`;
        row.append(a, n, s); el.appendChild(row);
      });
      if (this.voce && !this.linhas.some((r) => r.id === this.uid)) {
        const v = document.createElement('div'); v.className = 'row me';
        v.innerHTML = `<b>${this.voce.pos}º</b><span class="n">Você</span><b>${this.voce.score} pts</b>`; el.appendChild(v);
      }
    }
  }

  async salvar(dados: { nick: string; score: number; medal: string; time: number; win: boolean; casos?: number; fim?: boolean }): Promise<string> {
    if (this.local && this.uid) {
      try {
        if (!this.partida) return 'Pontuação não enviada: a partida não foi registrada no servidor.';
        const r = await this.api(`partida/${this.partida}`, { method: 'POST', body: JSON.stringify(dados) });
        const j = (await r.json()) as { ok?: boolean; erro?: string; recorde?: boolean; score?: number };
        void this.buscarLocal().catch(() => {});
        if (!j.ok) return `Não salvou: ${j.erro ?? 'erro'}.`;
        return j.recorde ? '🎉 Novo recorde salvo no ranking!' : `Seu recorde continua sendo ${j.score} pts.`;
      } catch { return 'Não deu para salvar no ranking (servidor local fora do ar).'; }
    }
    if (!this.db || !this.uid) return 'Pontuação não enviada: o ranking só funciona com conta no Claude e acesso de participante.';
    try {
      const ref = this.db.collection('ranking').doc(this.uid);
      const antigo = (await ref.get()).data();
      if (antigo && Number(antigo.score) >= dados.score) return `Seu recorde continua sendo ${String(antigo.score)} pts.`;
      await ref.set({ ...dados, at: Date.now() });
      return '🎉 Novo recorde salvo no ranking!';
    } catch (e) {
      return `Não deu para salvar no ranking (${(e as { code?: string })?.code ?? 'erro'}).`;
    }
  }
}
