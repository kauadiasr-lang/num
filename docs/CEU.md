# O Céu, parte 2: o portão, a cidade e o Coliseu

O que há atrás do portão da passagem dos anjos, com os números e o motivo deles. Regras em `src/game/grace.js` (quem é aceito) e
`src/game/coliseum.js` (Coliseu e loja); cenas em `src/scenes/heaven.js` (passagem) e `src/scenes/skycity.js` (cidade); telas em
`src/ui/skycity.js`; desenho em `src/render/skycity.js`, `arena.js` (tema `marble`, lugar `colis`) e `body.js` (chifres e túnica).

## Ser aceito

- **Poupar os cinco anjos do mesmo dia**, sem ter matado nenhum: aceito, para sempre. Os anjos param de atacar e o portão se abre.
- **Matar um**: falta. O caminho de volta é tirar todas as marcas de imoralidade, tocar o **Sino do Perdão** (perto da descida) com a arma
  consagrada na mão e poupar os cinco que descem na hora. Matar um deles recomeça tudo.
- Quem volta para testar nunca é quem caiu no mesmo dia (`+3` na lista de nomes por volta do sino).
- **Matar é sempre uma escolha.** O golpe que mataria deixa o anjo de joelhos com 1 de vida; de joelhos, só o golpe dado na vez do herói
  mata. Antes, um em cada três heróis de nível alto matava sem querer, e agora isso custaria o portão.

Quanto os robôs conseguem poupar os cinco do dia, em %:

| nível | Predador | Dança | Colosso | Muralha |
| --- | --- | --- | --- | --- |
| 20 | 50 | 90 | 100 | 100 |
| 40 | 30 | 80 | 90 | 100 |
| 60 | 60 | 100 | 50 | 90 |
| 75 | 50 | 100 | 40 | 60 |

## A cidade

Portão (volta à passagem), fonte (a oração do dia, sem precisar limpar a passagem), loja de Marlene Abener, Casa dos Aceitos (os cinco que
aceitaram o herói), Coliseu e mirante (descer voando em qualquer cidade, de graça, em 1 hora). Os vencidos do Coliseu passeiam na rua.

## O Coliseu

Quatro lutas, na ordem, sempre no nível do herói. Todos são verdes, loiros e têm focinho de porco (pedido do jogador; o focinho continua
sendo só dele, de Zumberlênio e destes). A primeira luta com cada um começa com a vida cheia, e perder não custa ouro. A revanche paga menos
e não cura.

| quem | truque | resposta | prêmio |
| --- | --- | --- | --- |
| MARLENIO II, humano | guarda os seus dois últimos golpes: repetir um faz 30% do dano e ele responde | alternar três golpes | Selo do II: o rival que repete um golpe faz 30% menos |
| MARLENIO IV, elfo | a cada quatro turnos, uma flecha que não erra e atravessa a guarda | colar nele no turno do aviso | Luvas da Quarta Flecha: o seu quarto turno não erra e atravessa a guarda |
| MARLENIO V, orc | vida em cinco pedaços: um golpe só quebra um, e cada quebra o deixa 12% mais forte e empurra você | golpes rápidos em vez de um enorme | Grevas dos Cinco Pedaços: nenhum golpe tira mais que 20% da vida, três vezes por luta |
| GOAT MARLENIO, elfo e vampiro | abre sangramento e bebe 30% do dano de quem sangra; com 40% da vida, fúria até o fim | guardar, que não deixa sangrar | Chifres do GOAT: bater em quem sangra devolve 20% do dano |

GOAT não conta como criatura sombria: o Céu o perdoou, e a arma consagrada não bate mais forte nele.

**MARLENIOLTZ I** aparece no alto da lista e se levanta quando os quatro caem. A luta com ele ainda não existe.

Vitórias dos robôs em 20 lutas por estilo, com três poções. "Lê" responde ao truque; "ignora" joga como em qualquer luta:

| nível | II (ignora / lê) | IV (ignora / lê) | V | GOAT |
| --- | --- | --- | --- | --- |
| 34 | 28% / 78% | 44% / 68% | 65% | 40% |
| 50 | 21% / 66% | 43% / 55% | 60% | 35% |
| 67 | 45% / 76% | 51% / 66% | 70% | 41% |

A Dança é a que mais vence. O Predador sofre no meio do jogo: 0% a 20% contra o GOAT e 10% a 15% contra o V até o nível 50. A força é uma
reta entre pontos de nível (`Game.COLIS.FORCE`), com um degrau em 59 → 60, onde o herói ganha as peças de nível 5.

## Marlene Abener

Quatro peças únicas, por ouro e Lágrimas de Vigília (a mesma moeda da Ordem): Sandálias de Nuvem, Anel do Sol Parado, Luvas de Seda e Sininho
do Perdão. Ela é loira, sem focinho: a regra do focinho é só dos lutadores.

## Save

`hero.grace = { s: 'fault' | 'trial' | 'in', who }`, `hero.colis = { n }`, `world.heaven.t` (voltas do sino no dia). Todos opcionais: um save
antigo abre sem eles e o jogo decide pelo que já aconteceu no dia.
