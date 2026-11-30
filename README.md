# Detetive Cidadão

Jogo 3D educativo sobre direitos do cidadão, feito para o **Hack Brasil 2026** pelo time **GambIArra**.

![Marvin no Centro do Rio](docs/jogo.jpg)

Você é o Marvin, detetive da Central do Cidadão. Pelo Centro do Rio (Convento do Carmo, Praça XV, Paço, Arco do Teles, Barcas, escola, posto de saúde) e em Niterói, do outro lado da baía, tem gente com um direito desrespeitado: criança sem escola, paciente sem remédio, trabalhador sem salário. Em cada caso você:

1. fala com a pessoa marcada com **?**;
2. ouve as testemunhas e junta as pistas no caderno;
3. aponta qual direito da Constituição foi desrespeitado;
4. leva o caso a quem resolve: a Central do Cidadão (quando o erro é do Estado), a Defensoria Pública ou o Ministério Público.

O mapa é o Centro do Rio de verdade, em escala real, gerado a partir do OpenStreetMap. A Central do Cidadão é um órgão fictício; os outros órgãos e endereços são reais.

## Equipe

- Marcelo de Moura Maia Júnior
- Wallace da Silva Barbosa
- Maria Luiza Gonçalves Pontes Rocha Dos Santos

## Como jogar

| Tecla | Ação |
|---|---|
| W A S D / setas | andar |
| Mouse (clique na tela) · Q / R | girar a câmera |
| Shift | correr |
| Espaço | pular |
| C ou Ctrl | agachar |
| E | falar, entrar e sair dos prédios |
| K | subir e descer do skate |
| M | mapa grande |
| Tab | missões |
| V | 1ª ou 3ª pessoa |
| P | tirar foto |
| N | som ligado/desligado |

No celular, o jogo mostra um joystick e botões na tela.

## Tecnologia

TypeScript, three.js, Vite e Tailwind v4. O jogo é um site estático; o servidor do jogo (Node + SQLite) adiciona ranking de verdade, progresso salvo e multiplayer.

## Rodar

```bash
npm install
npm run dev        # desenvolvimento, com recarga automática (abre na rede local também)
npm run build      # gera dist/: copie a pasta para qualquer servidor estático
npm run preview    # serve o dist/ localmente
npm run teste      # teste de ponta a ponta (Playwright, usa o Chrome instalado)
                   # (sobe sozinho um servidor de teste na 8798 com banco descartável: não suja o ranking de verdade)
node --no-warnings servidor/limpar-testes.mjs   # tira do banco real jogadores falsos de testes antigos (faz backup antes)
npm start          # servidor do jogo: serve o dist/, a API (ranking, progresso) e o multiplayer na porta 8797
```

O servidor guarda tudo em `servidor/dados/detetive.db` (SQLite embutido no Node 22+). Rotas: `POST /api/jogador`, `POST /api/partida`, `POST /api/partida/:id` (pontos validados pelo tempo de jogo), `GET /api/ranking?periodo=geral|semana|hoje`, `GET/PUT /api/progresso`, `GET /api/saude`. Multiplayer em `ws://…/mp`.

`dist/` não abre com duplo clique (`file://`), porque o navegador bloqueia o carregamento dos modelos. Use qualquer servidor: `npm run preview`, `npx serve dist`, `python3 -m http.server -d dist`, GitHub Pages, Netlify, etc.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `src/main.ts` | entrada: fontes, Tailwind e início do jogo |
| `src/dados.ts` | conteúdo: casos, missões, títulos, zonas, páginas, colisão dos prédios |
| `src/motor.ts` | renderizador, cena, luzes, câmera, colisão, ajudantes de geometria |
| `src/carregamento.ts` | tela de carregamento com progresso real |
| `src/cenario.ts` | carrega `cenario.glb` + mar, barca, nuvens e placas |
| `src/claustro.ts` | interior do Convento |
| `src/personagens.ts` | Marvin (modelo animado), NPCs e páginas da CF |
| `src/transito.ts` | carros, ônibus e VLT |
| `src/controles.ts` | teclado, joystick de toque e câmera |
| `src/ranking.ts` | Top 10 (servidor do jogo, ou db do Claude quando publicado como Artifact) |
| `src/tw.css` | todo o visual em Tailwind v4 (tema, variantes de celular/deitado/canhoto, componentes) |
| `src/clima.ts` | dia e noite, postes, estrelas, chuva com poças |
| `src/historia.ts` | capítulos e personagens (Dra. Helena, Téo, Barão do Descaso) |
| `src/progresso.ts` | moedas, catálogo da loja, habilidades e conquistas (salvo no aparelho e no servidor) |
| `src/menu.ts` / `src/provador.ts` | celular do jogo (apps) e a prévia 3D dos itens |
| `src/rosto.ts` / `src/skins.ts` | rosto vivo do Marvin (olhos, piscar, expressões) e cor da camiseta |
| `src/roupaPele.ts` / `src/acessorios.ts` / `src/rastro.ts` | roupas que dobram com o corpo, chapéus e peças montadas, rastros |
| `src/central.ts` | interior da Central do Cidadão |
| `src/ajustes.ts` | canhoto, volume, mudo, sensibilidade |
| `src/interiores.ts` | Paço Imperial, Estação das Barcas, Escola Estadual e Posto de Saúde por dentro |
| `src/niteroi.ts` | a segunda fase: orla de Niterói, MAC e estação Arariboia |
| `src/trabalhadores.ts` | camelô, mate, guarda, turistas, fila das Barcas, pescador e vendedora de coco |
| `servidor/` | `index.mjs` (HTTP + API), `banco.mjs` (SQLite), `multiplayer.mjs` (WebSocket) |
| `src/jogo.ts` | regras, HUD, casos e o loop |
| `public/modelos/` | `cenario.glb` (Blender) e `marvin.glb` (com animações) |
| `src/mapa.ts` | mapa real: colisão por polígono, ruas, pontos |
| `src/lugares.ts` | onde ficam casos, zonas, páginas e placas no mapa real |
| `blender/osm_cenario.py` | gera `cenario.glb` + `mapa.json` a partir do OpenStreetMap; não precisa de GPU |
| `blender/osm/centro.json` | recorte do OpenStreetMap em volta da Praça XV |

## Regerar o cenário

```bash
BLENDER=~/Downloads/blender-5.2.3-linux-x64/blender npm run cenario
```

Escala real (1 unidade = 1 metro), origem na Praça XV, x = leste, z = sul. Colisão, ruas dos carros e posição dos casos saem do mesmo `mapa.json`.

## Créditos e licença

- Código sob a licença MIT (veja `LICENSE`).
- Dados do mapa © colaboradores do OpenStreetMap, licença ODbL.
- Fotos de referência do cenário (`blender/referencias/praca_xv/fotos_wallace/`): Wallace da Silva Barbosa.
