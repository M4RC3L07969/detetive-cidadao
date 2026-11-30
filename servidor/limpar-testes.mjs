// Tira do banco os jogadores falsos criados pelos testes antigos (antes de terem banco próprio).
// Uso: node --no-warnings servidor/limpar-testes.mjs [banco]   — faz backup ao lado antes de apagar.
// Contas da rede (ad:...) nunca são tocadas.
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const arquivo = process.argv[2] ?? fileURLToPath(new URL('./dados/detetive.db', import.meta.url));
const APELIDOS = ['Teste', 'Ana', 'Bia', 'Solo', 'Foto', 'Clima', 'Detetive', 'Dbg', 'Perf'];
const db = new DatabaseSync(arquivo);
const falsos = db.prepare(`SELECT id FROM jogadores WHERE id NOT LIKE 'ad:%' AND (nick IN (${APELIDOS.map(() => '?').join(',')}) OR nick GLOB 'Rank[0-9]*')`)
  .all(...APELIDOS).map((r) => r.id);
if (!falsos.length) { console.log('nada pra limpar'); process.exit(0); }
const backup = `${arquivo}.antes-limpeza-${Date.now()}`;
db.exec(`VACUUM INTO '${backup.replaceAll("'", "''")}'`);
const apagar = (tabela, coluna) => db.prepare(`DELETE FROM ${tabela} WHERE ${coluna} = ?`);
const [p, g, j] = [apagar('partidas', 'jogador'), apagar('progresso', 'jogador'), apagar('jogadores', 'id')];
db.exec('BEGIN');
for (const id of falsos) { p.run(id); g.run(id); j.run(id); }
db.exec('COMMIT');
console.log(`${falsos.length} jogadores de teste apagados (backup: ${backup})`);
