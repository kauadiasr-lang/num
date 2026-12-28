# Gráficos: como a imagem é montada e quanto custa

Documento de trabalho da reforma gráfica 2D (sete etapas). O jogo é Canvas 2D puro, sem WebGL e sem dependências, e continua assim.

## Como medir

As medidas usam um celular simulado (844×390, densidade 3, processador 4× mais lento) com a resolução de desenho travada, num navegador **sem placa de vídeo**.

- **js**: tempo do nosso código por quadro. Vale como número.
- **quadro**: tempo entre dois quadros, com a pintura feita pelo processador. Só serve para comparar antes e depois: num aparelho com placa de vídeo a pintura é muito mais rápida.
- Alvo: js mediano abaixo de 8 ms no celular simulado e nenhum engasgo acima de 50 ms na luta.

## 1. Auditoria (antes de mexer)

| cena | js mediano | js p99 | quadro | KB por quadro | telas guardadas |
|---|---|---|---|---|---|
| luta de dia | 3,4 | 7,7 | 46,6 | 101 | 38 MB |
| luta à noite | 4,0 | 8,1 | 48,8 | 107 | 38 MB |
| luta à noite, chuva | 3,9 | 7,5 | 59,6 | 118 | 38 MB |
| luta com 320 partículas | 5,4 | 11,5 | 73,2 | 171 | 38 MB |
| praça de dia | 8,6 | 15,6 | 56,1 | 270 | 79 MB |
| praça à noite | 18,1 | 44,4 | 65,1 | 401 | 79 MB |
| estrada | 5,0 | 13,3 | 41,1 | 159 | 81 MB |
| floresta | 5,8 | 27,2 | 78,2 | 185 | 63 MB |
| subregião | 8,7 | 18,0 | 70,6 | 215 | 56 MB |

Problemas, do mais pesado ao mais leve:

1. Praça à noite: cada luz do fundo redesenhava os moradores por cima dela (`Behind.paint`, 12,7 ms por quadro).
2. A arena pinta duas camadas do tamanho da tela inteira, mesmo onde uma tapa a outra.
3. Partículas e brilhos criavam objetos e degradês novos a cada quadro.
4. O tremor de câmera era ruído puro, e o congelamento do impacto voltava um passo atrás.
5. O rastro do golpe não seguia a lâmina.
6. As sombras ignoravam a luz, a luta não tinha profundidade, e brilhos somados estouravam para o branco.
7. A resolução automática só olhava o nosso código, nunca o tempo real do quadro.

O que já estava bom e fica: passo fixo de 60 por segundo, camada da noite recortada, limite de vozes com sons gravados, profundidade das cenas andáveis e recuperação quando a placa de vídeo perde as imagens.

## 2. Iluminação

`src/render/lights.js` cuida dos clarões. São 8 luzes fixas reaproveitadas, e a soma do brilho tem teto (`BUDGET`).

- **Atrás de quem luta:** o clarão no cenário e a poça de luz na areia (`drawBack`). **Por cima:** só um miolo pequeno e fraco (`drawFront`). É o "bloom seletivo": nada passa por filtro de tela inteira.
- **À noite** a camada escura cede um pouco enquanto o clarão dura.
- **Luz constante** (sol, lua, tochas) vem pintada uma vez: no muro (`Arena._firePool`) e na beirada do corpo (`Body.atlas`, `lit`). Não custa nada por quadro.
- **Contorno do clarão:** enquanto dura, a beirada do corpo virada para ele acende na cor dele (`rimPart`). É o que cabe no Canvas 2D no lugar de *normal mapping*, que exigiria WebGL.
- **Sombras:** caem para o lado oposto ao sol, à lua ou à tocha mais próxima, e fogem de um clarão forte.
- "Menos flashes" corta a força dos clarões pela metade.

Três versões foram medidas e descartadas:

| tentativa | custo | por que saiu |
|---|---|---|
| modo `screen` nos clarões | 24 discos: +5,4 ms (transparência comum: +1,3 ms) | mesmo resultado, 4× mais caro |
| um buraco na camada da noite por clarão | js 6,5 → 15 ms com muitos feitiços | cada buraco repinta a camada |
| contorno ao vivo o tempo todo | +6 ms por quadro | a luz constante passou a vir pintada |

| cena | js antes → depois | quadro antes → depois |
|---|---|---|
| luta de dia | 3,5 → 2,9 | 48,0 → 41,3 |
| luta à noite | 4,1 → 3,8 | 51,0 → 44,9 |
| golpes sem parar, à noite | 4,9 → 4,5 | 52,0 → 49,3 |
| 320 partículas e 8 clarões | 6,0 → 6,3 | 79,1 → 89,8 |

