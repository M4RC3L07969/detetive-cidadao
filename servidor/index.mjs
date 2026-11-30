// Servidor do Detetive Cidadão: um processo só serve o jogo (dist/), a API (ranking, jogadores, progresso) e o multiplayer.
// Uso: npm start   (ou: node servidor/index.mjs)   — porta 8797, mude com PORTA=xxxx. Banco em servidor/dados/detetive.db.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './banco.mjs';
import { ligarMultiplayer, online } from './multiplayer.mjs';

const PORTA = Number(process.env.PORTA ?? process.env.PORTA_MP ?? 8797);
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const banco = abrirBanco(process.env.BANCO ?? fileURLToPath(new URL('./dados/detetive.db', import.meta.url)));

const limpar = (s, n) => String(s ?? '').replace(/[^\p{L}\p{N}\p{Extended_Pictographic} _-]/gu, '').trim().slice(0, n);
const DIA = 86400000;
const PERIODOS = { geral: () => 0, semana: () => Date.now() - 7 * DIA, hoje: () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); } };

// limite de pedidos por IP (60 por minuto na API), contra robô e enxurrada
const pedidos = new Map();
setInterval(() => pedidos.clear(), 60000).unref();
const excedeu = (ip) => { const n = (pedidos.get(ip) ?? 0) + 1; pedidos.set(ip, n); return n > 60; };

function lerJson(req, max = 8000) {
  return new Promise((ok, falha) => {
    let corpo = '';
    req.on('data', (c) => { corpo += c; if (corpo.length > max) { falha(new Error('grande demais')); req.destroy(); } });
    req.on('end', () => { try { ok(corpo ? JSON.parse(corpo) : {}); } catch { falha(new Error('json inválido')); } });
  });
}

async function api(req, res, url) {
  const json = (code, v) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
  const ip = req.socket.remoteAddress ?? '';
  if (excedeu(ip)) return json(429, { erro: 'calma! muitos pedidos, tente em 1 minuto' });
  const eu = banco.autenticar((req.headers.authorization ?? '').replace(/^Bearer /, ''));
  const rota = `${req.method} ${url.pathname.replace(/\/[0-9a-f-]{36}(?=\/|$)/, '/:id')}`;
  const idNaUrl = url.pathname.match(/[0-9a-f-]{36}/)?.[0];
  try {
    switch (rota) {
      case 'GET /api/saude': return json(200, { ok: true, online: online(), ...banco.totais() });
      case 'POST /api/jogador': {
        const d = await lerJson(req);
        const nick = limpar(d.nick, 16) || 'Anônimo';
        const j = banco.criarJogador(nick);
        return json(201, { id: j.id, token: `${j.id}.${j.chave}` });
      }
      case 'GET /api/ranking': {
        const periodo = PERIODOS[url.searchParams.get('periodo') ?? 'geral'] ?? PERIODOS.geral;
        const desde = periodo();
        const top = banco.ranking(desde, 10).map((r) => ({ id: r.jogador, nick: r.nick, score: r.score, medal: r.medalha, time: r.tempo, win: !!r.venceu, pos: r.pos }));
        const voce = eu ? banco.posicao(desde, eu.id) : null;
        return json(200, { top, voce: voce && { pos: voce.pos, score: voce.score } });
      }
    }
    if (!eu) return json(401, { erro: 'precisa de jogador (POST /api/jogador)' });
    switch (rota) {
      case 'POST /api/partida': {
        const d = await lerJson(req);
        const nick = limpar(d.nick, 16); if (nick && nick !== eu.nick) banco.renomear(eu.id, nick);
        return json(201, banco.novaPartida(eu.id));
      }
      case 'POST /api/partida/:id': {
        const d = await lerJson(req);
        const score = Math.floor(Number(d.score));
        if (!Number.isFinite(score) || score < 0) return json(400, { erro: 'pontuação inválida' });
        const r = banco.pontuar(eu.id, idNaUrl, { score, medalha: limpar(d.medal, 4), tempo: Math.max(0, Math.floor(Number(d.time)) || 0), casos: Math.max(0, Math.min(50, Math.floor(Number(d.casos)) || 0)), venceu: !!d.win, fim: !!d.fim });
        return json(r.ok ? 200 : 422, r);
      }
      case 'GET /api/progresso': return json(200, banco.progresso(eu.id) ?? { dados: null, atualizado: 0 });
      case 'PUT /api/progresso': {
        const d = await lerJson(req, 20000);
        if (!d.dados || typeof d.dados !== 'object' || !Number.isFinite(d.dados.moedas)) return json(400, { erro: 'progresso inválido' });
        return json(200, { atualizado: banco.salvarProgresso(eu.id, d.dados) });
      }
    }
    return json(404, { erro: 'rota não existe' });
  } catch (e) {
    return json(400, { erro: e.message });
  }
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon' };
function estatico(req, res, url) {
  let arq = normalize(join(DIST, decodeURIComponent(url.pathname)));
  if (!arq.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (!existsSync(arq) || statSync(arq).isDirectory()) arq = join(DIST, 'index.html');
  if (!existsSync(arq)) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Rode "npm run build" antes de subir o servidor.'); }
  const cache = arq.includes(`${DIST}assets`) ? 'public, max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'content-type': TIPOS[extname(arq)] ?? 'application/octet-stream', 'cache-control': cache, 'content-length': statSync(arq).size });
  createReadStream(arq).pipe(res);
}

const http = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname.startsWith('/api/')) return void api(req, res, url);
  estatico(req, res, url);
});
ligarMultiplayer(http);
http.listen(PORTA, () => console.log(`Detetive Cidadão em http://0.0.0.0:${PORTA} (jogo, API e multiplayer)`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { banco.fechar(); process.exit(0); });
