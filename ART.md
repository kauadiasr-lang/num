# ART.md — registro da arte (Arena of Blades: Reborn)

Regra do pipeline de assets: tudo que não é arte própria do projeto é registrado aqui com fonte, tamanhos, bytes, codificação e verificações,
e tudo que ainda é um substituto é declarado como tal.

## 1. Corpo dos gladiadores — desenho do usuário (homem e mulher)

**Humano novo** (usuário: "Troque o design do humano por esse"): o homem humano agora sai de `art/src/racas/humano.png` (1147 × 1372), montado
por `tools/racas.py` como as outras origens. O rascunho antigo do homem (`rascunho-base.png`, metade da esquerda) continua sendo lido só como
régua de medidas e como fonte das expressões e do focinho: o jogo não carrega mais nenhuma imagem dele. A mulher continua com o desenho dela.

**Fonte de registro:** `art/src/rascunho-base.png` — rascunho em linha preta feito pelo usuário (homem e mulher, de frente, cabeça virada 3/4,
sem roupa além de cueca/top). 4587 × 2001 px, 1 066 499 bytes, PNG. Nada foi redesenhado: o jogo usa o traço do usuário.

**Processamento:** `python3 -I tools/build-body.py [pasta_de_depuração]` (reproduzível; requer Pillow, NumPy, SciPy).

| Etapa | O que faz |
| --- | --- |
| Recorte da figura | homem x 540–1140, mulher x 1560–2125, depois caixa justa pela tinta. Homem 552 × 1258 px, mulher 518 × 1177 px. |
| Fundo × corpo | fundo = tudo que encosta na borda **sem** contar os muros virtuais (ver "Bug corrigido"). Regiões fechadas pelo traço = corpo, olhos (branco do olho) ou roupa (cueca/top). |
| Divisão em peças | 10 peças por sexo: `head, torso, armB_up/lo, armF_up/lo, legB_up/lo, legF_up/lo` (B = de trás, F = da frente = lado para onde a cabeça olha). Cada região vai para a peça de alvo mais próximo do centróide. |
| Camadas | `ink` (traço engrossado 2 px, suavizado 0,8, branco do olho), `skin` (máscara de pele com sombreado suave perto do traço e leve gradiente vertical), `cloth` (máscara da cueca/top). Pele e pano são cinza + alfa: o jogo multiplica pela cor do herói. |
| Extensão | cada peça-filha leva 26 px (do desenho original) da peça-mãe, para as emendas não abrirem quando o membro gira. |
| Juntas | pescoço, ombros, cotovelos, mãos, quadris, joelhos, tornozelos e pelve, calculadas das peças (não à mão). |
| Redução | metade (S = 0,5) por média de caixa (`BOX`), com a cor estendida sob a transparência — o Lanczos criava um fio branco nas emendas. |
| Atlas | prateleira de 1024 px de largura, uma imagem por camada e sexo + `body-meta.js` (retângulos e juntas, em px do atlas). |

**Arquivos gerados (`assets/art/`):** os bytes abaixo são da última geração; `ls -l assets/art` confere.

| Arquivo | Dimensões |
| --- | --- |
| `body_humano_ink.png`, `body_humano_skin.png`, `body_humano_cloth.png` | 1024 × 346 (169 980 bytes as três) |
| `body_f_ink.png`, `body_f_skin.png`, `body_f_cloth.png` | 1024 × 449 (187 919 bytes) |
| `body_anao_*` / `body_elfo_*` / `body_orc_*` | 1024 × 420 / 507 / 546 (163 442 / 200 456 / 250 844 bytes) |
| `body-meta.js` | retângulos das peças + juntas (17 288 bytes) |

Total em disco ≈ 990 KB (os quinze PNG, 972 641 bytes, mais `body-meta.js`).

**Braços, ombros e tronco** (usuário: braço erguido "fica cortado"; "o trapézio deles desloca"; "o braço de trás tá muito fino"), em
`tools/build-body.py`: o tronco é fechado atrás dos dois ombros, então o braço pode subir sem abrir buraco; o trapézio é do tronco e não sai do
lugar; o braço de trás foi alargado até ficar pouco mais fino que o da frente; o cotovelo é um disco redondo com o arco do traço, sem emenda. Em `src/render/body.js`, quando a mão de longe fica perto demais do ombro (martelo no
ombro) ela desliza pela haste, e com a mão erguida atrás do ombro o cotovelo desce para trás do tronco: antes ele saía do corpo como um toco.

**Perda do contexto gráfico (corrigido, usuário: "Alerta de bug", lutadores só com cabelo, cinto e arma, arena escura):** o atlas pintado de
cada visual, o fundo da arena, o céu e os prédios da praça e o fundo do título ficam em canvases fora da tela. Quando o navegador perde o
contexto gráfico (GPU reiniciada, volta da suspensão, falta de memória de vídeo), esses canvases voltam em branco sem aviso. O cache dos
atlas é global e sobrevive à troca de cena, por isso a praça repintava os prédios e os corpos continuavam vazios. Agora `AoB.Gfx`
(`src/core/engine.js`) repinta tudo quando o canvas principal recebe `contextrestored` ou quando uma sonda de 1 px (centro do tronco de
um atlas vivo, canto do céu da arena, da praça e do título) volta transparente: a sonda roda a cada 3 s e ao voltar para a aba. Os canvases
temporários da pintura do atlas (2 de cor, a camada de roupa e 2 máscaras dela) e os atlas despejados do cache são zerados na hora, em vez de esperar o coletor de
lixo. Teste: apagar todos os canvases fora da tela no meio da luta e da praça reproduz o print do usuário, e o jogo se recupera sozinho em até
3 s (pela sonda) ou na hora (pelo evento). Num jogo normal, a sonda não disparou nenhuma vez (heroína e herói, praça e luta).

**O mesmo bug voltou (usuário, segundo "Alerta de bug", mesma cara: herói só com cabelo, ombreira e cinto; arena escura com os
pontinhos da plateia).** A primeira correção tinha dois furos:
- a sonda do corpo olhava só o atlas MAIS NOVO. Se ele tinha sido pintado depois da perda (um NPC novo, outra cidade), os mais velhos
  (o herói, os NPCs que já estavam na praça) ficavam em branco para sempre e a sonda dizia que estava tudo bem;
- a repintura usava o MESMO canvas. Se o contexto dele tinha morrido, pintar nele não fazia nada, e o fundo da arena seguia escuro.

Correção de raiz: todo canvas que guarda pintura agora nasce por `AoB.canvas(w, h)` (`src/core/util.js`), que cria o contexto com
`willReadFrequently: true`. Isso deixa o canvas na memória comum do computador, como uma imagem: a placa de vídeo recebe a pintura pronta
e o navegador a reenvia sozinho se a placa reiniciar. Os prints mostravam exatamente isso: só sobrevivia o que é desenhado direto de
imagens (cabelo, arma, escudo, cinto). Além disso a sonda do corpo confere todo atlas e todo tamanho dele, a repintura cria canvases
novos, e uma leitura em branco é conferida de novo 0,4 s depois antes de repintar (logo após a queda a leitura pode falhar por um instante).

