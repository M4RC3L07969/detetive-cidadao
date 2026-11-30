// Multiplayer do Detetive Cidadão: repassa posições e gestos entre jogadores da mesma sala (WebSocket em /mp).
// Quem sobe o servidor é servidor/index.mjs.
import { WebSocketServer } from 'ws';

const MAX_POR_SALA = 30;
const CORES = ['#e63946', '#2a9d8f', '#f4a261', '#8e44ad', '#1d78d6', '#e76f51', '#43aa8b', '#d63384', '#b08900', '#00838f'];

/** sala → (id → jogador) */
const salas = new Map();
let proximoId = 1;

/** quantos jogadores conectados agora (todas as salas) */
export const online = () => [...salas.values()].reduce((n, m) => n + m.size, 0);

/** liga o multiplayer (WebSocket em /mp) num servidor HTTP já criado */
export function ligarMultiplayer(http) {
  const wss = new WebSocketServer({ server: http, path: '/mp' });
  // erro com um jogador não derruba o servidor de todo mundo
  wss.on('connection', (ws, req) => { try { conexao(ws, req); } catch (e) { console.error('erro na conexão:', e); ws.close(); } });
}
const enviar = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const limpar = (s, n) => String(s ?? '').replace(/[^\p{L}\p{N}\p{Extended_Pictographic} _-]/gu, '').trim().slice(0, n);

function conexao(ws, req) {
  const url = new URL(req.url ?? '/', 'http://x');
  const sala = (limpar(url.searchParams.get('sala'), 8) || 'GERAL').toUpperCase();
  const membros = salas.get(sala) ?? new Map();
  if (membros.size >= MAX_POR_SALA) { enviar(ws, { t: 'cheia' }); ws.close(); return; }
  salas.set(sala, membros);

  const id = proximoId++;
  const usadas = new Set([...membros.values()].map((j) => j.cor));
  // cor do nome comprada na lojinha do jogo (hex), senão a primeira livre da sala
  const corPedida = String(url.searchParams.get('cor') ?? '');
  const cor = /^#[0-9a-f]{6}$/i.test(corPedida) ? corPedida : CORES.find((c) => !usadas.has(c)) ?? CORES[id % CORES.length];
  const eu = { id, ws, nick: limpar(url.searchParams.get('nick'), 16) || `Detetive ${id}`, cor, skin: limpar(url.searchParams.get('skin'), 12) || 'classico', titulo: limpar(url.searchParams.get('titulo'), 24), estado: null };
  membros.set(id, eu);

  // quem já está na sala
  enviar(ws, { t: 'oi', id, cor, sala, outros: [...membros.values()].filter((j) => j.id !== id).map(({ id, nick, cor, skin, titulo, estado }) => ({ id, nick, cor, skin, titulo, estado })) });
  for (const j of membros.values()) if (j.id !== id) enviar(j.ws, { t: 'entrou', id, nick: eu.nick, cor, skin: eu.skin, titulo: eu.titulo });
  console.log(`[${sala}] + ${eu.nick} (${membros.size} na sala)`);

  ws.on('message', (dados) => {
    let m; try { m = JSON.parse(String(dados)); } catch { return; }
    if (m.t === 'pos' && Array.isArray(m.p) && (m.p.length === 7 || m.p.length === 8) && m.p.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      eu.estado = m.p;
      const msg = JSON.stringify({ t: 'pos', id, p: m.p, s: typeof m.s === 'string' ? m.s.slice(0, 20) : '' });
      for (const j of membros.values()) if (j.id !== id && j.ws.readyState === 1) j.ws.send(msg);
    } else if (m.t === 'ev' && ['pulo', 'festa', 'acenar', 'dancar', 'sim', 'nao', 'girar', 'tchau', 'pensar', 'apontar', 'sentar', 'kickflip', '360flip', 'giro360', 'mortal', 'tailwhip', 'superman', 'barspin'].includes(m.e)) {
      for (const j of membros.values()) if (j.id !== id) enviar(j.ws, { t: 'ev', id, e: m.e });
    } else if (['agarrar', 'arremessar', 'solto'].includes(m.t) && membros.has(m.alvo) && m.alvo !== id) {
      // agarrar amigo (pegada Wobbly Life): quem agarra avisa o agarrado; o agarrado avisa quando escapa
      const vx = Number.isFinite(m.vx) ? Math.max(-30, Math.min(30, m.vx)) : 0, vz = Number.isFinite(m.vz) ? Math.max(-30, Math.min(30, m.vz)) : 0;
      enviar(membros.get(m.alvo).ws, { t: m.t, id, vx, vz });
    } else if (m.t === 'acerto' && membros.has(m.alvo) && m.alvo !== id && [m.dx, m.dz, m.f].every((v) => typeof v === 'number' && Number.isFinite(v))) {
      // objeto arremessado acertou outro jogador: ele cai na tela dele e todo mundo na sala vê a queda
      const dx = Math.max(-40, Math.min(40, m.dx)), dz = Math.max(-40, Math.min(40, m.dz)), f = Math.max(0, Math.min(20, m.f));
      for (const j of membros.values()) {
        if (j.id === id) continue;
        enviar(j.ws, j.id === m.alvo ? { t: 'acerto', id, dx, dz, f } : { t: 'caiu', id: m.alvo, dx, dz });
      }
    }
  });

  ws.on('close', () => {
    membros.delete(id);
    if (membros.size === 0) salas.delete(sala);
    for (const j of membros.values()) enviar(j.ws, { t: 'saiu', id });
    console.log(`[${sala}] - ${eu.nick} (${membros.size} na sala)`);
  });
}
