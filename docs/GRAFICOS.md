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

O último caso é um exagero que o jogo não produz; ele melhora na etapa 3, junto com as partículas.