Testes (Chromium sem janela):
- queda da placa de vídeo de verdade (`Browser.crashGpuProcess` pelo protocolo de depuração) no meio da luta: antes, o fundo da arena
  ficava igual ao print; agora corpos, arena e praça seguem desenhados no quadro seguinte;
- apagar o atlas mais velho e o fundo da arena reproduz o print do usuário pixel a pixel, e o jogo repinta sozinho em até ~3,5 s;
- custo igual: luta num celular simulado (844×390, processador 4× mais lento) com mediana de 5,1–5,3 ms de trabalho por quadro, contra
  4,8–5,3 ms da versão anterior medida na mesma hora.
Não testado: uma placa de vídeo de verdade (o Chromium sem janela desenha o canvas no processador), então o custo de enviar as pinturas à
placa num computador real não foi medido aqui.

**Memória decodificada:** 3 camadas × 1024 × 478 × 4 B ≈ 5,9 MB (homem) + 4,8 MB (mulher). Cada visual pintado gera um atlas de ≈ 2,6 MB
(homem; 3 níveis: cheio, 1/2 e 1/4); o cache guarda no máximo 20 (≈ 52 MB no pior caso). Medido na praça: 11 atlas vivos e 43 MB de canvases
fora da tela no total (prédios, céu e chão incluídos). Pintar um corpo novo leva ≈ 6 ms (medido, sem limitação de CPU) e é feito na criação
do `Puppet`, não no primeiro quadro.

**Em jogo (`src/render/body.js`):** pele × cor da pele e pano × cor do herói por multiplicação + máscara (sem ler pixels, funciona também por `file://`);
peças giradas em torno das juntas por IK de 2 ossos usando os mesmos parâmetros de pose do boneco antigo; pernas retas no repouso que dobram sempre para
a frente; altura da figura masculina = 140 unidades (a mesma do boneco por código, então armas e efeitos não mudaram de escala; a mulher mede 131, como no rascunho).

**Verificações feitas**
- Partição e juntas conferidas em imagens de depuração e a figura remontada em repouso comparada com o rascunho.
- Pose de repouso renderizada pelo jogo (`?rest=1` na galeria) comparada ao rascunho: peças e juntas batem; sem degraus nos joelhos nem cotovelos.
- Poses: repouso, caminhada, golpes (corte, machado, estocada, soco, tiro, magia), guarda, dano, carga, vitória, queda — sem peças soltas nem emendas abertas.
- Luta completa em 1280 × 720 e 844 × 390, 0 erros de console. Sob simulação de celular (844 × 390, DPR 3, CPU 4× mais lenta) o jogo mede `quadro 4,0 ms` de trabalho próprio (a taxa de quadros do navegador sem GPU não é representativa).
- Reserva: sem a arte (falha de carregamento, ou `?qa=1&proc=1`) o jogo volta ao desenho por código sem erro.

**Roupa e armadura "assadas" no atlas (corrigido: "as roupas estão todas bugadas").** A primeira versão desenhava couraça, coxotes e caneleiras como polígonos
calculados a partir das juntas; no corpo do rascunho (mais estreito, pernas inclinadas) eles ficavam deslocados, com vãos e pele aparecendo por baixo.
Agora cada peça recebe a sua roupa dentro do **contorno da própria peça**: `bake()` em `src/render/body.js` pinta, uma vez por visual de herói
(`Body.atlas(sx, pele, pano, nível, {kind, tb})`), os trechos de couro/metal por osso na pose de repouso (cilindro de luz, bordas escuras, brilho, costuras/placas),
multiplica pelo sombreado da pele e recorta pela silhueta (pele ∪ pano). O traço do rascunho (músculos, joelhos) fica por cima como relevo da armadura.
Resultado: encaixa em qualquer pose e **não custa nenhum desenho extra por quadro**.

**Redesenho (usuário: "genéricas, feias e poluídas"; braço de trás na frente do tronco; capacete tapando o olho).**
- Direção: equipamento de gladiador romano, **assimétrico e com poucas peças grandes**. Leve = tanga de gladiador + cinto largo + faixa nos pulsos + sandálias.
  Médio = + *manica* (braço da arma em lâminas, do ombro ao pulso) + ombreira de duas lâminas + uma caneleira (perna da frente).
  Pesado = + couraça musculada (o músculo do próprio desenho vira o relevo) + saiote na cor do herói + duas caneleiras. O nível do item muda o metal.
- Cada peça: cor chapada com volume suave, borda escura nas pontas e no máximo um brilho. Saíram rebites, costuras, listras, correia no peito, gola, coxotes, joelheiras e as 6 tiras do saiote.
- **Papéis dos braços (corrigido depois: "o braço de trás ainda passa o tórax").** Olhando para a direita, o braço de trás é o ESQUERDO do lutador,
  que no rascunho de frente fica no lado direito da tela (peças "F"). Antes ele segurava a arma e cruzava o peito. Agora:
  - braço da arma = direito do lutador = peças "B" (perto da câmera): desenhado por último, pode cruzar o peito; a arma passa **por baixo** da mão, então o punho cobre o cabo;
  - braço de trás = esquerdo = peças "F": desenhado **antes do tronco**, nunca aparece por cima dele; segura escudo ou arco, senão fica solto ao lado do corpo;
  - pernas: a "F" (longe) primeiro, a "B" (perto) por cima. Manica, ombreira e a caneleira única do médio foram para o lado "B".
  - A mão da arma mira o mesmo ponto das poses e só recua o necessário (até 14 un.) para o braço não esticar; com escudo, o escudo vai na frente do peito, atrás do braço da arma.
- **Roupa de baixo (usuário: "o homem parece mulher").** A sunga cavada do rascunho, com a cintura fina e o quadril largo do desenho, lia como roupa de banho feminina.
  Agora, em todos os kits e nos dois sexos:
  - *subligaculum*: faixa de pano no quadril e no alto da coxa, com barra reta (assada nas coxas, acompanha as pernas), na cor do herói, mais escura;
  - aba da frente na cor do herói, com barra escura e uma dobra; cobre o "V" da sunga e balança com o passo e a inclinação;
  - *balteus*: cinto largo de couro com placa na frente (latão no leve, metal do nível nos outros). Fecha a cintura fina num tronco mais reto.
  - A aba e o cinto são desenhados por cima do tronco, não assados: assim tapam o traço da sunga e o umbigo, que ficariam por cima de uma pintura assada.
    As formas estão em px da figura na tabela `WAIST` de body.js (medidas no desenho). O saiote do pesado ficou mais comprido para cobrir a barra da faixa.
  - O top da mulher continua o do rascunho.
- Olhando para a esquerda o desenho inteiro é espelhado, então vale o mesmo com os lados trocados (o braço de trás é o direito).
- Capacete **aberto**: a borda da frente fica acima das sobrancelhas e só desce atrás do olho, sobre a orelha; nenhum nível cobre os olhos.
  Cada nível muda a silhueta: gorro de couro → galea com nuca → crista curta → crista de murmilão → penacho alto com suporte dourado.