O último caso é um exagero que o jogo não produz (centenas de partículas por segundo); continua no mesmo nível depois das etapas 3 e 4.

## 3. Golpes e partículas

`src/render/fx.js` desenha; `src/scenes/combat.js` decide quando.

- **Partículas:** 320 objetos fixos, sempre os mesmos. Saem em lotes por cor e transparência (no máximo 48 desenhos para as 320). Lascas e faíscas quicam e param no chão (`fx.ground`).
- **Matéria e luz são coisas diferentes:** poeira e lascas são desenhadas antes da camada da noite (`drawMatter`), então escurecem com o lugar; faíscas e brasas vêm depois dela.
- **Rastro da lâmina** (`Ribbon`): segue a ponta e a mão do desenho, quadro a quadro, e só aparece quando a ponta anda rápido. Fica atrás dos lutadores. Punho e estocada continuam com o risco.
- **Acerto:** estrela no ponto de contato, do lado de quem bateu (não tapa o rosto), e lascas do material de quem apanhou. O encantamento aparece em todo golpe: brasa, gelo, raio, gota.
- **Leve, pesado e feitiço:** tamanho da estrela, anel, clarão e perfil do tremor (`SHAKE` em `engine.js`) mudam juntos.
- **Tempo:** número, faísca e tranco saem no mesmo passo em que a arma chega (antes, um respiro de 0,02 s depois). No congelamento a imagem fica no ponto exato; antes voltava um passo.

O tremor usa ondas suaves, não sorteio por quadro: tem o mesmo jeito em 60, 90 ou 144 Hz. O zoom só cobre a borda que o tremor descobre.

Custo: igual ao de antes, dentro da variação da medida (golpes sem parar: 56,5 → 54,0 ms; partículas demais: js 7,8 → 7,2).

## 4. Cenários em planos

Cada plano é uma tela só do tamanho que ocupa (`Arena._layer(y0, y1, f)`). `f` diz quanto ele acompanha a câmera: 1 junto de quem luta, 0 parado na tela. O deslocamento é `pan × (1 − f)`. A câmera anda no máximo o que o zoom sobra, então nenhum plano descobre a borda e não é preciso pintar margem.

| lugar | planos (f) | telas pintadas por quadro |
|---|---|---|
| arena | céu 0,08 · cidade 0,3 · arquibancada 0,78 · muro e areia 1 | 2,0 → 1,34 |
| rua | céu · telhados ao longe 0,3 · casas 0,86 · calçada e postes 1 | 2,0 → 1,67 |
| beira da estrada | céu · morros 0,25 e 0,5 · árvores e estrada 0,82 · capim 1 | 1,0 → 1,6 |
| mata | céu e pinheiros 0,28 · troncos e copa 0,64 · clareira 1 | 1,0 → 2,1 |
| templo | céu · morros 0,3 · mármore 1 | 1,0 → 1,9 |

Cripta e covil são salas fechadas: um plano só. "Reduzir movimento" desliga a paralaxe.

- **Arquibancada** (`_stands`): galeria de arcos, quatro degraus, escadarias e toldo. Quanto mais longe, mais puxa para a cor do céu.
- **Plateia** (`_crowdSheet`): uma folha com 18 pessoas em duas poses e dois tons. Dois terços são pintados no degrau; um terço é vivo, levanta e comemora. Tem menos contraste que os lutadores de propósito.
- **Consertado junto:** a pista clara à noite terminava num corte reto; a luta na estrada à noite tinha manchas de luz de tochas que não existem lá.

| cena | quadro antes → depois | js antes → depois |
|---|---|---|
| luta de dia, na arena | 50,6 → 42,6 | 4,1 → 4,5 |
| golpes sem parar, à noite | 53,9 → 44,7 (melhor de duas) | 5,4 → 5,1 |
| rua à noite | 43,8 → 40,4 | 3,9 → 3,7 |
| mata | 31,5 → 43,4 | 3,2 → 3,6 |
| beira da estrada | 30,5 → 40,6 | 3,4 → 3,7 |

Mata e estrada ficaram mais caras porque antes eram um quadro chapado. Continuam abaixo do que a arena custava. Os testes de cobertura estão em `tests/verify.js` (seção "planos do cenário").

## 5. Resolução, corte e memória

**O que pesa é a área pintada, não o código.** Na luta, o código leva 5 ms e o quadro, 49; em resolução menor o código fica igual e o quadro cai 40%. A regra antiga só olhava o código e nunca agia num celular fraco.

`Nitidez` (`src/core/engine.js`) decide a resolução pelos quadros que aparecem na tela, em janelas de 1 s:

