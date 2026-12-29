# Vigília, parte 4: Cova e Aurora, a Ira da Aurora e o Céu

O que muda no jogo, com os números e o motivo deles. As regras moram em `src/game/wrath.js` (arma, chefe, Cálice) e
`src/game/heaven.js` (Céu, imoralidade); as telas em `src/ui/dawn.js`, `src/scenes/heaven.js` e `src/scenes/angelfight.js`; o desenho
em `src/render/angelart.js`, `angels.js`, `heaven.js`, `vigil.js` (asas) e `weapons.js` (a arma).

## O caminho

1. O rito da Vigília consagra a arma da mão (`pg_…`).
2. Vencer Zumberlênio com ela: a própria arma vira **Cova e Aurora** (`ca_…`), sem cópia. Leva o encantamento e a runa, poupa (regra da
   consagrada) e marca com a Marca do Osso (regra da arma de osso). Não aceita outros. Quem já o venceu consegue na revanche.
3. **Seraphiel, a Ira da Aurora** desce logo depois (só na primeira vez). A noite clareia e os mortos da Necrópole param (`ctx.calm`).
   Quem perde chama de novo na Ficha, aba Linhagem. A vida volta cheia e perder não custa ouro.
4. Vencer dá o **Cálice de Seraphiel**: Chama até 8 (era 5) e um par de asas, uma de osso e uma de luz. Quem não tem linhagem é jurado à
   Vigília ao beber; quem tem outra precisa renunciar antes.
5. As asas abrem um cartão no Portão: **o Céu**. O que há atrás do portão da passagem está em `docs/CEU.md`.

## Seraphiel

Luta no nível do herói, sem Poupar, em três fases: o julgamento (lança avisada), seis asas em brasa (voa: só arco, arremesso, lança ou
feitiço alcançam; o mergulho guardado crava ela no chão) e aurora partida (estouro na pista inteira).

A força (`Game.WRATH.FORCE`) é uma reta entre pontos de nível, porque um número só não servia. Ela quase não desvia (`dodge -44`): com a
esquiva comum, o Colosso errava um golpe em três e nunca vencia depois do nível 60, enquanto a Dança vencia sempre.

Vitórias dos robôs em 12 lutas por estilo, com três poções médias e sem a Chama de 8:

| nível | Colosso | Predador | Dança | Muralha | média |
| --- | --- | --- | --- | --- | --- |
| 12 / 20 | 7 / 10 | 4 / 4 | 2 / 8 | 1 / 4 | 41% |
| 26 / 32 | 9 / 6 | 4 / 1 | 6 / 3 | 6 / 1 | 37% |
| 36 | 8 | 4 | 6 | 0 | 37% |
| 40 / 46 | 4 / 6 | 1 / 0 | 8 / 11 | 2 / 0 | 33% |
| 52 / 58 | 5 / 5 | 1 / 3 | 7 / 12 | 1 / 1 | 36% |
| 62 / 68 | 5 / 7 | 1 / 1 | 10 / 12 | 6 / 10 | 54% |
| 75 | 4 | 2 | 12 | 8 | 54% |

Os outros chefes, no nível deles, ficam em torno de 77%; o Rei da Cova, no nível 30, também. É a luta mais dura do jogo. A Muralha no meio
do jogo e o Predador são os que mais sofrem; o robô não troca de arma nem se prepara, e a revanche é livre.

## O Céu

Uma passagem de cinco anjos por dia. Todos atacam: gritam, mergulham (mais rápido do que o herói corre) e dão o primeiro golpe. Sentinela
(entrar no alcance da lança custa um golpe), Espada da Aurora (o golpe aparado volta mais forte) e Arqueiro (voa). Com um quarto da vida, o
anjo ajoelha por dois turnos. A chance de poupar é o dobro da comum. Perder derruba o herói na praça. Sem ninguém na passagem, o portão
abre: vida cheia, sem cansaço e 3 Lágrimas de Vigília, uma vez por dia.

Cinco lutas seguidas, com a vida e as três poções que sobram (8 sementes por estilo): passa por todos em 88 a 100% das vezes nos níveis 20 e
30; em 25 a 100% no 40 e 50 (o Predador é o pior); em 63 a 100% no 60 e 75.

## Imoralidade celestial

+1 por anjo morto, até 4. Cada nível vale 20% de chance **por dia** de uma de duas coisas, meio a meio: alguém ataca o herói na praça, ou um
mercador (Ferraria, Armaria, Mercado Arcano, Taverna) não vende nada naquele dia. Poupar 5 seres diferentes, em qualquer lugar, tira um
nível e recomeça a conta. Os cinco anjos do dia têm sempre nomes diferentes, então poupar todos eles tira um nível. O sorteio sai da semente do save com o dia: recarregar não muda a sorte.

## Conferir

- `node tests/verify.js "Vigília 4"` e `node tests/verify.js "O Céu"`: regras.
- `node tests/walk.mjs --only aurora` e `--only ceu`: o caminho todo no navegador, no computador e no celular.