- Continuam por código (passam do contorno ou balançam): ombreira, saiote, capacete, escudo, aljava/capa.
**Cabelo, barba e metal no traço do rascunho (usuário: "melhore os cabelos e armaduras, combinando mais com o estilo"; "as barbas e os cabelos
não encaixam e vazam o rosto").**
- Causa do vazamento: cabelo e barba eram formas soltas, desenhadas a olho, sem relação com o desenho. A franja e a barba passavam da frente
  do rosto, o cavanhaque ficava pendurado fora do queixo e a barba cheia descia 46 unidades abaixo dele.
- Agora tudo parte de medidas tiradas do próprio desenho (varri a máscara da cabeça no atlas; os números ficam em `body.js`, `SKR`):
  - raio do contorno do crânio a cada 10° nos dois corpos (o feminino tem a nuca mais curta e a testa do mesmo tamanho);
  - orelha (x −64..−44), boca (de (−14,44) a (14,53)), olhos (o de perto termina em y≈34; a sobrancelha começa em y≈0) e maxilar (da orelha ao queixo em (20,71)).
- Cabelo = contorno do crânio + uma espessura. A mecha da frente termina em cima do contorno da testa, a franja para em y ≤ −8 (acima da
  sobrancelha brava), atrás o cabelo assenta sobre a orelha e a costeleta para antes do olho. Comprido e rabo de cavalo têm uma parte
  que cai por trás do tronco.
- Barba presa ao maxilar, com poucas unidades de volume. O bigode passa acima da boca, a bochecha de longe fica de fora (sem isso a barba
  virava máscara) e a boca do rosto atual volta por cima (peça "front" do atlas, ver "Rostos"). Anão: barba longa com presilha de ouro.
- Pintura igual à do rascunho: cor chapada, UMA sombra dura (luz do alto e da frente, então a sombra fica nas costas e embaixo), no máximo
  um brilho sólido, linhas internas como traço de pincel (grossas no meio, finas nas pontas) e contorno preto. Os degradês saíram de tudo:
  cabelo, capacete, plumas, escudo, ombreira, cinto, aba, saiote, couraça, manica e caneleiras.
- Couraça: decote em U com aro, para a pele do pescoço aparecer acima dela (antes as bordas coincidiam com o contorno do corpo e a couraça
  lia como pele pintada). Ptérugos de couro pendurados no cinto, sobre o saiote.
Custo medido (Chromium sem GPU): ≈11 ms por visual novo (5 ms sem roupa, 3 níveis de filtragem), feito no construtor do Puppet, nunca durante o quadro; cache de 20 atlas (≈1 MB cada).

**Bug corrigido (registrado):** os "muros" virtuais que separam braço de tronco atravessavam o vão do sovaco do homem e fechavam um bolsão de fundo
(3 548 px) que era pintado como pele *fora* do contorno; pedaços de muro dentro do fundo também viravam riscos. O fundo agora é calculado sem os muros.

**Conhecido, não corrigido:** o rascunho tem uns riscos finos de lápis entre o braço de trás e o tronco (continuação do contorno da cintura); aparecem como um fio escuro de ~1 px de tela. São traço do usuário, então ficaram.

## 1b. Rostos — desenhos do usuário, por sobreposição

**Pedido do usuário:** "Mandei aqui algumas opções de olhos, bocas e faces diferentes" (6 capturas de tela) e "ajuste os olhos e bocas por meio
de sobreposição para que todas as armaduras e cabelos funcionem de forma universal".

**Fontes:** `art/src/rostos/` — recortes de 560 × 600 px, cinza (L), só cabeça e ombros do desenho; nada da captura além do traço foi guardado.

| Arquivo | Bytes | O que é |
| --- | --- | --- |
| `m-orc.png` | 80 403 | homem, focinho de porco |
| `m-medo.png` | 80 693 | homem, olhos arregalados e boca de preocupação |
| `m-dor.png` | 79 804 | homem, careta de dor com os dentes à mostra |
| `m-tonto.png` | 81 459 | homem, olhos em espiral e boca aberta |
| `f-orc.png` | 50 164 | mulher, focinho de porco e cílios |
| `f-tonto.png` | 54 837 | mulher, olhos em espiral e língua de fora |

**Como entra no jogo** (`tools/rostos.py`, chamado por `tools/build-body.py`):
- **Encaixe:** cada desenho foi feito sobre o mesmo rascunho base, então é alinhado ao corpo por escala + deslocamento: busca de escala (1,0 a 1,6)
  por correlação do traço fora do rosto, depois refino pela distância entre os traços. Erro médio entre os contornos: 0,04 px (m-orc 0,13 px).
- **Cabeça sem rosto:** a cabeça do atlas perdeu olhos, sobrancelhas, boca e a ponta do olho de longe que saía do contorno. Cada expressão é uma
  peça própria do atlas (`faces` em `body-meta.js`), com o rosto inteiro (pele + traço + cores), desenhada logo depois da cabeça. Cabelo, barba e
  capacete vêm depois, no mesmo lugar para qualquer rosto. É isso que deixa todas as combinações funcionarem.
- **Peça da frente** (`fronts`): a boca (no orc, o focinho) desenhada outra vez por cima da barba.
- **Cores fixas** na camada de traço, para a cor da pele não tingir: branco do olho e dentes (255,255,255) e boca aberta (74,28,30).
- **Olhos** (usuário: "Remova esses olhos/rosto do jogo, é muito feio"): o rosto com focinho usa os olhos normais do próprio corpo, também no
  rosto bravo. Os olhos quadrados e a ruga dos recortes `m-orc`/`f-orc` não vão mais para o jogo; o focinho desses recortes continua o mesmo
  (usuário: "Tira esse focinho novo, o antigo tava bem melhor").
- **Orc com expressão:** focinho do desenho de orc, olhos do desenho da expressão. O focinho fica na frente do olho de longe. Do desenho de orc
  fica só o miolo do focinho e o traço em volta, dentro do polígono medido `SNOUT_TOP`. O branco de um olho grande (medo, dor) vai até o traço do
  focinho, como se o focinho tapasse o olho. Rostos por corpo: `bravo, medo, dor, tonto, orc, orc_medo, orc_dor, orc_tonto`.
- **Corrigido** (usuário: "o focinho de porco tem uma bochecha branca, os olhos tontos tem um olho branco"):
  - a faixa entre o focinho e o contorno do rosto, nos dois orcs, é a bochecha do lado de longe. Eu a tinha lido como presa e pintado de
    marfim. Agora é pele, e o orc não tem presa (o desenho não tem);
  - no tonto feminino, o olho de longe tinha fundo branco e o de perto não. Agora os dois são espiral sobre a pele, como no tonto masculino;
  - no orc tonto sobrava uma lasca do branco do olho do orc ao lado do focinho, e no orc com medo o branco do olho de perto escapava pela borda
    do recorte do focinho. As duas saíram.
- **Corrigido** (usuário: "o olho da imagem do meio da fileira inferior está bugado e cor de pele", orc feminino com medo): o contorno do olho
  de perto vem do desenho de medo, mas o pedaço dele que encosta no focinho ficava dentro do recorte do focinho e sumia. Sobrava uma lasca de
  pele entre o fim do traço do olho e o traço do focinho. Agora (a) o traço da expressão continua dentro do recorte, fora do miolo do focinho, e
  (b) o branco tem de estar cercado de traço: onde, a 2–3 px da região branca, não há traço, ele é fechado ali, na mesma distância do resto
  do contorno (`compose` em `tools/rostos.py`). Vale para os dois corpos; os PNG foram para 369 693 bytes.
- O orc masculino tem o queixo uns 4 px para dentro do queixo base. A sobreposição não apaga o traço de fora, então ali fica o queixo base.
  O orc feminino tem o queixo maior e a peça passa por cima do pescoço.

**Quando cada rosto aparece** (`_faceKey` em `src/render/body.js`): dor ao apanhar; tonto atordoado ou caído (substitui os olhos em "X" feitos
por código); medo na esquiva, com menos de 25% de vida, ou enquanto o rival carrega um golpe pesado contra ele; bravo no resto. O orc usa os
mesmos estados com o focinho.

**Substituto declarado:** a mulher não tem desenho de medo nem de dor. Esses dois são os olhos e a boca do desenho masculino, encaixados pelos
dois olhos na cabeça feminina, com os cílios do rosto base feminino. Um desenho feminino de cada troca isso direto, sem mexer no código.

**Verificações:** com cabelo (6 estilos) e capacete (5 níveis), nas 4 origens e nos 2 corpos, nenhum rosto ficou coberto. Numa luta real, o
herói orc mostrou orc, orc_medo e orc_dor, e o rival humano bravo, dor, medo e tonto. Atlas: homem 1024 × 214 → 1024 × 478, mulher 1024 × 201 →
1024 × 392. Os PNG passaram de 206 686 para 369 509 bytes. No celular simulado (844 × 390, CPU 4×), o trabalho por quadro na luta foi de
4,1–4,7 ms para 5,0–5,1 ms (mediana) e a carga até a luta foi de ≈2,2 s para ≈2,3 s. Na praça a diferença ficou dentro do ruído.

## 1c. Corpos do anão, do elfo e do orc — desenhos do usuário (homem)

**Pedido do usuário:** "Ork, anão e elfo" (três rascunhos em linha, homem, mesma pose e traço do rascunho base) e "lembra de ajustar as
expressões, e formas de rosto como o focinho de porco".

**Fontes:** `art/src/racas/` — os três rascunhos como chegaram (só desenho, nada pessoal).

| Arquivo | Dimensões | Bytes |
| --- | --- | --- |
| `anao.jpg` | 928 × 1111 | 88 414 |
| `elfo.png` | 1147 × 1372 | 894 012 |
| `orc.png` | 1147 × 1372 | 902 525 |

**Processamento:** o mesmo `tools/build-body.py` (peças, camadas, juntas, atlas) + `tools/racas.py` (o que muda por origem):
- **Muros por ângulo:** ombro, cotovelo e joelho de cada desenho são dados como ponto + ângulo, e o muro cresce até encostar no traço longo
  (`snap_walls`). Com as pontas marcadas à mão, o braço de trás do elfo ficava vazio.
- **Vão entre braço e tronco do anão:** marcado como fundo (`void`). Antes ele virava pele (usuário: "tá colorido em baixo do suvaco").
- **Orelha de longe** do elfo e do orc: o traço dela fica na cabeça sem rosto e o miolo é pele (usuário: "a orelha tá branca").
- **Expressões:** os olhos, as sobrancelhas e a boca do humano (medo, dor, tonto) vão para a cabeça da origem por uma semelhança medida nos
  brancos dos dois olhos, mais uma faixa que desce a boca e o queixo até os da origem. A boca vai à parte: fica no centro da boca da origem,
  com a largura dela (anão ×0,98, elfo ×0,65, orc ×1,88), e nunca passa do contorno do rosto. As presas do orc acompanham a boca de cada
  expressão. "Bravo" é o próprio rosto do desenho da origem.
- **Focinho** (usuário: "os rostos com focinho de porco estão bugados"): é o do desenho humano inteiro (disco, narinas, ponte e lábios) como
  uma peça rígida, com uma escala só, o topo no mesmo lugar em relação aos olhos e o lábio 14 px acima do queixo da origem (anão 0,94, elfo
  0,91, orc 1,05). No orc, as presas saem dos lábios do focinho. Antes ele passava pela mesma deformação dos olhos e saía em pedaços, e no orc
  a cor das presas vazava como uma mancha creme. Rostos por origem: os mesmos 8 do humano.
- **Medidas para o jogo** (em `body-meta.js`, por origem): centro e contorno do crânio (o cabelo e o capacete crescem com ele: anão 0,95,
  elfo 1,04, orc 1,09 do humano); cinto e tanga, levados pelo pescoço e pelos quadris; presas de vampiro na boca de cada expressão; faixa dos
  olhos; e uma afim para a barba, que leva o maxilar, o queixo e a boca do humano aos da origem (erro médio 0,1 / 1,8 / 4,3 px).

**Arquivos gerados (`assets/art/`):** `body_anao_*` 1024 × 304 (145 699 bytes as três camadas), `body_elfo_*` 1024 × 515 (196 303 bytes),
`body_orc_*` 1024 × 555 (248 436 bytes); `body-meta.js` foi para 13 248 bytes. Na memória, decodificados, ≈ 17 MB a mais.

**No jogo** (`src/render/body.js`): o homem de cada origem usa o seu corpo (`Body.keyOf`). As orelhas já estão no desenho (as feitas por código
saíram), e a largura e a altura também (nada de `WX` nem `BODY.h` por cima). Altura em unidades: anão 109, humano 140, elfo 144, orc 154
(antes 126, 140, 154 e 150, esticando o humano). As âncoras da cabeça e do peito do anão saem do desenho dele, porque ele tem a cabeça grande
e as pernas curtas.

**Substituto declarado:** a mulher anã, elfa ou orc continua sendo o corpo humano feminino alargado (`WX`) com orelhas feitas por código. Só
chegaram rascunhos masculinos; um rascunho feminino de cada origem entra pelo mesmo caminho, sem mexer no código. Medo, dor, tonto e o
focinho das origens são os desenhos humanos encaixados, não desenhos novos.

**Verificações** (quando as origens entraram): o corpo humano (homem e mulher) saiu idêntico byte a byte (PNG e `body-meta.js`). `tests/walk.mjs`, passo "origens":
corpo próprio para o homem e humano para a mulher, 8 rostos e 8 bocas por origem, pernas gêmeas, alturas anão < humano < elfo < orc, e o
corpo pinta com focinho apanhando. Criação, praça (Kharzum, só anões) e duelos orc × anão, elfo × orc e anão × elfo sem erro no console. O
pior quadro ao entrar na praça foi o mesmo da praça humana (≈ 220–270 ms, é a abertura da cena).

## 1d. Cidades maiores: casas, praça central e passagens (`src/render/plaza.js`)

Pedido: "aumente muito o tamanho das cidades, com casas e composição". A rua de cada cidade foi de 4140 para 9000 unidades (≈ 2,2×). As
dez lojas continuam na mesma ordem; entre elas entraram 16 casas de morador, um barraco perto do beco, 3 passagens em arco para ruas laterais,
um armazém e a muralha com torre que fecha a rua. (Depois, a casa logo depois do Portão deu lugar ao estábulo, seção 1e.) Na frente das fachadas: a praça central diante da Arena (o "coração" da cidade entre duas
bancas e duas árvores), carroça no portão, banco, poço no largo do Quadro, caixotes, varais e árvores. Total: 46 peças pintadas.

- **Um traçado, quatro estilos.** O traçado é o mesmo nas quatro cidades e cada uma pinta no seu estilo: telha de barro, terraço com
  pérgula, venezianas e buganvília no Porto; laje com espinhos ou tenda de couro em Gorkhal; ardósia e porta de cintas de ferro com runa em
  Kharzum; copa de folhas, esteios de tronco e hera em Sylvaneth. Tom da parede, cor da porta, janelas e floreiras saem de uma semente
  por casa: nenhuma casa repete a vizinha. O coração muda por cidade: fonte com a estátua do campeão e água viva (Porto), fosso de fogo
  com totem (Gorkhal), estátua do fundador entre braseiros (Kharzum), árvore-mãe com lanternas que acendem à noite (Sylvaneth).
- **Noite.** As janelas das casas e a janela no fundo de cada passagem entram na lista de janelas e acendem como as das lojas. O fogo da
  praça ilumina (furo na camada da noite), e os vampiros esperam nos vãos escuros (`Plaza.SHADOWS`: as passagens e cantos, nunca na porta
  de uma loja).
- **Memória e carga: cache por perto.** Antes todos os prédios eram pintados ao entrar. Agora cada peça só tem cache perto da câmera:
  o que está na tela é pintado na hora; o que está a até 760 de distância é pintado uma peça por quadro; o que passou de 1500 é solto.
  Medido (celular simulado 844×390, DSF 3, CPU 4×): 16–17 caches vivos, 5–8 MB de canvases, das 46 peças. Pintar uma peça custa
  1–4 ms no desktop (a Taverna é a mais cara, 4 ms); as 46 juntas, 58 ms.
- **Gente.** Cada cidade ganhou 3 moradores (6 no total), espalhados pela rua, cada um passeando em volta do seu trecho.
- **Mapa da rua.** Ferraria e Armaria ficaram a 4% da trilha uma da outra e os botões se atropelavam no celular. A trilha guarda a ordem
  com um vão mínimo de 7,5% entre botões; o herói usa a mesma conta.

**Medido (mesmo cenário de antes, celular simulado):**

| Cidade, hora | Entrada, pior quadro | Correndo, mediana | Correndo, p95 | Correndo, pior | Rua inteira | Memória JS |
|---|---|---|---|---|---|---|
| Porto, 12h, antes (4140) | 1621 ms | 59,8 ms | 75,1 ms | 94,2 ms | 10,9 s | 10 MB |
| Porto, 12h, agora (9000) | 1590–1677 ms | 52,7–55,1 ms | 62,6–80,1 ms | 70,8–131 ms | 24 s | 12 MB |
| Kharzum, 12h, antes / agora | 1241 / 1431 ms | 57,9 / 51,9 ms | — / 60,0 ms | 71,7 / 75,4 ms | — / 23,8 s | — / 10 MB |
| Porto, 22h, antes / agora | 1756 / 1774 ms | 72,9 / 48,3 ms | — / 59,6 ms | 93,9 / 72,7 ms | — / 23,9 s | — / 11 MB |

O quadro de entrada continua sendo a abertura da cena (atrás da transição). Correndo pela rua inteira a mediana ficou igual ou menor, porque
só as peças perto da câmera existem. Um quadro de 131 ms apareceu numa de três rodadas no Porto ao meio-dia (as outras duas: 103 e 71 ms).

**Substituto declarado:** casas, mobília e o coração da praça são desenhados por código no traço dos prédios, como as lojas. Não há
interior nas casas: as portas são fechadas de propósito (casa de morador não convida a entrar).

## 1e. Montarias e estábulo (`src/render/mount.js`, `src/scenes/ride.js`, `src/ui/stable.js`)

Pedido: "Montaria: um animal por povo (cavalo no Porto, lobo em Gorkhal, carneiro em Kharzum, cervo em Sylvaneth), com estábulo."
O jogo antigo tinha um cavalo alugado por viagem que só cortava etapas. Aqui cada animal muda **como** a estrada se joga:

| Animal (cidade) | Verbo | Trote / galope | Viagem de 6 h | Preço | Regra |
|---|---|---|---|---|---|
| Cavalo do Porto | Galope | 320 / 640 | 2,7 h | 900 | o mais rápido, mas barulhento: montado, andar já conta como correr para carniçais e bandos |
| Lobo de Guerra (Gorkhal) | Faro | 300 / 540 | 3,6 h | 1100 | rosna e marca (pata no chão) quem espera escondido a até 1300 de distância |
| Carneiro da Serra (Kharzum) | Marrada | 280 / 470 | 4,2 h | 800 | uma vez por viagem derruba quem alcança o herói (criatura, bando ou salteador) e ele segue sem lutar |
| Cervo Branco (Sylvaneth) | Passo leve | 320 / 560 | 3,3 h | 1000 | galope sem barulho; o único que entra na Floresta Ancestral |

A pé o herói anda a 210 e corre a 370: a estrada de 60 000 leva ~4 min 46 s andando e de 1 min 34 s (cavalo) a 2 min 8 s (carneiro)
galopando. O relógio do mundo anda pela distância vezes o fator do animal. Aluguel por uma viagem: 30 + 4 por nível (volta sozinho na
chegada ou se o herói voltar para a cidade).

- **Desenho.** Os animais são desenhados por código no traço dos gladiadores (ver 1k), com esqueleto
  próprio: quatro pernas em duas juntas com passo de trote e galope que acompanha o chão (a fase anda pela distância, sem patinar),
  balanço e giro do lombo, crina/cauda com atraso, sela e rédeas da cor do povo. Orelhas pontudas no lobo, galhada com folhas no cervo,
  chifre enrolado no carneiro. O cavaleiro é o boneco do herói na pose "ride" (sentado, perna de longe atrás do bicho, perna de perto
  na frente, mão nas rédeas), desenhado em duas passadas.
- **Na rua.** Apeado, o animal segue o herói a 110 de distância (ou vem quando chamado com F longe dele); montar dá um pulo de 0,28 s.
  No estábulo de cada cidade, o animal da casa espera na porta sem sela (some quando o herói tem esse mesmo animal com ele).
- **Estábulo.** Prédio novo na rua (segundo depois do Portão, onde antes havia uma casa): vão escuro com palha, portas abertas em X,
  ferradura, cocho e fardo de feno; placa com a pata. Painel com tema próprio (tábuas de celeiro, palha dourada, ferradura no topo).
- **Sons.** Relincho, bufo, rosnado, balido e cascos de trote/galope (Mixkit, ver AUDIO.md). Os cascos são um laço contínuo com volume e
  velocidade seguindo o passo (`Audio.bed`); o lobo usa passos na terra.

**Medido (celular simulado 844×390, DSF 3, CPU 4×, Porto 12h, rua inteira):**

| Herói | Mediana | p95 | Pior | Rua inteira |
|---|---|---|---|---|
| A pé, correndo | 50,7–52,7 ms | 59,9–62,8 ms | 69–70 ms | 23,9 s |
| No cavalo, galopando | 55,3–56,7 ms | 64,1–65,9 ms | 80–83 ms | 13,8 s |
| No carneiro, galopando | 56,6 ms | 68,1 ms | 77 ms | 18,8 s |

Montado custa ~1,6 ms de JS por quadro nessa CPU (o herói a pé, ~0,3 ms); o resto da diferença é pintura em DSF 3. Tirar só o corpo do
animal não muda a mediana; tirar o cavaleiro inteiro volta a ~49 ms.

**Substituto declarado:** os animais são desenhados por código (não há desenho feito à mão deles). O bufo do cervo é o do cavalo, mais agudo.
Os cascos na rua de pedra da praça usam a mesma gravação da terra.

## 1f. Cenários das 10 subregiões e marcos no mapa (`src/render/regionscape.js`, `src/render/region.js`, `src/render/worldmap.js`)

Pedido: "Adicione e melhore os cenários e ambientes, atualize o mapa". Antes, cada subregião era uma faixa só: céu, um fundo longe, um
fundo do meio e chão liso. A Vila das Máscaras e a Feira usavam as mesmas casas genéricas. Não havia primeiro plano nem nada vivo, e no
mapa as dez eram a mesma bandeirinha, só com a cor trocada. Ficou valendo a regra do usuário ("o fundo tá poluindo demais... menos
detalhes"): as camadas novas são silhuetas chapadas e desbotadas, e os enfeites ficam longe das portas.

- **Névoa (a camada mais longe, parallax 0,1).** Uma silhueta própria por lugar, na cor do fundo puxada para o céu: cabo com vila branca
  e farol (Máscaras), ilhas com coqueiros e um navio (Recife), morros e moinho (Feira), capelas em ruína (Necrópole), serra de mata
  (Uivos), cogumelos gigantes (Vale), geleiras (Gelo), mosteiro no penhasco com cachoeira (Mosteiro), mesas (Desterrados), zigurate com
  o disco do sol (Altar). De noite ela some para 45% (é pintada com as cores do dia).
- **Fundo do meio por lugar.** Máscaras ganhou casas caiadas com telha ou cúpula, venezianas coloridas e máscaras pintadas. A Feira
  ganhou casas de enxaimel com telhado de palha, medas de feno e um moinho. Os outros oito ganharam uma fileira atrás e outra na frente
  das casas: pinheiros e torres de vigia com caveira de lobo (Uivos), criptas e grade de ferro (Necrópole), terraços e muretas
  (Mosteiro), farol e coqueiros (Recife), arco de pedra vermelha (Altar), cercas e cactos (Desterrados), montes de neve (Gelo),
  cogumelos baixos (Vale).
- **Chão com trilha.** Calçamento, areia molhada com conchas e poças, terra com sulcos de roda, lajes com musgo, trilha de folhas e
  raízes, musgo com esporos, neve com pegadas, lajotas, terra rachada, dunas.
- **Enfeites (42 desenhos).** Postes de lampião, poste de máscaras, vasos, cartazes, barcos, âncora, rede, carrinho, placa, túmulos,
  urnas, árvore seca, caixão, lenha, couro esticado, totem, trenó, cristais de gelo, roda de oração, incenso, bonsai, gongo, carroça
  quebrada, gaiola, crânio de boi, estandarte do sol e outros. Uma semente por lugar os espalha a cada 190–270 unidades e pula a
  largura de cada porta mais 70, para nunca cobrir um lugar de usar. Os que têm fogo (lampião, caldeirão, cogumelo grande, lanterna de
  pedra, tocha) abrem um furo na escuridão de noite e brilham.
- **Primeiro plano.** Uma faixa de 58 unidades na borda de baixo (pedras, lápides, cogumelos, tufos) em silhueta escura, com parallax 1,3.
  Ela passa na frente dos pés e não cobre ninguém.
- **Vida.**
  - Bichos: gaivotas (Máscaras, Recife), passarinhos e pombos (Feira), corvos (Necrópole), garças (Mosteiro), urubus (Desterrados,
    Altar). Os bichos no chão bicam e levantam voo quando o herói chega a 120; voltam 9 s depois de ele se afastar 360.
  - No ar: confete (Máscaras), espuma da maré (Recife), névoa rasteira (Necrópole), folhas caindo (Uivos), esporos (Vale), rajada de
    neve (Gelo), fumaça das chaminés (Uivos, Gelo, Desterrados e o incenso do Mosteiro), bola de mato rolando (Desterrados, Altar),
    poeira e tremor de calor (Altar).
  - A névoa da Necrópole é desenhada por cima da escuridão: de noite ela fica clara, como névoa de luar. Antes, debaixo do escuro, ela
    sumia.
  - Tudo isso para com "menos movimento" ligado.
- **Prédios refeitos.** O campanário do Mosteiro ganhou o sino de bronze no vão aberto; antes era uma torre sem sino. O navio do Recife
  agora está adernado sobre escoras, com castelo de popa e janelas acesas, portinholas, cordame e bandeira pirata. A taverna-navio
  ganhou bandeirolas e lanterna.
- **Mapa.** Cada subregião vista tem um desenho próprio no traço da carta, uns 30 de altura, a 34 da estrada e ligado a ela por uma
  trilha pontilhada:
  - Máscaras: tenda com máscara.
  - Recife: navio no raso.
  - Feira: banca de toldo listrado.
  - Necrópole: mausoléu com cruz.
  - Uivos: paliçada com a lua.
  - Vale dos Cogumelos: cogumelo pintado.
  - Posto do Gelo: cabana com braseiro.
  - Mosteiro: dois telhados vermelhos.
  - Desterrados: forca.
  - Altar do Sol: zigurate com o sol.

  As árvores e pedras do mapa não nascem mais em cima desses desenhos. A paliçada foi afastada 32 para a direita porque, no celular,
  encostava no nome do Santuário. A legenda "Subregião" usa o desenho da Feira.

**Desempenho (celular simulado 844×390, DSF 3, CPU 4×, dpr 1,5, andando 6 s, mediana de trabalho por quadro):**

- Cada camada nova custa ~1–2 ms por quadro na Feira. Medido desligando uma de cada vez: tudo ligado 12,7–13,4 ms; sem a névoa, 11,0–11,3;
  sem a vida, 10,4–11,6; sem os enfeites, 10,7–11,0; sem o primeiro plano, 10,3–11,6.
- **O que pagou por elas.** As camadas do fundo (névoa, longe, meio) eram carimbadas na altura toda, mas metade de cima delas é
  transparente. Agora a primeira linha com tinta de cada camada é lida uma vez por lugar (`Region._top`, guardada em unidades) e só a
  parte pintada é carimbada. Com isso, a Feira com tudo ligado foi para 11,6 ms.
- A leitura custa 20–48 ms por lugar na CPU 4× mais lenta, uma vez por sessão, na entrada. Em tela nova ou troca de resolução ela não
  se repete.

| Lugar | Antes, dia / noite (ms) | Depois, dia / noite (ms) |
|---|---|---|
| Máscaras | 11,9 / 14,0 | 10,3 / 11,8 |
| Recife | 9,7 / 11,6 | 8,9 / 8,6 |
| Feira | 11,7 / 13,2 | 10,0 / 11,4 (mediana de 3 rodadas) |
| Necrópole | 9,6 / 11,1 | 8,4 / 8,2 |
| Uivos | 11,4 / 10,3 | 10,2 / 11,0 (mediana de 3 rodadas) |
| Vale dos Cogumelos | 9,5 / 10,0 | 8,5 / 8,3 |
| Posto do Gelo | 10,7 / 8,6 | 10,9 / 9,2 |
| Mosteiro | 8,0 / 7,8 | 8,0 / 8,2 |
| Desterrados | 8,8 / 11,1 | 8,6 / 8,2 |
| Altar do Sol | 12,7 / 9,5 | 8,9 / 9,2 |

Média das 20 medidas: 10,6 ms antes e 9,3 ms depois. O pior quadro (p99) foi de 20,6–48 ms antes e de 18,2–43,2 ms depois. Uma rodada
avulsa varia até ±3 ms neste navegador sem tela (algumas deram 15–16 ms e, repetidas, voltaram a 10–11). Por isso os números acima são
de uma rodada por caso, ou da mediana de 3 onde houve rodada fora da curva.

**Substituto declarado:** todos os cenários, enfeites, bichos e marcos do mapa são desenhados por código no traço do jogo (não há pintura
feita à mão). Não há sons novos nesta parte: cada lugar continua com o ambiente que já tinha (mar, vento, gente, pássaros, grilos de noite). Os sons próprios de cada lugar vieram na segunda volta (1g e AUDIO.md).

## 1g. Segunda volta: a subregião vista da estrada, sons próprios e noite (`src/render/regionscape.js`, `src/render/road.js`, `src/render/region.js`)

Pedido: "Continua melhorando". Faltavam três coisas depois da 1f: a subregião só aparecia quando o portal da beira já estava na tela,
cada lugar soava igual aos outros (só o ambiente de mar, vento ou gente) e algumas cenas de noite liam mal.

**Silhueta na estrada.** A subregião surge ao longe uns 1.500 passos antes da entrada e vai crescendo na tela até o portal.
- Fica na camada do meio da estrada (parallax 0,42), 40 unidades depois da entrada (`SKY_DX`), em cima de um morrinho.
- Cada lugar monta a sua com 2 a 4 peças dos próprios prédios em escala 0,3–0,46. Máscaras: palco, tenda e poste de máscaras. Recife:
  navio adernado e taverna-navio. Feira: tenda de câmbio e duas bancas. Necrópole: mausoléu, cripta e lápides. Uivos: cabana, círculo
  de pedras e portão da paliçada. Gelo: cabana, portão de gelo e braseiro. Mosteiro: campanário e salão. Desterrados: barraco, forca e
  cartaz. Altar: obelisco, altar e tenda. O Vale dos Cogumelos tem um desenho próprio (três cogumelos gigantes): os cogumelos do lugar
  são pequenos demais e sumiam de longe.
- Tudo é coberto por uma cor só, a do fundo do meio da estrada escurecida e puxada para o longe, a 74% (60% no Vale, porque o bosque é
  escuro e apagava o desenho). Uma bandeirola na cor da subregião fica no alto da peça principal (o Vale não tem). Assim ela fica
  desbotada como o resto do fundo e não disputa com o herói (a regra "menos detalhes" do usuário).
- Pintada uma vez por subregião da viagem na troca de tamanho de tela (`_mk`, 640×340 unidades), com a resolução limitada a 1,25:
  800×425 px ≈ 1,4 MB por silhueta a 1280×720, e 690×370 px ≈ 1,0 MB no celular a 844×390. Uma viagem tem no máximo 6 subregiões
  (≤ 8,2 MB). Por quadro custa um carimbo por silhueta visível (no máximo 2).
- De noite e no fim da tarde, 2 ou 3 janelas acendem em cada silhueta: luz amarela, ou fogo-fátuo verde na Necrópole e no Vale. Cada
  luz abre um furo pequeno na escuridão da estrada e brilha por cima. As posições são calculadas numa lista reaproveitada (nada é
  criado por quadro).

**Noite dentro das subregiões.**
- Recife: o farol do rochedo acende e o facho gira devagar sobre o mar. Quando aponta para quem olha, a lâmpada brilha mais; quando
  aponta de lado, o facho se estica. Com "menos movimento", o facho fica parado.
- Vila dos Desterrados: era a cena mais escura (só a fogueira do receptador). Cada banca de saque ganhou um lampião no poste da direita,
  aceso só de noite.
- A vida do lugar agora sabe a hora desde a entrada. Antes, com o relógio parado, ela só recebia a hora quando o relógio andava. Por
  isso pombos e gaivotas bicavam o chão à meia-noite e os sons por hora não tocavam. Agora pombos e gaivotas dormem de noite (o corvo da
  Necrópole fica acordado).

**Desempenho (celular simulado 844×390, DSF 3, CPU 4×, mediana de trabalho por quadro).**
- Subregiões. A versão publicada e a nova foram medidas lado a lado, na mesma máquina, em duas rodadas alternadas (Máscaras, Feira,
  Vale, Recife e Desterrados, de dia e de noite). As medianas oscilam ±3 ms entre rodadas da mesma versão. Por isso o custo foi medido
  função por função:
  - o relógio dos sons: 0,02–0,1 ms por quadro;
  - o farol: 0,17 ms por quadro, só de noite no Recife;
  - o desenho do fundo e da frente: igual nas duas versões.
- A medição achou um custo real. Os furos de luz dos lampiões dos Desterrados eram abertos também de dia, com tom de fogo, e somavam
  ~0,8 ms por quadro. Agora só abrem de noite e sem o tom de fogo, e o custo voltou ao da versão publicada: dia 1,6–1,9 ms contra
  1,7–2,1 ms, noite 1,7–2,1 ms contra 1,7 ms.
- Estrada. Medida perto das silhuetas, com e sem elas (Recife, Mosteiro, Necrópole, 11 h e 22 h, duas rodadas). Nas rodadas em que o
  herói andou o trecho inteiro, a mediana ficou em 6,4–10,9 ms com as silhuetas e 5,4–9,9 ms sem elas, a mesma faixa. As rodadas com
  20+ ms foram de herói parado por um encontro na estrada, com e sem silhueta.

**Substituto declarado:** as silhuetas, o farol e os lampiões são desenhados por código no traço do jogo, como o resto dos cenários.

## 1h. Os 10 itens das subregiões (`src/game/regiontools.js`, `src/render/gladiator.js`, `src/render/body.js`, `src/core/icons.js`)

**Ícones (traço de 24 px, `stroke` 1.6, mesmo jogo de ícones da interface):** 5 novos — `scale` (Balança Viciada), `pistol`
(Pistola de Pederneira), `calendar` (Calendário da Anciã), `shroud` (Mortalha), `icebox` (Caixa de Gelo). Reaproveitados porque já
diziam a coisa certa: `mask` (Máscara do Espelho), `sun` (Espelho Solar), `hourglass` (Ampulheta de Esporos), `scroll` (Pergaminho do
Abade), `bag` (Saco de Fundo Falso). Conferidos lado a lado a 64 px e no Inventário a 18 px (o da Mortalha e o do Saco se distinguem
pela alça do saco).

**Pistola (desenhada por código, no traço das armas):**
- No coldre: na cintura, atrás das costas (`_thrArt`, `translate(-62, -30)`, `rotate(-0.55)`), com a coronha curva para fora do
  quadril — antes ficava escondida atrás do tronco.
- Na mão: gesto próprio `aim` na tabela SWING (0,74 s; o tiro sai a 0,5): o braço sobe reto (fx 30, fy −7, ângulo 0), coice
  curto (o cano sobe 0,42 rad e o corpo recua) e volta. A pistola (`_pistol`: cano, boca, coronha curva de madeira, cão de
  pederneira) aparece só enquanto dura esse gesto (`gunInHand()`), com 72% do tamanho de uma arma — do tamanho de uma faca, não de
  um bacamarte. O coldre fica vazio enquanto ela está na mão.
- Clarão, faíscas e fumaça nascem na boca do cano (`anchor('tip')`), não no peito. A primeira versão ligava a pistola a um relógio
  de 0,78 s e ele acabava antes do tiro quando a cena ia mais devagar: a foto mostrava o clarão saindo da espada. Ligada ao gesto,
  isso não acontece mais (verificado no navegador e em `tests/verify.js`).

**Mortalha:** o herói fica a 55% de opacidade enquanto a veste (não há desenho de pano por cima do corpo).

**Fotos conferidas (1280×720 e 844×390, 0 erros):** pechincha com a faixa da Balança, cabana da Anciã (comprar e girar), anel
das fadas, salão do copista, Receptador esfriando, Inventário com as ferramentas (no celular, no painel de detalhe — na coluna do
boneco elas saíam 55 px da janela), Mestre de Estilos com "Esquecer", revista no portão (com e sem o Saco), tiro, tiro na chuva,
Máscara do Espelho, Espelho Solar e a Ampulheta (pergunta e "a areia volta").

## 1i. Destilaria, frascos e ingredientes (`src/render/potions.js`, `src/render/region.js`, `src/ui/alchemy.js`)

Desenho em código, no traço do jogo (cor chapada, contorno `#1f170f`, luz da esquerda). Cada peça é pintada numa caixa de 100 × 100 e vira PNG (`data:`) na densidade da tela para as janelas; no mundo, a estante da oficina usa o mesmo desenho direto no canvas. 17 frascos (as 14 receitas e as 3 poções de vida) e 14 ingredientes, cada poção com silhueta própria e um emblema no rótulo, para não depender só da cor. A oficina é um carimbo pintado uma vez (`SIZE.still` 430 × 400); o fogo, o vapor, a fumaça, a gota e a luz dos lampiões são desenhados a cada quadro. No celular simulado (CPU 4×, sem placa de vídeo) o quadro perto dela ficou ~5 ms mais caro que o do alambique anterior; não medido em aparelho de verdade.

## 1j. MARLENIOLTZ I: arena, traje e armas (`src/render/ltzarena.js`, `src/render/regal.js`, `src/render/skyarms.js`)

Desenho em código, no traço do jogo. Nenhum arquivo de imagem novo. A arena é pintada uma vez, em camadas com parallax; por quadro só há
os raios de luz girando e as penas. As nuvens são chapadas (duas cores e um brilho), sem desfoque: com a nuvem macia da cidade do Céu o
fundo levava 570 ms para pintar no celular simulado, e com a chapada leva 110 ms (o Coliseu do Céu leva 160 ms).

## 1k. Bichos orgânicos (`src/render/fauna.js`)

Pedido: "Os animais do jogo estão muito feios e geométricos, todos". Antes cada bicho era uma soma de elipses e linhas retas.

- **Traço.** Cada animal é uma silhueta só: curvas suaves (Catmull-Rom fechada) para tronco, pescoço, cabeça e patas que afinam com
  joelho e jarrete; o contorno é a união das formas (sem emenda no meio do corpo) e a sombra é uma faixa recortada embaixo.
- **Quem mudou.** As seis montarias (cavalo, lobo, carneiro, cervo, pégaso, pantera), o boi da carroça, coelho e lebre, lagarto, cervo e
  cabra da estrada, gato preto, filhote preso no laço, aves pousadas e voando e os morcegos.
- **Carroça.** O varal corre pelo flanco do boi até uma canga no pescoço (antes terminava no traseiro do bicho).
- **Poses guardadas.** Pintar um bicho do zero custa cerca de 18 ms no celular simulado. Cada pose é pintada uma vez numa tela à parte e
  depois só carimbada (`Fauna.posed`): 16 poses por passada, 12 por batida de asa, 24 parado; no máximo uma pose nova a cada 55 ms por
  bicho; teto de 11 milhões de pixels (≈44 MB), a mais velha sai.
- **Medido (844×390, DSF 3, CPU 4×, custo de desenhar um bicho, média):** cavalo 4,5–6,5 → 2,2 ms; pégaso voando 8–11 → 2,6 ms;
  carneiro 4–7 → 1,1 ms; carroça e boi 4–8 → 1,8 ms. No começo de um galope há quadros de 28–55 ms (antes 10–22) por cerca de um
  segundo, enquanto as poses são pintadas.

## 2. O que ainda é substituto (código, não arte)

**O corpo é o desenho do usuário; o resto ainda é desenhado por código no mesmo traço fino, e não é tão bonito quanto o rascunho.**

- Cabelo, barba e capacete (5 níveis, com pluma): encaixados nas medidas do desenho e pintados no traço dele, mas ainda feitos por código. Orelhas de elfo/orc feitas por código só na mulher (o homem tem as do desenho, seção 1c).
- Couraça, manica, ombreira, caneleiras, cinto, saiote, faixas, sandálias, escudo, aljava, cachecol e capa (o recorte vem do contorno do desenho, mas as peças em si são código).
- Armas (espada, adaga, machado, martelo, lança, cajado, arco): ainda no traço grosso do boneco antigo.
- Pistola de Pederneira (no coldre e na mão) e a Mortalha (só transparência, sem pano desenhado): código, seção 1h.
- A mulher anã, elfa ou orc é o corpo humano feminino com cor, largura/altura e orelhas por código (só chegaram rascunhos masculinos; o homem de cada origem tem corpo desenhado, seção 1c).
- Uma única pose no desenho → movimento de "recorte" (peças rígidas girando em juntas). Expressões: os 4 rostos do usuário (seção 1b); medo e dor femininos são adaptados do masculino.

**Para trocar por arte feita à mão:** basta desenhar camadas no mesmo formato (cabelo, armaduras, armas); o ponto de encaixe de cada uma já existe (juntas em `body-meta.js`).
