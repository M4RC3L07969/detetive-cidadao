import { digitando } from './digitando';
// Gestos (emotes) do Marvin: tecla G abre a roda, 1–9 e 0 fazem direto. Os outros jogadores veem também.
// Sentar fica sentado até andar.
export type GestoId = 'acenar' | 'dancar' | 'festa' | 'sim' | 'nao' | 'girar' | 'tchau' | 'pensar' | 'apontar' | 'sentar';
export interface Gesto { id: GestoId; nome: string; emoji: string; clip?: 'Acenar' | 'Dancar' | 'Comemorar' | 'Sim' | 'Nao' | 'Girar' | 'Tchau' | 'Pensar' | 'Apontar' | 'Sentar'; duracao: number }

export const GESTOS: Gesto[] = [
  { id: 'acenar', nome: 'Acenar', emoji: '👋', clip: 'Acenar', duracao: 2.5 },
  { id: 'dancar', nome: 'Dançar', emoji: '🕺', clip: 'Dancar', duracao: 5 },
  { id: 'festa', nome: 'Comemorar', emoji: '🎉', clip: 'Comemorar', duracao: 2.5 },
  { id: 'sim', nome: 'Sim', emoji: '👍', clip: 'Sim', duracao: 1.4 },
  { id: 'nao', nome: 'Não', emoji: '🙅', clip: 'Nao', duracao: 1.4 },
  { id: 'girar', nome: 'Girar', emoji: '🌀', clip: 'Girar', duracao: 1.2 },
  { id: 'tchau', nome: 'Tchau', emoji: '🙋', clip: 'Tchau', duracao: 2 },
  { id: 'pensar', nome: 'Pensar', emoji: '🤔', clip: 'Pensar', duracao: 3 },
  { id: 'apontar', nome: 'Apontar', emoji: '👉', clip: 'Apontar', duracao: 1.5 },
  { id: 'sentar', nome: 'Sentar', emoji: '🪑', clip: 'Sentar', duracao: 600 },
];

export const ehGesto = (id: unknown): id is GestoId => GESTOS.some((g) => g.id === id);

/** roda de gestos na tela + atalhos de teclado */
export function criarRodaGestos(aoEscolher: (id: GestoId) => void, ativo: () => boolean, liberado: (id: GestoId) => boolean = () => true): void {
  const roda = document.createElement('div'); roda.id = 'gestos'; roda.hidden = true;
  roda.setAttribute('role', 'menu'); roda.setAttribute('aria-label', 'Gestos');
  GESTOS.forEach((g, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.gesto = g.id;
    const ang = (i / GESTOS.length) * Math.PI * 2 - Math.PI / 2;
    b.style.setProperty('--x', `${Math.cos(ang) * 118}px`); b.style.setProperty('--y', `${Math.sin(ang) * 118}px`);
    b.innerHTML = `<b>${g.emoji}</b><span>${(i + 1) % 10} · ${g.nome}</span>`;
    b.onclick = () => { fechar(); if (liberado(g.id)) aoEscolher(g.id); };
    roda.append(b);
  });
  const centro = document.createElement('div'); centro.className = 'centro'; centro.textContent = 'Gestos';
  roda.append(centro);
  document.body.append(roda);
  const botao = document.createElement('button'); botao.id = 'btnGestos'; botao.type = 'button'; botao.title = 'Gestos (G)'; botao.textContent = '😀'; botao.hidden = true;
  /** gestos da lojinha ainda não comprados aparecem com cadeado */
  const marcar = () => roda.querySelectorAll<HTMLButtonElement>('button[data-gesto]').forEach((b) => { b.classList.toggle('trancado', !liberado(b.dataset.gesto as GestoId)); });
  botao.onclick = () => { if (ativo()) { marcar(); roda.hidden = !roda.hidden; } };
  (document.getElementById('dock') ?? document.body).append(botao);
  const fechar = () => { roda.hidden = true; };
  addEventListener('keydown', (e) => {
    if (e.repeat || digitando(e) || !ativo()) return;
    const k = e.key.toLowerCase();
    if (k === 'g') { marcar(); roda.hidden = !roda.hidden; }
    else if (k === 'escape') fechar();
    else if (/^[0-9]$/.test(k)) { const g = GESTOS[(Number(k) + 9) % 10]; if (!g) return; fechar(); if (liberado(g.id)) aoEscolher(g.id); }
  });
}
