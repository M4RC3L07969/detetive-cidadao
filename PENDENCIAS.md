# Pendências do Detetive Cidadão (anotadas em 2026-11-21, a partir do teste do Wallace no celular)

Itens para olhar depois, sem correção feita ainda.

## Roupas e acessórios (`src/acessorios.ts`, `src/provador.ts`, `src/roupaPele.ts`)
- **Todas as peças ficam fora do lugar**: deixam parte do corpo do Marvin aparecendo / atravessando a roupa (não encaixam).
- Conferir peça por peça no provador, com o Marvin parado e andando, e ajustar escala e posição por parte do corpo.

## Transportes (`src/wobbly/veiculos.ts`, `src/wobbly/pilotar.ts`)
- **Patinete**: falta (não aparece / não dá para pegar).
- **Patins**: a pose não encaixa no corpo.
- **Carro**: ao entrar, a **cabeça do Marvin fica para fora** do carro.
- **Tudo que existe de veículo está só na Praça XV**: espalhar pelo mapa (ex.: perto da casa do Marvin, Ouvidor, Barcas).

## VLT: linhas completas e mapa maior
- **Aumentar o mapa** até cobrir o trajeto inteiro do VLT Carioca (referência: mapa turístico da Motiva,
  `trilhos.motiva.com.br/.../mapas/mapa_rj_turismo.png`): Rodoviária, Central, Gamboa, Praia Formosa, Santos Dumont, Praça XV.
  Hoje o cenário é um recorte do Centro com 10 paradas. Regenerar com área maior pesa no celular: combinar até onde ir.
- **Escolher a linha (L1, L2, L3, L4)** ao aceitar o emprego de motorneiro, com as paradas reais de cada uma.
- **Fim da linha**: ganhar uma recompensa ao chegar no ponto final e, se quiser continuar, **trocar o sentido** e seguir
  a viagem de volta (hoje o turno acaba quando as paradas terminam).

## Tombos frequentes (lógica do "Wobbly Life": `src/wobbly/index.ts`, `molenga.ts`, `objetos.ts`)
O Marvin cai por quatro gatilhos:
1. **Parede** (`index.ts`): encostar numa parede/poste correndo ou de skate por mais de 0,08 s já derruba (nota 7–10).
   Desde que o joystick todo pra frente passou a **correr** no celular (`controles.ts`, 92%), quase todo esbarrão vira tombo,
   inclusive raspar de lado numa parede.
2. **Pedestre** (`index.ts`): passar a menos de 0,7 m de um NPC a mais de 6,5 m/s derruba os dois. Correndo (~10 m/s) ou
   de skate (9–12 m/s) isso acontece direto, principalmente **perto da casa do Marvin, que tem mais NPC**.
3. **Objeto pesado** (`objetos.ts`): chutar correndo (>7 m/s) um objeto de massa ≥ 1.
4. **Veículo**: batida pilotando ou ser atropelado.
Depois de levantar, a imunidade é de só **1,2 s** (`molenga.ts`, `recarga`), então tombos em sequência são comuns.

Ideias pra corrigir (a decidir):
- parede: só derrubar em batida de frente (ângulo entre o movimento e a parede) e com mais velocidade/tempo de contato
  (ex.: > 8 m/s e > 0,25 s); raspar de lado só freia;
- pedestre: o NPC desvia antes; tombo só de skate/veículo ou acima de ~9 m/s;
- imunidade maior depois de levantar (4–6 s);
- a corrida pelo joystick não contar como "correndo" pro tombo de parede (ou limiar maior);
- opção nos Ajustes: "Menos tombos".

## Easter egg: missão dos sanduíches
- Nova **missão do dia**: levar sanduíches para NPCs.
- Um NPC aleatório recusa: **"Não troco o meu almoço por sanduíche!"**, **cresce (fica bem alto)** e **corre atrás do Marvin
  durante um tempo**. Se pegar, o Marvin **perde todas as vidas**; se o Marvin aguentar o tempo da perseguição, o NPC desiste
  e volta ao normal. É um easter egg (sem aviso antes).

## Câmera / mundo
- A câmera fica **travada em cima** e dificulta mover; o Wallace associa a prédios pretos demais (já foram clareados, ver abaixo). Se continuar, precisa de um ponto exato para reproduzir (onde estava, em que ângulo).
- A câmera do 3º pessoa recua para perto do Marvin quando há parede no meio (`posicionarCamera`, `mapa.visada`); revisar se isso explica a "trava".

## Já tratado nesta rodada
- Tombo não tira mais foto automática (o Álbum guarda só 8 fotos e lotava; a foto manual 📸 continua).
- Veículos ~30% mais lentos (skate e família: 9/12 m/s em vez de 13/18; carro 15 em vez de 22; barco 10 em vez de 14).
- Prédios modernos e de vidro mais claros no cenário (vidro 0,5 em vez de 0,22 na textura; cores de fachada mais claras).
- Opção de voz do GPS (Ajustes e botão do mapa) e opção de desligar o som do VLT.