- **Três janelas lentas seguidas** (média acima de 22 ms) baixam 0,25, até o mínimo de 1. Um soluço ou uma travada isolada não conta.
- **Se não ajudou, devolve e não insiste** — é o caso do aparelho preso a 30 quadros pela economia de bateria.
- **Se ficou folgado por 15 s, sobe um nível na próxima cena**, uma vez por nível. Nunca no meio de uma luta.
- A interface é HTML e continua nítida. Para medir, trave: `AoB.Engine._adaptDpr = () => {}`.

| celular lento simulado | quadro no começo | depois de ~8 s |
|---|---|---|
| luta à noite, golpes sem parar | 66 ms | 30 ms |
| praça à noite | 70 ms | 32 ms |
| floresta | 74 ms | 39 ms |
| subregião à noite | 97 ms | 30 ms |

A troca custa 20 a 30 ms na luta e até 0,3 s nas cenas de andar; acontece no máximo duas vezes.

**Memória:** entrar e sair de três lutas, praça, floresta e título sete vezes: estabiliza na terceira volta (js 12,4 → 12,8 MB; telas guardadas 113 MB, sempre 169). Sem vazamento.

**Medido e deixado como está:**

| ideia | medida | decisão |
|---|---|---|
| Uma máscara só para as figuras na frente das luzes da praça | imagem idêntica, 31 contra 15 ms | mais lento: descartado |
| Recortar os halos em meia resolução | 10,1 contra 8,9 ms | sem ganho: descartado |
| Só recortar no miolo do halo | 8,1 contra 8,1 ms | sem ganho: descartado |
| Alocar menos no desenho do corpo | o coletor custa 0,22 ms de 9,8 | sem ganho a buscar |
| Cortar o que está fora da tela | 1 a 6 de 60 a 94 imagens por quadro | já é cortado |
| Prioridade de vozes no áudio | 6 de 24 em uso | não precisa |

Folhas de imagens: o corpo sai de três folhas (traço, pele e pano) e a plateia, de uma. As armas são desenhadas em código e ficam guardadas prontas. Mapa de relevo (normal map) não existe no Canvas 2D; o contorno de luz nos lutadores (etapa 2) faz esse papel.

## 6. Áudio e retorno do golpe

Nenhum som novo e nenhuma síntese: as gravações já eram boas, o defeito era a hora e o volume. Tudo em `src/core/audio.js`.

- **`hit: true`** — a batida soa agora. Muitas gravações têm um sopro antes da batida; o motor mede cada arquivo uma vez (`measure`) e pula essa parte.
- **`peakAt: s`** — o ponto mais forte cai daqui a `s` segundos. O corte no ar passa junto com a lâmina.
- **Volume nivelado** — as variantes do mesmo golpe diferiam até 9 dB; o peso do golpe só muda 6 dB. Um golpe leve podia soar mais alto que um pesado.
- **Camadas** (`hitSound` em `combat.js`) — no máximo três: a arma, o material (metal ou carne) e o baque, só no golpe de força.
- **`dip(k)`** — no golpe forte, música e multidão cedem por 0,13 s e voltam.
- **Lado e chão** — o som sai de onde o lutador está; o passo é de pedra, grama ou terra conforme o lugar, um por pisada.

| | antes | depois |
|---|---|---|
| atraso da batida, média de 27 gravações | 55 ms | 5 ms |
| pior atraso (explosão de fogo) | 1.068 ms | 41 ms |
| diferença de volume entre variantes do soco | 9,1 dB | 1,7 dB |
| pico na saída (1,0 distorce) | 0,86 | 0,89 |

Vozes ao mesmo tempo numa troca de golpes: 6 de 24. Por isso não há prioridade nem "roubo" de vozes: não traria ganho.

## 7. Validação final

Celular lento simulado (844×390, processador 4× mais lento, **sem placa de vídeo**), resolução travada em 1,5, versões intercaladas:

| luta | quadro antes → depois | código antes → depois |
|---|---|---|
| de dia | 53,1 → 40,4 ms (2 rodadas) | 4,2 → 4,0 ms |
| à noite | 55,7 → 46,1 ms (5 rodadas) | 4,8 → 5,0 ms |
| golpes sem parar | 59,2 → 47,0 ms (2 rodadas; uma leitura de 138 ms do original foi descartada) | 5,6 → 5,4 ms |

Com a resolução livre (seção 5), a luta de golpes chega a cerca de 30 ms. O código cabe com folga nos 16,6 ms; os 60 quadros por segundo só dá para confirmar num aparelho com placa de vídeo.

- `node tests/verify.js`: 2343 verificações, 0 falhas.
- `tests/walk.mjs` em três partes, computador e celular: 0 falhas.
- `tests/bots.js`: os bots hábil e médio completam a campanha nos quatro estilos. Nenhum arquivo de `src/game` ou `src/data` mudou, então o balanceamento é o mesmo.
