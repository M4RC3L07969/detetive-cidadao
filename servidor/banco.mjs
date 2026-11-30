// Banco do Detetive Cidadão (SQLite embutido no Node): jogadores, partidas (ranking) e progresso da lojinha.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';

const hash = (s) => createHash('sha256').update(s).digest('hex');

/** pontos máximos possíveis numa partida com `seg` segundos (casos com combo, desafios, páginas e bônus finais) */
export const tetoPontos = (seg) => Math.min(100000, 2500 + seg * 30);

export function abrirBanco(arquivo) {
  mkdirSync(dirname(arquivo), { recursive: true });
  const novo = !existsSync(arquivo);
  const db = new DatabaseSync(arquivo);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS jogadores (id TEXT PRIMARY KEY, chave TEXT NOT NULL, nick TEXT NOT NULL, criado INTEGER NOT NULL, visto INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS partidas (
      id TEXT PRIMARY KEY, jogador TEXT NOT NULL REFERENCES jogadores(id), inicio INTEGER NOT NULL, atualizado INTEGER NOT NULL,
      score INTEGER NOT NULL DEFAULT 0, medalha TEXT NOT NULL DEFAULT '', tempo INTEGER NOT NULL DEFAULT 0,
      casos INTEGER NOT NULL DEFAULT 0, venceu INTEGER NOT NULL DEFAULT 0, terminada INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS partidas_score ON partidas(score DESC);
    CREATE INDEX IF NOT EXISTS partidas_jogador ON partidas(jogador);
    CREATE TABLE IF NOT EXISTS progresso (jogador TEXT PRIMARY KEY REFERENCES jogadores(id), dados TEXT NOT NULL, atualizado INTEGER NOT NULL);
  `);
  if (novo) importarRankingAntigo(db, arquivo);

  const q = {
    novoJogador: db.prepare('INSERT INTO jogadores (id, chave, nick, criado, visto) VALUES (?, ?, ?, ?, ?)'),
    jogador: db.prepare('SELECT id, nick, chave FROM jogadores WHERE id = ?'),
    renomear: db.prepare('UPDATE jogadores SET nick = ?, visto = ? WHERE id = ?'),
    novaPartida: db.prepare('INSERT INTO partidas (id, jogador, inicio, atualizado) VALUES (?, ?, ?, ?)'),
    partida: db.prepare('SELECT * FROM partidas WHERE id = ? AND jogador = ?'),
    pontuar: db.prepare('UPDATE partidas SET score = ?, medalha = ?, tempo = ?, casos = ?, venceu = ?, terminada = ?, atualizado = ? WHERE id = ?'),
    recorde: db.prepare('SELECT MAX(score) AS s FROM partidas WHERE jogador = ?'),
    progresso: db.prepare('SELECT dados, atualizado FROM progresso WHERE jogador = ?'),
    salvarProgresso: db.prepare('INSERT INTO progresso (jogador, dados, atualizado) VALUES (?, ?, ?) ON CONFLICT(jogador) DO UPDATE SET dados = excluded.dados, atualizado = excluded.atualizado'),
    totais: db.prepare('SELECT (SELECT COUNT(*) FROM jogadores) AS jogadores, (SELECT COUNT(*) FROM partidas WHERE score > 0) AS partidas, (SELECT COUNT(*) FROM partidas WHERE venceu = 1) AS vitorias'),
  };
  // melhor partida de cada jogador desde `desde`; empate: quem fez em menos tempo
  const rankingSql = `
    WITH melhor AS (
      SELECT p.jogador, p.score, p.medalha, p.tempo, p.venceu, p.atualizado,
             ROW_NUMBER() OVER (PARTITION BY p.jogador ORDER BY p.score DESC, p.tempo ASC) AS n
      FROM partidas p WHERE p.score > 0 AND p.atualizado >= ?)
    SELECT m.jogador, j.nick, m.score, m.medalha, m.tempo, m.venceu,
           RANK() OVER (ORDER BY m.score DESC, m.tempo ASC) AS pos
    FROM melhor m JOIN jogadores j ON j.id = m.jogador WHERE m.n = 1 ORDER BY pos`;
  const ranking = db.prepare(`${rankingSql} LIMIT ?`);
  const posicao = db.prepare(`SELECT * FROM (${rankingSql}) WHERE jogador = ?`);

  return {
    /** cria jogador; a chave volta só agora (no banco fica o hash) */
    criarJogador(nick) {
      const id = randomUUID(), chave = randomBytes(24).toString('base64url'), t = Date.now();
      q.novoJogador.run(id, hash(chave), nick, t, t);
      return { id, chave };
    },
    /** confere "id.chave" do cabeçalho Authorization */
    autenticar(token) {
      const txt = String(token ?? ''), ponto = txt.lastIndexOf('.');
      const id = txt.slice(0, ponto), chave = txt.slice(ponto + 1);
      if (!id || !chave) return null;
      const j = q.jogador.get(id);
      return j && j.chave === hash(chave) ? { id: j.id, nick: j.nick } : null;
    },
    renomear(id, nick) { q.renomear.run(nick, Date.now(), id); },
    novaPartida(jogador) { const id = randomUUID(), t = Date.now(); q.novaPartida.run(id, jogador, t, t); return { id, inicio: t }; },
    /**
     * registra a pontuação (só sobe) de uma partida aberta. Recusa pontos impossíveis pro tempo que passou.
     * @returns {{ ok: boolean, erro?: string, recorde?: boolean, score?: number }}
     */
    pontuar(jogador, partidaId, d) {
      const p = q.partida.get(partidaId, jogador);
      if (!p) return { ok: false, erro: 'partida não encontrada' };
      if (p.terminada) return { ok: false, erro: 'partida já terminou' };
      const agora = Date.now(), seg = (agora - p.inicio) / 1000;
      if (d.score > tetoPontos(seg)) return { ok: false, erro: 'pontuação impossível para o tempo de jogo' };
      const anterior = q.recorde.get(jogador).s ?? 0;
      const score = Math.max(p.score, d.score);
      q.pontuar.run(score, d.medalha, Math.min(d.tempo, Math.ceil(seg) + 5), d.casos, d.venceu ? 1 : 0, d.fim ? 1 : 0, agora, partidaId);
      return { ok: true, recorde: score > anterior, score: Math.max(score, anterior) };
    },
    ranking(desde, limite) { return ranking.all(desde, limite); },
    posicao(desde, jogador) { return posicao.get(desde, jogador) ?? null; },
    progresso(jogador) { const r = q.progresso.get(jogador); return r ? { dados: JSON.parse(r.dados), atualizado: r.atualizado } : null; },
    salvarProgresso(jogador, dados) { const t = Date.now(); q.salvarProgresso.run(jogador, JSON.stringify(dados), t); return t; },
    totais() { return q.totais.get(); },
    fechar() { db.close(); },
  };
}

/** traz os recordes do ranking.json do protótipo (sem chave: ficam no ranking mas ninguém mais pontua por eles) */
function importarRankingAntigo(db, arquivo) {
  const antigo = new URL('./ranking.json', import.meta.url);
  if (!existsSync(antigo)) return;
  try {
    const r = JSON.parse(readFileSync(antigo, 'utf8'));
    const j = db.prepare('INSERT OR IGNORE INTO jogadores (id, chave, nick, criado, visto) VALUES (?, ?, ?, ?, ?)');
    const p = db.prepare('INSERT INTO partidas (id, jogador, inicio, atualizado, score, medalha, tempo, venceu, terminada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)');
    for (const [id, v] of Object.entries(r)) {
      j.run(`antigo-${id}`, '-', String(v.nick ?? 'Anônimo').slice(0, 16), v.at ?? 0, v.at ?? 0);
      p.run(randomUUID(), `antigo-${id}`, v.at ?? 0, v.at ?? 0, Number(v.score) || 0, String(v.medal ?? ''), Number(v.time) || 0, v.win ? 1 : 0);
    }
    renameSync(antigo, `${antigo.pathname}.importado`);
    console.log(`ranking.json importado (${Object.keys(r).length} recordes) para ${arquivo}`);
  } catch (e) { console.warn('não deu pra importar ranking.json:', e.message); }
}
