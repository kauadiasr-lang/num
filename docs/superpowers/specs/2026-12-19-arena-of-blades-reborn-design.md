# Arena of Blades — Reborn (v2.0): documento de design

> Reescrita do zero, pedida explicitamente pelo usuário. O jogo anterior (37 mil linhas,
> 180+ iterações) está preservado, jogável e sem alterações em `legacy/`.

## 1. Visão

Um RPG de gladiadores por turnos, jogado no navegador (desktop e celular), sem build step e sem
dependências de runtime. Você é um recém-chegado ao Coliseu de Porto Helênico e sobe cinco ligas
até o Imperador. O que torna o jogo diferente de "mais um RPG de turnos":

1. **A distância é a mecânica central.** Cada arma tem alcance mínimo e máximo; avançar, recuar e
   segurar a posição valem tanto quanto atacar.
2. **Golpes pesados são telegrafados.** Inimigos anunciam o golpe um turno antes: o jogador decide
   entre guardar, sair do alcance, atordoar ou trocar dano.
3. **Cada estilo de combate tem um verbo próprio e um recurso próprio.**
   Colosso acerta em sequência (Combo), Dança esquiva (Fluxo), Muralha bloqueia (Postura),
   Predador domina o espaço (Tensão). Cada recurso é gasto numa habilidade de assinatura.
4. **A cidade é um lugar, não um menu.** Uma praça caminhável e compacta (nada longe demais),
   com ciclo de dia e noite, clima e moradores com vida própria.

## 2. Pilares de qualidade (da régua `game-detail-bar`)

- Cada ação responde em visão, som e movimento, na proporção do seu peso.
- Cada oponente tem função, aviso (tell) e gancho; cada liga muda as regras, não só a pintura.
- Passo fixo de 60 Hz com desenho interpolado; aleatoriedade de jogo semeada e salva com a run.
- Save versionado, com backup e migração; um erro nunca congela o jogo nem perde o save.
- Acessibilidade desde o começo (nunca só cor, tamanho de texto, tremor, flashes, toggles).
- UI em kit próprio (quadros em bronze, fontes embarcadas, ícones SVG autorais), sem emoji.

## 3. Direção de arte

**"Mármore e bronze ao entardecer."** Arena imperial na hora dourada.

| Papel | Cor | Uso |
|---|---|---|
| Tinta | `#14100d`, `#1d1712`, `#2a2018` | fundos de painel, vinheta |
| Bronze | `#7a5524` / `#b8873a` / `#e0b45c` | molduras, botões, destaques |
| Mármore | `#f1e8d6`, texto suave `#b9ab91` | texto e superfícies claras |
| Carmesim imperial | `#9b2d2a` / `#d6483f` | perigo, dano, ação principal de combate |
| Ouro | `#e6bf5a` | moeda e recompensas |
| Azul de mana | `#5b8fd6` | mana, magia |
| Verde-louro | `#6dbb8a` | cura, positivo |

Tipografia (todas OFL, embarcadas em woff2): **Cinzel** (títulos e faixas), **Alegreya Sans**
(texto), **Barlow Condensed** (números de HUD). Cor nunca carrega significado sozinha: status,
raridade e telegrafos têm também forma/ícone e texto.

## 4. Sistemas

### 4.1 Atributos e derivados
Seis atributos: **Força, Agilidade, Inteligência, Defesa, Precisão, Sorte**. Pontos: 4 em cada
+ 8 na criação + bônus de origem; +3 por nível. Nível máximo 30.

### 4.2 Origens
Humano (Porto Helênico), Orc (Fortaleza de Gorkhal), Elfo (Santuário de Sylvaneth), Anão (Reino
de Kharzum). Cada uma tem bônus de atributos, uma regra passiva e um estilo inicial sugerido.

### 4.3 Combate
Duelo 1×1 numa pista de distância 0–10. Um turno = uma ação:
Golpear · Habilidade · Guardar · Avançar · Recuar · Segurar · Item.
Alcance gate: golpear/atacar só dentro do alcance da arma. Lança e arco têm alcance mínimo.
Estados: sangramento, queimadura, atordoamento, lentidão, barreira, evasão, buff, guarda,
carregando (telégrafo). Armadilhas ficam na pista e disparam quando atravessadas.
Agilidade superior dá chance de golpe extra. Cada luta termina em vitória, derrota ou rendição.

### 4.4 Estilos (cada um com recurso, árvore e habilidade de assinatura)
| Estilo | Equipamento | Recurso | Sobe com | Zera quando | Assinatura |
|---|---|---|---|---|---|
| Punho do Colosso | desarmado | Combo | golpe acertado | você erra | Terremoto |
| Dança das Lâminas | arma leve | Fluxo | esquiva | você é atingido | Investida do Vazio |
| Muralha de Ferro | escudo | Postura | bloqueio | golpe não bloqueado | Fúria Retida |
| Caminho do Predador | arma de longo alcance | Tensão | segurar/recuar | avançar de propósito | Tiro da Paciência |

### 4.5 Progressão e economia
XP por vitória; ouro por vitória; lojas rotativas por dia (semente = dia). Equipamento em cinco
raridades fixas de cor e forma. Perder custa uma fração pequena de ouro e nada mais.
Quadro de Contratos: três contratos por dia, semeados.

### 4.6 Campanha
Uma liga por cidade (§4.39): Porto (níveis 1–15), Sylvaneth (20–35), Kharzum (40–55) e Gorkhal (60–75), cada uma com três
divisões de quatro lutas e um chefe de duas fases no fim. Depois das quatro coroas, a Coroa das Quatro Arenas no Porto contra
Valerius (nível 75). Depois: Duelo Livre infinito. (Até a v2.0 eram cinco ligas de quatro lutas, todas no Porto, até o nível 30.)

### 4.7 A cidade
Quatro cidades como dados (paleta, arena, NPCs, especialidade da loja), mesma praça compacta:
Arena, Ferreiro, Armeiro, Taverna, Mercado Arcano, Mestre de Estilos, Quadro de Contratos e Portão
(viagem). Dia/noite, clima, moradores que vagam, olham ao redor e conversam.

### 4.8 Ficha e inventário
A ficha (botão Ficha, tecla Tab) tem Atributos, Inventário e Habilidades; o botão Bolsa (tecla I) abre direto o
Inventário. Pedido do usuário: "o antigo com quadrados e uma posição para cada peça de armadura era bem mais
bonito". O inventário (`src/ui/inventory.js`) mostra o herói de corpo inteiro, desenhado ao vivo pelo mesmo
boneco da arena, com um espaço por peça na altura dela no corpo, dez ao todo (§4.18): Elmo, Armadura, Luvas, Pernas e
Botas à esquerda; Amuleto, Arma, Outra mão, Anel e Arremesso à direita. Os itens de combate ficam no filtro "Itens", com a
contagem no próprio botão. A bolsa são 60 quadrados (o limite real), borda na cor da
raridade e seta verde quando a peça é melhor que a vestida. Arrastar da bolsa para o boneco veste (o espaço
certo acende; o errado recusa e treme); arrastar do boneco para a bolsa tira. Clique duplo veste; no toque,
tocar escolhe e tocar de novo veste. Setas e Enter funcionam na grade. Ao trocar, o boneco reage (ataca com a
arma nova, ou se exibe na armadura) e os números que mudaram sobem no quadro (+29 Ataque, −8% Precisão).
Filtros (Tudo, Armas, Defesa, Joias, Itens) e Ordenar (tipo de peça, depois a melhor). No celular deitado,
boneco, bolsa e detalhe ficam em três colunas, para nada sair da altura da tela.

### 4.9 Guia do jogo
`src/ui/guide.js` (botão "Guia do jogo" no título e na pausa da praça). Nada nele é escrito à mão duas vezes: cada página monta
as entradas a partir das tabelas do jogo (habilidades, estados, estilos, itens, regras de itens, origens, cidades, ligas,
contratos), então um número que mudar no balanceamento muda no guia também. Sistemas novos registram a própria página com
`AoB.Guide.page({ id, label, icon, order, build })` no arquivo deles. A busca procura em todas as páginas ao mesmo tempo; Esc
limpa a busca e, com ela vazia, fecha o guia. Com uma partida aberta, as habilidades que o herói já sabe ganham a marca "você
conhece".

### 4.10 Versão dos arquivos no site
O site é o GitHub Pages deste branch, que deixa os arquivos guardados por ~10 minutos. `python3 tools/stamp.py` (rodar antes de
cada envio) grava em `index.html` um carimbo tirado do conteúdo dos arquivos do jogo: `?v=` nos scripts e estilos da página e
`window.AOB_V`, que `AoB.v()` acrescenta aos scripts carregados depois, às artes do corpo e aos sons. Sem isso, logo depois de um
envio, um jogador podia receber partes de duas versões ao mesmo tempo.

### 4.11 Dia, noite e clima nos fundos
`src/render/sky.js` é compartilhado pela praça e pela arena:
- `R.Sky.colors(paleta, hora, tempo)` dá o degradê do céu de cada hora (madrugada, amanhecer, dia, entardecer, noite), puxado para o
  cinza com chuva;
- `R.Weather` desenha nuvens que andam (mais rápidas com vento), relâmpagos na chuva (a cada 9–20 s, com trovão atrasado pela
  distância), chuva em duas camadas com respingos no chão, poeira e folhas no vento e neblina baixa;
- `R.Darkness` é a noite: uma camada escura com buracos de luz macios onde há fogo (postes, janelas, forja, tochas e braseiros da
  arena, a pista de combate e quem luta), com um tom quente perto do fogo e a vinheta das bordas.

A arena lê a hora e o tempo do dia (`state.world`): céu, sol ou lua, estrelas, o horizonte de cada cidade (montanhas, copas de árvore,
paliçada com fumaça, templos), toldo nos dias limpos, menos gente e roupa escura na chuva, areia molhada com poças, tochas acesas do
entardecer ao amanhecer. O som acompanha (chuva, vento, grilos à noite, multidão mais baixa na chuva).

Custo, medido num celular simulado (844×390, processador 4× mais lento): a camada da noite só é refeita quando uma luz muda de verdade
(cada refação custava ~6 ms) e, na praça, fica presa ao mundo e só desliza com a câmera. Luta à noite na chuva: 3,8 ms por quadro
(dia limpo, 3,4 ms; a versão sem clima, 3,9 ms). Praça andando à noite com chuva: ~8,5 ms contra ~6,4 ms da versão sem clima (as nuvens
de chuva são o maior custo restante). Atalho de QA: `?qa=1&go=combat&...&time=22&weather=rain`.

### 4.12 Encantamentos de arma
Vêm do jogo antigo, refeitos com a regra de verbo único (nenhum é "fogo = +x% de dano", e nenhum repete uma regra de item que já
existe). Dados em `src/data/arcana.js` (`D.enchants`, `D.weakness`, `D.mats`, estados `ember`/`frost`/`poison`); regras de combate
em `src/game/enchant.js`, no mesmo formato das regras de item (`Game.ITEM_RULES.en_<id>`), lidas por `Game.derive` a partir de
`hero.enchants[idDaArma]`.

| Encantamento | Verbo | Liga |
| --- | --- | --- |
| Brasa Viva (fogo) | 3 golpes acumulam Brasa; a terceira explode (dano que ignora armadura + queimadura) | Bronze |
| Geada Eterna (gelo) | 3 golpes acumulam Geada; a terceira congela (perde a ação; respeita imunidade) | Bronze |
| Faísca Rúnica (raio) | acertar quem guarda devolve metade do bloqueado e quebra a guarda; crítico solta um arco | Bronze |
| Peçonha (veneno) | 35%: veneno corta a cura pela metade e seca 4 de mana por turno | Ferro |
| Lâmina Sedenta (sangue) | golpe em quem sangra cobra todo o sangramento restante de uma vez | Ferro |
| Bênção Solar (sagrado) | 35%: dissipa barreira, fúria ou evasão; +25% contra vampiro, sombra e corrompido | Aço |
| Pacto Sombrio (profano) | cada golpe custa 3% da vida e dá +30%; abaixo de 30% de vida não custa e cura 20% do dano | Aço (+2 Essências Vampíricas) |

Onde: aba **Encantar** do Mercado Arcano (escolhe a arma, depois o encantamento; o botão diz o motivo quando não dá: liga, ouro ou
material). Preço pelo tier da arma (120 a 2.200). O encantamento fica na peça (todas as cópias iguais dividem o mesmo); vender a
última cópia o apaga. Na luta, a arma brilha na cor do elemento (praça e boneco do inventário também) e cada efeito tem cor e som
próprios (sons reaproveitados do banco: `fire_hit`, `ice`, `thunder` em tom alto, `debuff`, `bleed`, `heal`). Página própria no guia.
Saves antigos chegam sem `hero.enchants`/`hero.mats` e começam vazios (`Game.sanitize`). Atalho de QA: `&weapon=w_sword_1&ench=fogo`.

### 4.13 Vampiros (noite)
`src/game/night.js` (puro). Das 20h às 6h, cada cidade tem dois vampiros (`Game.nightVampires`: mesma semente e mesma noite → os
mesmos dois, nomes sem repetição, corpo de acordo com o nome); o vencido some até a próxima noite (`world.vamps`), de dia não há
nenhum. Ficam parados nos vãos entre as construções, nunca na frente de uma porta, com pele pálida, roupa vinho e olhos vermelhos
(as pupilas dos rostos do usuário viram brasas, medidas no atlas; na praça, dois pontos vermelhos acima da escuridão e um luar
fraco sobre o vulto). Chegar perto: uma fala; Interagir abre a janela com nível, verbos e fraqueza; a luta é na arena à noite e o
herói volta para o mesmo ponto da rua.

Verbos (regra de criatura `cr_vampiro`, entra no `derive` como as de item): **Sede** (cada golpe cura 12% do dano), **Névoa** (uma
vez por luta, abaixo de 25% de vida, esquiva 2 turnos, com fumaça e som próprios) e a **Mordida** (`v_bite`, alcance 1, cura 45% do
dano e pode abrir sangramento; campo genérico `drain` nas habilidades). Fracos contra sagrado e fogo (+25%). Vencer: ouro,
experiência e 1–2 Essências Vampíricas (cartão no resultado). Bots (`tests/bots.js`, 30 lutas por célula): o vampiro do nível do
herói fica entre o duelo normal e o difícil (ex.: hábil/colosso L8 80% contra 97% normal e 90% difícil; médio/dança L3 17% contra
50% e 20%). Página própria no guia. Custo (celular simulado 844×390, 4× CPU, andando às 23h): ~12–13 ms por quadro com os dois
vampiros na tela contra ~9–10 ms sem eles: são dois bonecos a mais; a camada da noite não é refeita por causa deles (9 refações em 3 s
contra 7) e nenhum atlas novo é pintado durante a caminhada.

### 4.14 Linhagens (rede de técnicas)
`src/game/lineage.js` (puro) e `src/ui/lineage.js`. Uma linhagem por herói, despertada num rito no Mercado Arcano (aba Linhagens):
8 Essências Vampíricas, nível 8 e a hora certa (Sangue Antigo à noite, Vigília de dia); a luta é contra o guardião (Conde Valdric /
Seraphiel), um nível acima do herói, com o equipamento da faixa DO HERÓI e a mesma rampa de vida/dano dos duelos (nível +2 cruzava a
faixa: no nível 5 era quase impossível e do 10 em diante quase certo). As Essências só são gastas se vencer; perder mostra isso.

Cada linhagem = dom fixo + fraqueza + rede de 6 nós (4 colunas x 3 linhas). Cada nó pede UM dos nós ligados antes (`req` é "qualquer
um"), então há dois caminhos até o último; pontos: 2 ao despertar, +1 por nível depois (`Game.gainXp`); o total da rede é 10.
Renunciar devolve os pontos gastos (as Essências não). A rede é desenhada (linhas SVG douradas quando os dois lados foram aprendidos,
sólidas quando abertas, tracejadas quando fechadas) na aba Linhagem da Ficha e na do Mercado; o detalhe do nó mostra custo, recarga,
alcance e o que ele pede antes do botão.

| Linhagem | Dom | Fraqueza | Nós (verbo) |
|---|---|---|---|
| Sangue Antigo | Sede: golpes curam 8% do dano; olhos vermelhos | sagrado, fogo | Presas (Mordida, drena) · Pacto de Sangue (paga 12% da vida → Fúria + mana) · Névoa (esquiva 2 turnos abaixo de 25%) · Revoada (3 morcegos de longe que roubam mana) · Carne da Noite (à noite, cura 4% por turno) · Senhor da Noite (à noite, Sede dobra e +15% de dano) |
| Vigília | Luz Interior: golpes contam como sagrados (+25% contra quem é fraco à luz); auréola | profano | Castigo (apaga Barreira/Fúria/Evasão/Santuário) · Santuário (limpa estados ruins e bloqueia novos por 2 turnos) · Vigília (guardar cura 6%) · Luz Cegante (Cegueira: −35 de precisão) · Mártir (uma vez, golpe fatal deixa com 1 de vida e cura 15%) · Anjo Guardião (a cada 3 turnos, um raio do alto golpeia o oponente) |

Motor (`combat.js`): só campos e ganchos genéricos, nenhum `if` por linhagem — habilidades `hpCost`, `mpGain`, `mpSteal`, `dispel`,
`cleanse`; estados `blind`/`ward`; ganchos de regra `onTurn`, `onGuard`, `onLethal`; `B.night` vem da hora do mundo. Quem não tem
linhagem joga exatamente igual (bots de campanha idênticos antes/depois, mesma semente). A Vigília também colhe 1 Lágrima de cada
vampiro. Visual: olhos de brasa (Sangue) e auréola dourada (Vigília) no boneco, na praça e no combate; Pacto (gotas e −vida), Castigo
(anel que se fecha + "Dissipado"), Mártir (clarão + batida grave) e Anjo (raio vertical) com sons reaproveitados (bleed+buff,
barrier grave, drum_deep+heal, cast+heal agudos). Resultado do rito: cartão lendário com o dom e o som `reveal_legend`.

Bots (20 lutas por célula, guardião x duelo difícil, níveis 8/12/18/24): média no nível 8 — Conde ~60%, Anjo ~73%, difícil ~63%.
Cada guardião castiga estilos diferentes de propósito (o Anjo cega: o arqueiro hábil cai para 0–25%; o Conde drena: a Dança sofre)
— o cartão do rito avisa ("quem depende de precisão sofre"). Página Linhagens no guia; a página Vampiros aponta para ela.

### 4.15 Floresta Ancestral (Natureza e Sombras)
`src/game/forest.js` (puro), `src/render/forest.js` (cenário) e `src/scenes/forest.js` (cena andável, mesmo controle da praça:
teclas, joystick ou toque no destino; câmera com `1-exp(-5dt)` e olhar adiante). Entrada pelo Portão de qualquer cidade: a pé, de
graça, 1 hora (volta também 1 hora, para a mesma cidade). Trilha de 4300 px com 4 lugares (saída, acampamento, altar, coração) e
7 Árvores Anciãs.

| O quê | Regra |
|---|---|
| Seiva | 3 das 7 árvores por dia (semente do dia), o oco brilha dourado; colher dá +1 Seiva Ancestral. |
| Caçadores (de dia) | 2 por dia, arco ou lança. Começam a luta com 2 laços entre os lutadores (armadilhas). Deixam 1 Presa de Lobo. |
| Vultos (à noite) | 2 por noite, garras/adaga/machado. De perto devolvem 15% do dano; 25% de apavorar por golpe. Deixam 1–2 Seivas. |
| Espírito da Floresta | Bênção: 2 Presas por 3 lutas começando com Rebrota (5%/turno, 4 turnos), ganhas ou perdidas. |
| O Corrompido | Nível 8, 6 Seivas e nenhuma linhagem. Nível +1, martelo e armadura média da faixa do herói, Enraizar + Pavor; na metade da vida, barreira de raízes e as técnicas voltam na hora (sem fúria). Seivas só pagas se vencer. |
| A escolha | Vencido, o coração fica no chão (`hero.heartWon`) até escolher: entregar ao Espírito (Natureza) ou tomar para si (Sombras). Fechar a janela não perde nada. |

| Linhagem | Dom | Fraqueza | Nós (verbo) |
|---|---|---|---|
| Natureza | Seiva nas Veias: curas recebidas +8%, imune a Veneno; olhos verdes e coroa de folhas | fogo | Enraizar (prende 2 turnos: não anda) · Semente Voraz (o dano brota no 3º turno do alvo e volta como vida) · Raízes Firmes (parado, +6% dano e −5% dano recebido por acúmulo, até 3) · Rebrotar (6%/turno, 4 turnos) · Pele de Musgo (a cada 2 turnos tira um estado ruim) · Coração da Floresta (toda cura fere o oponente em 20%) |
| Sombras | Emboscada: o 1º golpe de cada luta é crítico e passa pela guarda; olhos violeta e fumaça | sagrado | Véu (não pode ser alvo de 2+ casas, de perto metade erra; o golpe que sai do Véu é crítico, passa pela guarda e apavora) · Pavor (Medo 2 turnos: não avança nem ataca de perto) · Roubar Sombra (toma a 1ª proteção do alvo) · Silêncio (sem técnicas 2 turnos) · Devorar o Medo (+6 MP e 3% de vida por turno contra alvo controlado) · Caçador Noturno (contra alvo controlado, ignora a guarda e metade da armadura) |

Motor: só campos e ganchos genéricos (`seed`, `steal`, estados `root`/`seed`/`regen`/`firm`/`fear`/`silence`/`veil`, `immune` de
regra, `healMul`, gancho `onHeal`, `modDamage` com `ignoreGuard`/`pierce`, `sureCrit`); quem não tem linhagem joga igual (bots de
campanha idênticos antes/depois). Lutas na mata (`foe.place`) usam a clareira em `R.Arena` (morros, troncos, copa, chão de capim e
terra; no Coração, árvore morta e veias roxas) sem plateia, tochas nem aplausos; ambiente de pássaros/grilos. Na luta: raízes nos pés
de quem está Enraizado, o lutador no Véu fica meio transparente com fumaça, e cada verbo tem efeito e som (reaproveitados: trap_trigger,
heal, dodge, debuff). Músicas procedurais novas `forest_day`/`forest_night`; ambiente de pássaros/grilos, fogo do acampamento pela
distância e batimento perto do coração (legenda própria).

Bots (bot esperto que usa cada técnica na hora certa, 20 lutas por célula, níveis 8–24, contra duelos difíceis): sem linhagem 59%,
Sangue 79%, Vigília 79%, Natureza 76%, Sombras 78%. O Corrompido: ~45% no nível 8, ~88% no 18. Caçador e Vulto ficam perto do vampiro
do mesmo nível. Página Floresta no guia; a página Linhagens mostra os estados novos.

### 4.16 Feitiços (Mercado Arcano) e lutas fora da arena

Cinco feitiços, um por dia no Mercado Arcano (além dos 3 tomos de técnica; o sorteio deles não mudou). Cada um tem um verbo que
nenhuma outra técnica tem; o motor lê um campo genérico do dado, sem `if` por feitiço (`src/game/combat.js`):

| Feitiço | Campo | Verbo | Custo |
|---|---|---|---|
| Lampejo | `blink` | Teleporte: de 3+ casas aparece colado; de perto, vai para a ponta atrás. **Não gasta o turno** (ação livre); não pisa em armadilha. Bloqueado por estado `pin`. | 12 PM, recarga 5, 320 de ouro |
| Poço de Gravidade | `pull` | Magia 2–7 casas (×0,5): puxa o alvo até colar (ele pisa nas armadilhas do caminho) e aplica **Gravidade** (`pin`: não anda no turno dele). | 12 PM, recarga 4, 380 |
| Tempestade Arcana | `consume` | Magia 3–8 casas (×0,7): +45% de dano por estado ruim no alvo, e os consome. | 18 PM, recarga 4, 460 |
| Âncora do Tempo | `anchor` | Marca a vida; no começo do seu 2º turno ela volta a esse ponto (teto 35% da vida máxima). | 14 PM, recarga 6, 440 |
| Imagem Espelhada | `self` com `stacks` | 2 imagens por até 5 turnos; cada golpe que acertaria tem 2/3 (com duas) ou 1/2 (com uma) de acertar uma imagem. Castigo as apaga. | 16 PM, recarga 6, 420 |

Generalizações: estados com `pin: true` (Enraizado, Gravidade) prendem os pés; `addStatus` aceita `stacks` inicial; a IA tem uma
linha por campo (só usa se tiver o feitiço, então os rivais atuais não mudam: `tests/bots.js` idêntico ao de antes).

Bots (bot esperto que usa o feitiço na hora certa; 60 lutas por célula, níveis 8/12/18, duelo difícil; % de vitória sem → com):
Dança 47 → Lampejo 52, Poço 50, Tempestade 52, Âncora 43, Imagem 52; Colosso 85 → 90/82/88/75/80; Muralha 43 → 70/45/62/52/52;
Predador 37 → 37/37/30/42/52. O Lampejo na Muralha (+27) é o remédio dela contra arqueiros que recuam; sem a ação livre ele ficava
abaixo de não ter feitiço (38), então ficou livre com recarga 5. Âncora e Poço são situacionais (perdem se usados fora da hora).

Cena: Lampejo some num estalo violeta e reaparece; Poço abre um redemoinho e arrasta o alvo; Tempestade derruba um raio por estado
consumido; Âncora gira anéis dourados; as Imagens são cópias meio transparentes atrás do lutador e se estilhaçam ao levar o golpe.
Textos flutuantes ficam dentro da tela e abaixo dos painéis de vida (antes subiam para trás deles no celular).

**Lutas fora da arena:** o fundo segue o lugar da luta (`place` no rival). Floresta: clareira (§4.15). Vampiro na praça à noite
(`place: 'street'`): a rua da cidade no traço da praça — casario nas cores e na arquitetura de cada cidade (mármore, pedra, madeira,
rocha), calçada, chão de pedra, dois postes acesos e janelas que brilham por trás de quem luta —, sem plateia, aplauso nem vaia.
Arena, escada, duelos e os ritos de linhagem continuam no coliseu (o rito do Conde acontece "na arena" no próprio texto).

Celular simulado (844×390, tela 3×, CPU 4×, dpr do jogo 1,5; rua à noite com chuva, Imagens na tela): parado mediana 7,9 ms, p99
15,8; trocando golpes e feitiços mediana 9,0, p99 26,1; entrada com cache quente pior quadro 24,5 ms (a primeira carga da página
custa ~88 ms com qualquer fundo, arena inclusive). Pintura do fundo: rua 12–19 ms, arena 9–12, clareira 9–15 (uma vez por tamanho).

### 4.17 Sala de ritual (ritos de linhagem)
Os ritos saíram do coliseu. Cada um tem um lugar próprio (`riteFoe().place`), pintado uma vez como os outros fundos:
- **Cripta** (Ritual de Sangue, à noite): parede de pedra escura, três arcos góticos (rosácea com a lua vermelha no do meio,
  cortinas vinho nos dos lados), colunas, altar com o cálice e o círculo do rito gravado no chão. Lugar coberto: sem chuva nem vento.
  As **oito velas negras** começam apagadas e reacendem vermelhas uma a uma em ~1,6 s quando a luta abre: o "as oito velas se
  apagam" da fala do Conde acontece na tela. Cada vela abre a sua luz na escuridão; a rosácea deixa passar um pouco de luar.
- **Templo** (Vigília, de dia, a céu aberto): colunata de mármore, arquitrave com friso dourado, estandartes brancos, raios de sol,
  morros ao longe, a **bacia de prata** no pedestal (a luz pulsa e solta faíscas que sobem) e o piso em perspectiva com o sol de ouro.
- A rodada e a distância no alto ganharam um véu esfumado e contorno: liam-se mal sobre o mármore claro (vale para qualquer fundo claro).
- Celular simulado (844×390, tela 3×, CPU 4×): cripta parada 7,2 ms (p99 13,3), entrada pior quadro 33,6; templo parado 9,9
  (p99 14,4), entrada 26,1; arena na mesma medição 8,8 (p99 21,8), entrada 57,5.

### 4.18 Dez espaços de equipamento (luvas, pernas, botas, anel, arremesso)
**O que o jogo antigo fazia** (`legacy/js/items.js`, `battle.js`, `ai.js`): dez espaços (cabeça, peito, mãos, pernas, pés,
mão principal, outra mão, amuleto, anel e uma arma de longo alcance separada), mas as peças novas eram só números (+armadura,
+atributo); o espaço de longo alcance era arco ou besta com munição contada entre lutas; cada peça tinha peso e durabilidade.
**O que mudou e por quê:**
- **Cada peça tem um verbo, não um número.** Três tipos por espaço, cada um com uma regra (`Game.ITEM_RULES`), em cinco níveis:
  - Luvas: *Manoplas* (Na Brecha: o golpe comum em quem carrega um pesado ou ficou Exposto não erra e bate +25–45%),
    *Braçadeiras* (Aparar: guardando de perto, desvia o golpe inteiro e deixa quem bateu Exposto), *Luvas de arremessador*
    (+1 arremesso por luta), *Luvas de esgrima* (Golpe Preparado: segurar deixa o próximo golpe com mais crítico).
  - Pernas: *Grevas* (Falange: segurar também guarda, mais fraca), *Saiote* (Ancorado: o golpe pesado avisado tira menos),
    *Calças de couro* (Impulso: avançar carrega o próximo golpe).
  - Botas: *Sandálias* (Passo Largo: anda uma casa a mais), *Botas de areia* (Bater e Sair: chance de recuar de graça depois
    de acertar, se a arma ainda alcança dali), *Botas cravadas* (Chão Firme: imune a Lento; o que prende os pés dura 1 turno a menos).
  - Anéis: Eco (1º feitiço grátis), Maré (segurar devolve mais mana), Sangue (paga feitiço com vida), Estrela (+2 de alcance
    de feitiço), Juramento (cada feitiço carrega o próximo golpe da arma).
  - Metal dá um pouco de armadura e −1 de esquiva nas pernas e pés; couro é neutro. A escolha é de verbo, não de número.
- **Arremesso em vez de arco no espaço extra.** O arco já é arma principal; o espaço extra virou o arremesso, que dá a quem
  luta de perto uma resposta à distância sem trocar de arma: botão Arremessar (tecla R, botão 5 do controle), alcance próprio
  e um número de usos por luta que volta cheio na próxima. Dardo/pilo (atravessa armadura), facas (sangram), funda (atordoa,
  e o atordoamento quebra a carga) e rede (Enredado: no próximo turno o rival não anda nem dá investidas). Sem munição
  para comprar e controlar: a decisão é *quando* arremessar, não *quanto* estocar.
- **Peso e durabilidade ficaram de fora de propósito.** No jogo antigo eles só tiravam ouro e tempo do jogador sem criar
  escolha em luta; a escolha que importa aqui é o verbo da peça.
- **Medido:** o Quebra-Guarda (versão anterior das manoplas) quase nunca disparava (0 golpes do herói em guarda em 160 lutas;
  só o Thorin guarda), e nas mãos de um rival furava justo a guarda do golpe avisado (Predador 51%→31% contra o Orgrim). Na
  Brecha: Colosso hábil com manoplas 65%→78% contra o Titan e 43%→64% contra o Valerius; nas mãos do rival, 49% contra 51%
  e 48% contra 52%. Bater e Sair recuava a adaga para fora do próprio alcance (Dança 61%→20% contra o Vex) e passou a
  só recuar quando a arma ainda alcança.
- **Rivais vestem peças** que ensinam o verbo antes de o jogador comprá-lo (Dagna cravadas, Vex rede, Orgrim manoplas,
  Cassius pilos, Valerius grevas...). A mistura foi escolhida pela medição: com manoplas e botas cravadas o Valerius
  travava a campanha do Colosso médio.
- **Bots:** compram as peças do estilo (depois da arma, armadura, elmo e poções, nunca de nível acima do equipamento
  principal). Arremessam quando o golpe não alcança, um passo também não alcançaria e o rival luta de perto (contra quem
  luta de longe, chegar perto vale mais). A rede ficou com o Predador (prende quem chega); a Muralha leva a funda. As
  peças mostraram três falhas do bot habilidoso, corrigidas como um jogador hábil faria: cola na maga quando as magias
  dela não alcançam a 1 casa (com sandálias ele parava a 2 casas, dentro da Bola de Fogo: Dança 88%→25% contra a Nyx),
  cura mais cedo queimando ou sangrando, e troca golpe com manoplas só quando tem vida para pagar o pesado.
- **Desenho:** as peças entram no mesmo atlas do corpo (luvas com placas, grevas, saiote de tiras, calças com faixas na
  cor da pele escurecida, sandálias de tiras cruzadas, botas de cano) e o arremesso aparece nas costas (pilos, bainha de
  facas, funda, rede enrolada), some quando acaba, e voa até o alvo (a rede abre no ar e fica nas pernas de quem prendeu).
- **Sons:** reaproveitados (tabela em `AUDIO.md`); sons gravados próprios ficam para a tarefa de sons.

### 4.19 Runas: Forja de Kharzum e Ateliê de Sylvaneth
**O que o jogo antigo fazia** (`legacy/js/forge.js`, `atelier.js`, `runes.js`): a forja anã pegava minério e ouro e sorteava
a raridade de uma peça pela "qualidade"; runas eram consumíveis. O ateliê élfico trocava essência por itens de raridade fixa e
gravava runas como +atributo permanente, até duas por peça. Nos dois, a runa era um número a mais.
**O que mudou e por quê:**
- **Cada runa é um verbo novo** (`src/data/runes.js`, regras em `src/game/runes.js`), conferido contra os verbos que já existem
  (Mártir, Raízes Firmes, Marcado, a guarda guardada da Muralha ficaram de fora por repetir):
  - Anãs, nas armaduras (corpo, elmo, outra mão, luvas, pernas, botas): *Cerco* (a guarda que segura um golpe deixa quem bateu
    com Cansaço, até 3, −6/8/10% de dano cada, até o fim da luta), *Crisol* (sangramento, queimadura ou veneno que pegaria em
    você volta para quem causou, 1/2/3 vezes por luta), *Mente de Pedra* (com mais da metade da mana, parte do dano sai da mana),
    *Fardo* (golpe pesado ou crítico entra só em parte agora; o resto vira Fardo, pago em 2 turnos; guardar no turno paga metade).
  - Élficas, em arma, arremesso, anel e amuleto: *Canto* (golpe comum que acerta deixa a arma cantando: no começo do próximo
    turno o canto corta de novo com 25/35/45% daquele dano, de qualquer distância), *Olho Fino* (arremesso na distância máxima é
    crítico garantido e mais forte; no grau III também a uma casa dela), *Orvalho* (turno em que ninguém tocou em você: cura
    3/4/5% da vida), *Espinheiro* (quem avança para perto de você leva 3/4/5% da própria vida e fica Lento).
- **O grau vem de duas formas diferentes, uma por cultura.** Na forja, o grau sai da mão do jogador: três batidas num minijogo
  (marca que vai e volta sobre o metal; o ponto encolhe e a marca acelera a cada golpe; miolo vale 2, ponto vale 1). Soma ≥5 é
  grau III, ≥3 é II. Forjar de novo a mesma runa nunca baixa o grau. No ateliê não há sorteio nem minijogo: a runa nasce no grau I
  e cresce com as vitórias de quem a carrega (II com 3, III com 8), e o cartão de vitória avisa quando ela cresce.
- **Um motivo para viajar.** A forja só existe em Kharzum (aba da Ferraria) e o ateliê só em Sylvaneth (aba do Mercado Arcano);
  o portão mostra o ofício de cada cidade. Material: Ferro-Estrela (cai das lutas de arena, mais em Kharzum, 2 na primeira
  vitória contra um rival) e Seiva Ancestral (da floresta, que todo portão alcança).
- **Uma runa por peça, até oito ao todo.** A mesma runa em duas peças vale uma vez (o grau maior). Fica presa à peça: só as
  peças vestidas valem; vender a última cópia leva a runa.
- **Na tela:** pontinho com o ícone da runa no boneco e na bolsa, linha da runa na ficha da peça, a runa anã acende a placa do
  cinto e a élfica corre pela arma. Cada efeito na luta tem cor, forma e som próprios.
- **Rivais com runa ensinam o verbo antes da compra:** Thorin Cerco I, Isolde Espinheiro II, Eldrin Canto I, Baldur Fardo II,
  Mithras Mente de Pedra I.
- **Medido** (`tests/bots.js --parity --only-rivals`, 24 lutas por estilo; `--no-rival-runes` mede sem as runas):
  - Com o Orvalho II o Mithras caiu de 75% para 39% (bot habilidoso): ele foge e se cura a cada turno intocado. Trocou para
    Mente de Pedra I (gasta a mana dele, o que limita o próprio efeito): 64% / 34% / 8% (era 75% / 44% / 14% sem runa).
  - Eldrin com Canto II: 74%→66% e o descuidado 28%→9%; com Canto I, 67% / 57% / 16%. Thorin e Baldur quase não mudam;
    Isolde 90%→85%.
  - Herói com duas runas de grau II (`--hero-runes`), média contra os 20 rivais (habilidoso / médio / descuidado): sem runa
    84,9 / 63,0 / 37,2; Cerco+Canto 87,6 / 75,0 / 51,9; Crisol+Espinheiro 90,4 / 76,8 / 53,0; Fardo+Orvalho 88,0 / 67,6 / 39,3;
    Mente+Olho 86,0 / 67,0 / 42,0 (os bots quase não arremessam, então o Olho aparece pouco).
- **Acessibilidade:** o minijogo tem um botão só, que fica com o foco (Espaço/Enter, o confirmar do controle e o toque acionam);
  no modo assistido a marca anda 35% mais devagar. O ponto dura ~150, ~100 e ~70 ms no meio da barra (o miolo, metade).
- **Sons:** reaproveitados (tabela em `AUDIO.md`).

### 4.20 Estrada a pé entre as cidades
**O que o jogo antigo fazia** (`legacy/js/road.js`, 5.506 linhas): primeiro um contador de passos com sorteio de eventos em janela
(um menu); depois um mapa de cima para baixo com montaria, fadiga e eventos. O pedido do jogador: viajar tem de ser jogável, não um menu;
caminho contínuo de ~5 minutos; terras que mudam aos poucos; mundo vivo; 60 quadros por segundo.
**O que mudou e por quê:**
- **A estrada é uma cena andável de lado, como a praça e a floresta** (`src/scenes/road.js`): o mesmo herói, as mesmas teclas, o
  joystick, um toque no chão ou num ponto do mapa. 60.000 passos de ponta a ponta: 4,8 min andando, 2,7 min correndo.
- **O relógio anda com os passos** (`src/game/road.js`, sem DOM): a viagem inteira são as mesmas 6 h da caravana, em saltos de 0,02 h;
  dá para sair de tarde e chegar de noite, e virar o dia no caminho. Andar para trás também gasta tempo (o relógio nunca volta).
- **Três terras por viagem**: a da cidade de saída, os Campos do Meio e a do destino (Costa Helênica, Ermo Vermelho, Bosque de
  Sylvaneth, Serra de Kharzum). Nas divisas as duas se misturam ao longo de 5.200 passos (smoothstep): céu, montanhas, colinas, chão,
  coisas da beira, música e som de fundo seguem o mesmo peso. Uma placa marca a divisa; marcos de pedra contam as léguas.
- **Mundo vivo, só paisagem por enquanto**: viajantes da gente de cada terra que cumprimentam ao passar, uma carroça de boi com o
  caravaneiro, o vigia de cada cidade fazendo ronda do lado de fora do portão, bichos de cada terra (coelho, lagarto, cervo, cabra) que
  fogem de quem chega correndo, bandos de pássaros, vagalumes no bosque à noite, poeira no ermo, neve fina na serra.
- **Salvar e voltar**: a posição vai no save (a cada ~8 s andando, na pausa e ao sair); "Continuar" no título volta para o mesmo ponto.
  O portão de saída continua lá atrás para desistir. A caravana paga continua no Portão como atalho.
- **Desempenho (medido)**: o fundo é pintado em pedaços repetidos por terra, um pedaço por quadro, antes da câmera chegar; a beira é
  sorteada em trechos de 1.200 passos com a semente da viagem. Os corpos dos viajantes eram o único engasgo (cada corpo novo: ~25 ms no
  computador, ~100 ms num celular lento) — agora um elenco de 5 corpos é pintado na entrada, atrás da transição, e cada viajante que
  aparece reusa um com cabelo, barba e tamanho sorteados. Viagem inteira no computador: mediana 0,8 ms, p99 4,3 ms, pior 8,4 ms; celular
  simulado (844×390, CPU 4× mais lenta): mediana 4,2 ms, p99 21,9 ms, pior 32,1 ms, nenhum quadro acima de 33 ms (antes do elenco: 6
  quadros de 92–183 ms). Entrar na cena: 138 ms (0,95 s no celular lento), menos que a praça (293 ms / 1,6 s).
- **Ainda não**: missões de viagem longas e montaria (próxima rodada); sons próprios de carroça, boi e bichos (#26). A estrada
  reaproveita as músicas das cidades (tabela em `AUDIO.md`). Os eventos e pedidos estão em §4.21.

### 4.21 Encontros na estrada e na floresta (pedidos, lutas, achados, presságios)
**O que o jogo antigo fazia** (`legacy/js/road.js`, `roads.js`): a cada N passos um sorteio abria um pop-up com um evento e botões;
missões secundárias eram uma lista de contratos no quadro. O pedido do jogador: eventos no meio do caminho "de forma natural e não
repetitiva", e missões como "encontrar coisas e trazer, ajudar em lutas".
**O que mudou e por quê:**
- **Tudo está no chão, nada é pop-up** (`src/game/encounters.js` puro, `src/scenes/encounters.js` na cena): uma carroça quebrada é uma
  carroça parada na beira, o bando de bandidos está de pé na estrada, o altar é uma pedra que dá para ver de longe. O jogador decide
  se para (tecla de usar / toque) ou passa reto. 15 tipos: carroça quebrada, herbalista, mensageiro, viajante perdido, patrulha,
  gladiador ferido, mercador, fogueira, ruínas, tesouro, animal raro, altar, bando atacando alguém, emboscada, presságio.
- **Não repetitivo por construção**: cada viagem sorteia 4 a 6 encontros com a semente da viagem, no máximo 2 lutas e 2 pedidos,
  ≥5.000 passos entre eles, nunca dois do mesmo tipo seguidos; os 24 últimos encontros vistos (tipo e tipo+terra) pesam contra
  repetir (×0,15 nas 2 últimas viagens, ×0,5 antes). Tipos de dia e de noite (o bando de noite, o mercador de dia). Testado em 60
  viagens: todos os 15 tipos aparecem, nenhum passa de 70% das viagens.
- **Pedidos com começo, meio e fim no mapa**: buscar a roda que caiu lá atrás, colher 3 ervas adiante, levar a carta até o portão (um
  ladrão pode tentar tomá-la: lutar, entregar ou contornar), escoltar o viajante perdido (ele segue atrás; um bando pode emboscar),
  caçar o procurado da patrulha (paga 1,8×), salvar o ferido (com poção ou ouro, e ele luta do seu lado na próxima luta, batendo a cada
  2 turnos). Os pedidos aparecem no mapa e no painel "Pedidos"; o pagamento sai no portão ("Pedidos cumpridos").
- **Lutas que dá para ver e evitar**: o bando fica parado na estrada e só grita quando o herói chega perto andando; vindo por trás
  sem correr, ele não percebe, e "Atacar de surpresa" começa a luta com o inimigo exposto (emboscada). Correr para longe faz o bando
  desistir e voltar ao lugar. Ajudar quem está sendo atacado conta como defesa.
- **Presságios** do altar: uma bênção que dura a próxima luta (barreira, golpe, ouro extra), com faixa e brilho.
- **Floresta**: um encontro do dia em cada visita à mata (o mesmo durante o dia todo, muda a cada dia; um pedido aceito fica até
  terminar), com cogumelos no lugar das ervas.
- **Guia**: página "Encontros" (na estrada, pedidos, lutas, achados e paradas, presságios).
- **Testes**: 62 verificações em `tests/verify.js` (determinismo, espaçamento, variedade em 60 viagens, cada pedido do começo ao fim,
  regras na luta de verdade, saves antigos e lixo); passeio no navegador por cada pedido (18/18).
- **Substitutos honestos**: os sons são reaproveitados (tabela em `AUDIO.md`); os inimigos da estrada são humanoides (sem feras);
  montaria fica para a próxima rodada.

### 4.22 Save à prova de perda
**O caso**: um jogador perdeu o herói (o slot voltou "vazio", sem "danificado") depois de o jogo travar na praça. O save ficava só no
`localStorage`, que no GitHub Pages é dividido por todos os projetos do mesmo endereço (`kauadiasr-lang.github.io`) e pode ser apagado
pelo navegador (janela anônima, "apagar dados ao fechar", limpeza de dados do site).
**O que mudou** (`src/core/save.js`, `src/scenes/title.js`):
- **Duas casas para cada save**: `localStorage` e IndexedDB. Ao abrir, vale a cópia válida mais nova das quatro (principal e backup de
  cada casa); se o herói veio só da cópia durável, o título avisa "recuperado". Se o `localStorage` enche, grava só no IndexedDB e
  avisa uma vez; se as duas falham, avisa com o que fazer.
- **Cópia em arquivo**: "Baixar" em cada herói de "Seus heróis" e "Importar cópia" no rodapé (o arquivo é validado como um save).
- **Nada é jogado fora**: gravar por cima de um save que não abre guarda o texto dele em `.rescue`; "Novo herói aqui" num slot
  danificado pede confirmação.
- **Mais momentos de gravar**: ao trocar de aba ou fechar, também na estrada e na floresta (antes só na praça).
- **Aviso de navegador que não guarda**: se o armazenamento está bloqueado, "Seus heróis" diz isso e aponta a cópia em arquivo.
- **Limite honesto**: se o navegador apaga TODOS os dados do site (as duas casas juntas), só a cópia em arquivo salva o herói.

### 4.23 Vida entre lutas, fadiga e onde dormir
**Pedidos**: "Ele tá regenerando a vida a toda luta, tornando poções de vida e dormir desnecessários, os pontos de fadiga por
derrota" e "Volta com o sistema de fadiga antigo também, se morrer aumenta um nível de fadiga em até 3 níveis e diminui tua força,
tem como dormir na taverna ou na rua, mas na rua tu pode ser roubado".
**Do antigo, fica**: a vida no herói entre lutas; +1 nível de fadiga por derrota, até 3, e −8% de dano e de esquiva por nível;
dormir pago ou de graça com risco; 3 noites seguidas sem dormir = +1 nível.
**O que muda e por quê** (`src/game/vitals.js`, puro):
- **Vida como fração** (`hero.hpf`): trocar de armadura não cura nem fere. Fora da luta volta 3%/h (viajar cura um pouco); as
  2 horas da própria luta não contam. Poção de vida também na Bolsa, fora da luta.
- **Derrota**: sai carregado com 20% e +1 de fadiga. Desistir não cansa e guarda a vida. Provas (sem penalidade) não ferem.
- **Quarto da taverna**: vida cheia, fadiga zero, Descansado; custa o de sempre (10 + 3/nível) **+15 por nível de fadiga** (o
  curandeiro do antigo, que cobrava 30 por nível, embutido na cama).
- **Beco (dormir na rua)**: lugar novo no fim da praça. Noite tranquila: +30% de vida e a fadiga some. **O risco cai no ouro
  carregado**, não em quem já está mal: a chance de ladrão vai de 22% (bolsa quase vazia) a 45% (bolsa pesada, relativa ao nível)
  e ele leva 25–40% do ouro da bolsa; a noite rende só +10% e a fadiga fica. O banco não é tocado: guardar antes é a jogada.
  No antigo, quem estava sem ouro era expulso com fadiga 3 e perdia peças — a espiral de derrota que este desenho evita.
  O sorteio usa a semente do dia (recarregar não muda a noite).
- **Fogueira da estrada** conta como noite: +25% e −1 de fadiga.
- **Onde aparece**: barra de vida e selo de fadiga (ícone + 3 pontos, forma e cor) no topo da praça, estrada e floresta; selo
  na placa da luta; aviso na arena antes de lutar ferido (<35%) ou cansado; tela de resultado com a barra drenando da vida de
  entrada à de saída e a dica "você entrou com X%"; ficha com vida atual e fadiga.
**Medido** (`node tests/bots.js --runs 6`, antes → depois, campanhas terminadas): hábil Colosso 100→100%, Dança 100→100%,
Muralha 83→100%, Predador 17→17%; médio 83→100%, 100→100%, 83→83%, 0→0%; descuidado 0→0%, Dança 100→33%, Muralha 50→83%,
Predador 0→0%. As campanhas levam mais lutas (Dança hábil 223→319) porque cama e poção agora contam. Os bots descansam como um
jogador: quarto antes de rival se tiver ouro, beco (guardando o ouro no banco) se não tiver; o descuidado só quando a barra
passa de 60% para baixo.

### 4.24 Banco
**Do antigo**: ouro guardado longe de ladrão e da multa de derrota (fica); 2% de juros compostos por amanhecer sem teto, que
virava ouro infinito clicando em dormir (o antigo remendou com uma trava de 20 s de relógio real); depósito de peças sem limite.
**O que muda** (`src/game/bank.js`, puro; `src/ui/rest.js`):
- **Juros simples de 1% sobre o menor saldo do dia**: o depósito de hoje rende amanhã; guardar à noite e sacar de manhã não rende.
- **Teto por dia = 60% do preço do quarto**: dormir só para render sempre custa mais do que rende; o dia que passa jogando paga.
- **Uma conta em todas as cidades**, extrato das 10 últimas movimentações, "amanhã +X" (e "depois, +Y por dia" logo após guardar).
- **Cofre de 30 peças** (a bolsa tem 60); encantamentos e runas ficam na peça guardada.
- **Prédio novo** no fim de cada praça, depois do Quadro de Contratos: colunas, janelas gradeadas, sacos de moedas, placa de moeda;
  um banqueiro por cidade com o jeito do povo. O ouro do banco fica fora da multa de derrota (5% do ouro da bolsa) e do ladrão do beco.

### 4.25 Fundos das cidades
**Antes**: a mesma serra genérica com casinhas ao longe atrás das quatro praças; a cidade da costa sem praia, e nenhuma com muralha.
**O que muda** (`src/render/plaza.js`, `paintFar` + `paintWall`, tudo desenhado por código no traço chapado dos prédios):
- **Duas camadas com paralaxe**: o longe (0,3) e a muralha (0,55). A muralha leva uma névoa da cor do céu (30%) e o longe 20%, para as torres
  não parecerem coladas nas fachadas.
- **Porto Helênico**: mar em faixas até o horizonte, ilhas, barcos, um cabo com casas brancas de cúpula azul e farol; praia com areia molhada,
  espuma, barcos na areia e postes de rede; muralha de mármore com ameias, torres de telhado de terracota, flâmula e estandarte.
- **Gorkhal**: vulcão com lava, brilho na cratera e fumaça; fortes nos picos; muralha de pedra bruta com paliçada de troncos (sem frestas),
  caveiras e torres de vigia sobre estacas com chifres, estandarte, presa e braseiro.
- **Sylvaneth**: colinas, quatro árvores gigantes com casas nas copas e pontes de corda; cerca viva, arcos com trepadeira e torres-agulha.
- **Kharzum**: picos nevados e um maciço com fachada esculpida (porta, duas estátuas de anão, janelas acesas, chaminés); muralha alta de
  blocos com faixa de runas e torres de coroa escalonada com braseiros.
- **À noite**: janelas, farol, braseiros e lanternas do fundo acendem (brilho aditivo, com tremor nas chamas).
- **Custo**: as camadas são pintadas uma vez por tamanho de tela. O longe é cortado onde a muralha começa e a muralha é carimbada como faixa +
  retângulos das torres (antes eram camadas enormes quase vazias). Celular simulado (844×390, 3×, CPU 4×), mediana do quadro:
  Porto 50 → 50,1 / 33,4 ms, Kharzum 33,4 → 33,3 / 33,4 ms (duas medições). O pior quadro subiu (100 → 167/183 ms no Porto): é a pintura
  única das camadas ao entrar na praça (11,6 → 12,9–25,8 ms).

### 4.26 Nome e sexo combinando; presas de vampiro
- **Problema**: o quadro de duelos sorteava o sexo à parte do nome ("Petra" de barba, "Hektor" com corpo de mulher); os apelidos e os textos
  da estrada eram só masculinos ("Helena o Manco", "Ele puxa a lâmina"); a praça adivinhava o sexo pelo "a" no fim da primeira palavra, e
  "Vigia Ruk", "Vigia Dolgrim" e "Sentinela Faelar" saíam mulheres.
- **Agora**: o sexo sai primeiro e o nome vem da lista desse sexo (`D.duelNames.m/f`, nomes de cultura `{ m, f }`); apelidos, títulos e
  textos com "|" têm as duas formas (`D.forSex`, ex.: "o Manco|a Manca", "Salteador da Costa|Salteadora da Costa"); todo morador tem
  `look.sex` no dado; na criação, o nome sorteado acompanha a troca de corpo (o nome digitado fica). `tests/verify.js` confere 40 dias de
  duelos e 30 viagens.
- **Presas**: o jogo antigo dava presas ao vampiro; o novo só tinha a pele pálida e os olhos de brasa. Agora duas presas brancas ficam no lábio
  de cima de cada expressão desenhada (bravo, medo, dor, tonto, nos dois corpos), nos vampiros da noite e em quem tem Sangue Antigo.

### 4.27 Cópia do herói em arquivo
- **Já existia** no título (Carregar → Seus heróis): "Baixar" por slot e "Importar cópia". Faltava o que faz alguém usar: estava escondido
  longe do jogo, sem lembrete, e importar com os 3 slots cheios sempre caía no slot 3.
- **Agora**: botão "Baixar cópia (quando)" no menu de pausa da praça, da estrada e da floresta (salva antes e baixa
  `arena-<nome>-<data>.json`); a data da última cópia fica nas duas casas do save (`aob2.copy.<slot>`); um lembrete por sessão, do dia 3
  em diante, se nunca houve cópia ou ela tem mais de 7 dias; importar com os slots cheios pergunta qual herói o arquivo substitui
  (com confirmação). Página "Seu herói fica guardado" no guia. `tests/verify.js` confere a idade da cópia (nunca / hoje / ontem / há N dias).

### 4.28 Troca de terra na estrada
- **Problema** (usuário): "a transição entre biomas e os fundos da transição mudam muito bruscamente". Cada camada do fundo desbotava
  inteira de uma terra para a outra conforme a câmera andava; o longe (paralaxe 0,12) quase não se mexe, então o mar virava morro no mesmo
  lugar, como uma foto trocando, e o que só a terra velha tinha (o mar, os picos da serra) sumia de uma vez no fim.
- **Agora**: a divisa é um ponto preso em cada camada e anda com ela. A terra nova aparece primeiro no horizonte, lá na frente, e vai tomando
  a tela; a velha fica para trás. Rampa de cada camada (unidades do mundo): longe 7000, meio 4000, chão 4000, mato da frente 3000; as
  coisas da beira se misturam por ±3600. Na 1ª metade da rampa a nova entra por cima; na 2ª a velha sai por baixo (sem céu aparecendo entre
  as duas e sem corte reto nos picos). Faixas de 8 px de tela, sem máscara nem tela extra. O céu mistura numa janela larga (±7000) e a cor da
  noite acompanha o céu (antes pulava na divisa).
- **Desempenho**: as camadas do longe e do meio agora são desenhadas só da primeira linha com desenho para baixo (`contentTop`, lida uma vez
  por peça, uma linha de pixels a cada 4, de cima até achar desenho); antes pintavam também o céu transparente acima dos morros. Celular simulado (844×390, dpr 3, CPU 4×), andando pela
  divisa Costa → Campos: antes quadro mediano 117–133 ms e pior 167–183 ms; agora mediano 67–117 ms e pior 100–233 ms (rodadas com muito
  ruído; ~235 chamadas de desenho por quadro contra ~45). A estrada continua sendo a cena mais pesada no celular simulado.

### 4.29 Avisos de primeira vez
- **Pedido** (usuário, ideia 43): "avisos na primeira vez". Antes eram quatro dicas soltas pelo código (andar, entrar, alcance e golpe
  carregado), e duas ao mesmo tempo se perdiam: a segunda apagava a primeira, que já estava marcada como vista.
- **Uma tabela** (`src/data/tips.js`, `D.firstTips`, 24 avisos): praça (andar, entrar/conversar, pontos de atributo, vida baixa,
  cansaço, noite com vampiros, portão, beco, banco, chegada em cada cidade com o que só ela tem), estrada (o caminho, encontro na beira,
  bando à frente, noite), floresta, luta (alcance, golpe carregado, rival exposto, recurso do estilo no máximo, poção com vida baixa) e
  peça nova na bolsa. Cada aviso aparece no momento em que a coisa aparece pela primeira vez, não tudo no começo.
- **Fila** (`AoB.Tips` em `src/ui/result.js`): um por vez; espera painel aberto, troca de cena e balão de fala. O que foi pedido numa
  cena e não chegou a aparecer não é marcado e volta na próxima vez. Avisos urgentes (`now`: encontro, bando, golpe carregado, exposto,
  poção) furam a fila e encurtam o da tela, que fica pelo menos 2,5 s; o geral cortado volta depois do urgente (e volta a valer se a
  cena trocar antes).
- **Sai quando se faz**: `Tips.done(id)` tira o aviso quando o jogador anda, entra, abre a Ficha, avança ou recua, guarda, abre os
  itens, usa o encontro ou desafia o vampiro. Também há "Entendi" e, quando existe página, "Guia", que abre a página certa.
- **Tempo** pelo tamanho do texto (7 a 15 s), e o relógio para com painel aberto ou aba escondida (o aviso some por baixo do painel e
  volta).
- **Teclas de verdade**: `{right}`, `{interact}` etc. viram keycap com a tecla ligada (segue o remapeamento). No controle saem os nomes
  impressos (←, →, LB, A, X…; antes o direcional saía "B14" e Correr vazio). No toque, um texto próprio, sem tecla nenhuma.
- **De carona**: no celular, a luta mostrava o direcional e os botões Usar/Correr por cima de Recuar e Render. O jogo marcava
  `data-layout="none"`, mas nenhuma regra de estilo lia a marca.
- **Testes**: `verify.js` seção "avisos primeira vez" (12: tecla existe, nenhuma tecla no toque, ícone e página do guia existem, todo
  aviso é chamado, curto). No navegador, de um perfil vazio, em 1280×720 e 844×390 (toque): cada aviso mostrado uma vez, nenhum repetido
  ao pedir de novo; a fila espera o painel (relógio parado); "Guia" abre Estrada; a Ficha cumpre o de pontos; o urgente fura a fila.

### 4.30 Revisão das mecânicas, parte 1: combate
- **Pedido** (usuário): "revisão melhorando todas as mecânicas pra um patamar muito melhor e funcional, sem as deixar complexas
  demais". Primeiro a medição (bots, rastros de campanha, golpe a golpe), depois o conserto por gravidade. Quase tudo é ajuste ou
  conserto; a única ação nova é o Empurrão, e ela não ganha botão próprio.
- **🔴 Golpe que matava de uma vez.** O pesado do Eldrin chegava a 169% da vida do herói e o do Ragnar a 117%; Isolde, Nyx e Zara
  passavam de 59%. Agora **nenhum golpe tira mais de 40% da vida máxima** (`Game.HIT_CAP`). O teto entra antes da guarda, então
  guardar ainda corta pela metade (≤20%). Com o teto depois da guarda, guardar o pesado do Valerius salvava 39 de vida em 588.
  Sangramento e queimadura ficam de fora.
- **🔴 A Dança começava com a arma errada.** A origem humana dava espada (Força) e o estilo põe os pontos em Agilidade. Agora a arma
  da origem só fica se usa o atributo da arma principal do estilo; a Dança começa com a adaga em toda origem (`Game.startKit`).
  Paridade do bot médio no nível 4: 4% → 50%; do hábil: 33% → 79%.
- **🔴 Habilidade "da arma" colada saía no ar.** Golpe Forte, Tiro Preciso, Finta e Corte Fundo eram aceitos colados e erravam o
  turno inteiro para quem usa arco ou lança. Agora valem como o golpe comum colado (0,7× e −10 de precisão). Predador hábil, antes
  da recalibragem: Baldur 21% → 100%, Zara 0% → 96%, Titã 8% → 92%.
- **🟠 Duelo com IA que não combina com a arma.** Martelo "caçador" quase não andava; agora caçador só com arco e mago só com cajado
  (os outros viram tático e cauteloso), sem sorteio novo: o resto do duelo do dia fica igual.
- **🟠 Vaivém de aviso e recuo.** Depois de errar um pesado no ar, o rival luta normal por 2 turnos antes de avisar outro. Muralha ×
  Orgrim: 46 → 26 turnos; Muralha × Titã 51 → 31; Colosso × Titã 55 → 24.
- **🟠 Rivais esponja.** Recalibrados (`tests/tune.js`) contra o bot médio, com teto de turnos do bot hábil (20; 24 para quem tem
  fase). Luta longa demais: a vida desce e o dano sobe, partindo sempre da personalidade desenhada (`SHAPE`: tanque, canhão de
  vidro), com piso. A primeira versão inclinava em cima do valor do arquivo e cada rodada inclinava de novo: o Baldur (tanque,
  vida÷dano 1,20) tinha virado 0,33. Todos os rivais ficaram a até 3 pontos da meta.
- **🟡 Arqueiro preso na borda → Empurrão.** Encostado na borda e colado no rival, o botão Recuar vira **Empurrar** (ícone e dica
  trocam juntos): o rival volta 3 casas e pisa nas armadilhas de quem empurrou. **Uma vez por luta.** Com recarga de 3 turnos, rivais
  de lança, cajado e arco empurravam a Muralha cerca de 5 vezes por luta e ela perdia quase todas (5 de 31 lutas no equipamento
  inicial); com um empurrão só, 45 de 52, o mesmo de antes de ele existir. Pé firme (Ancorado) não sai do lugar. A pose é a de
  guarda (escudo/braços à frente), por isso o nome é empurrão e não chute; o som reaproveita `guard` + `whiff`. Aviso de primeira
  vez `combat_shove` e entrada no Guia (Combate).
- **Bots** (comportamento de pessoa, não do jogo): depois de 2 derrotas nos últimos 3 duelos, treinam no Fácil; no nível máximo não
  treinam mais (o médio ficava 700 duelos no Imperador com 28 mil de ouro).
- **Campanha, mesmos bots** (`node tests/bots.js`, 6 sementes; campanha / lutas / turnos médios / derrotas):

  | bot · estilo | antes | depois |
  |---|---|---|
  | hábil · Colosso | 100% / 125 / 21,3 / 13 | 100% / 138 / 16,7 / 24 |
  | hábil · Dança | 100% / 248 / 16,1 / 118 | 100% / 144 / 15,5 / 37 |
  | hábil · Muralha | 100% / 195 / 29,7 / 66 | 100% / 268 / 22,9 / 121 |
  | hábil · Predador | 100% / 213 / 18,7 / 79 | 100% / 134 / 13,2 / 20 |
  | médio · Colosso | 100% / 160 / 13,4 / 40 | 100% / 197 / 12,5 / 68 |
  | médio · Dança | 100% / 361 / 11,8 / 214 | 100% / 246 / 11,3 / 120 |
  | médio · Muralha | 100% / 218 / 20,1 / 84 | 100% / 279 / 16,7 / 132 |
  | médio · Predador | **0%** / 900 / 12,0 / 735 | 100% / 249 / 11,2 / 108 |
  | descuidado (C/D/M/P) | 50 / 0 / 33 / 0% | 0 / 67 / 0 / 67% |

  O bot médio de todos os estilos agora termina, e as lutas ficaram mais curtas. A distância entre o estilo mais fácil e o mais
  difícil caiu de 160–900 lutas para 197–279. A Muralha ficou um pouco mais difícil: os rivais foram calibrados contra a média dos
  4 estilos, e Dança e Predador subiram.
- **Testes**: `verify.js` seção "revisao do combate" (18: teto com rival de dano ×40, teto antes da guarda, habilidade colada sem
  erro no ar e ilegal fora do alcance máximo, Empurrão na borda / longe da borda / a 3 casas / uma vez por luta / pé firme /
  armadilha, respiro da IA depois do pesado no ar e volta 3 turnos depois, adaga da Dança, arma das outras origens, IA de duelo ×
  arma em 450 duelos, lutas de rival ≤ 28 turnos). Cada regra quebrada de propósito faz o teste dela falhar. No navegador (1280×720
  e 844×390): a Muralha recua até a borda, o botão vira Empurrar, o rival desliza 3 casas com "Empurrão!", e o botão volta a
  Recuar (travado, "Sem espaço atrás de você"); 0 erros.
- **Fica para a parte 2**: poções sem limite por luta (18 poções davam +6 a +30 pontos de vitória); ouro sobrando no fim do jogo;
  confrontos que o bot médio quase nunca vence (Predador × Eldrin 4%, Muralha × Mithras 4%, Predador × Titã 13%, Colosso ×
  Valerius 13%); o descuidado que não se recupera.

### 4.31 Revisão das mecânicas, parte 2A: poções e habilidades gastam o turno, rival com poções
- **Pedido** (usuário): "O inimigo deve poder usar poções e habilidades, isso gasta um turno, igualmente para o player". Ideias 1 a
  5 da lista de 17 (as outras vêm nas partes B, C e D).
- **Poção, item e habilidade encerram o turno, para os dois.** "Age de novo!" (Agilidade) só sai depois de golpe, arremesso,
  movimento, guarda ou segurar (`ENDS_TURN` em `combat.js`). Antes qualquer ação podia ganhar a segunda, e beber e bater no mesmo
  turno acontecia. Teste: com Agilidade 999 e 30% de chance, em 40 sementes, 0 "Age de novo" depois de poção ou habilidade e 5 a
  22 depois do golpe comum.
- **Lampejo gasta o turno.** Era a única ação livre (`freeAct`, agora removida do motor). Em troca, quem aparece fica com
  **Evasão** até o próximo turno dele: o rival não castiga o pouso. (A proposta era +1 casa de salto; de longe o Lampejo já aparece
  colado, então a casa a mais não mudava nada.) Descrição, Guia e dica "Lampejo + golpe pesado" reescritos.
- **Rival com bolsa** (`Game.foeBag`). Rivais da escada levam poções de vida pela liga; duelos rápidos: Fácil 0, Normal 1,
  Difícil 2. Mago (rival ou duelo difícil) leva um Tônico de Mana. Floresta, estrada, vampiros e provas não levam nada (a não ser
  que o dado traga `bag`).

  | liga | proposta | ficou | por quê |
  |---|---|---|---|
  | Bronze | 1 pequena | 1 pequena | |
  | Ferro | 2 pequenas | 1 pequena | |
  | Aço | 2 médias | 2 pequenas | |
  | Mithril | 3 médias | 2 médias | |
  | Lendária | 3 grandes | 2 médias | a poção cura uma fração da vida MÁXIMA: a grande do Titã curava 873 e a luta do bot hábil ia a 47 turnos |

  O Baldur tem bolsa própria (2 pequenas): ele já recupera vida a cada golpe, e com 2 médias o bot hábil levava 36 turnos.
- **A IA bebe pela personalidade**: abaixo de 22% de vida o bruto, 30% o duelista, 32% o caçador, 35% o mago, 38% o tático, 45% o
  cauteloso; mais urgente quanto mais perto de cair, prefere a poção que não desperdiça cura e vale menos com um pesado do herói
  carregado. Teste: com 15% de vida bebe em 24+ de 30 sementes, com a vida cheia nunca; a 35% o cauteloso bebe e o bruto não.
- **Até 3 poções de vida por luta, para os dois** (`Game.HEAL_CAP`). A 4ª fica travada com o motivo e o motor recusa mesmo pedida
  direto. Antes, 18 poções davam de 6 a 30 pontos a mais de vitória.
- **Espólio**: vencendo, a maior poção de vida que o rival não bebeu vai para a sua bolsa (até 9 por tipo), com cartão no resultado
  e o tilintar do vidro. Vencer rápido rende mais.
- **Na tela**: bolinhas verdes no nome dos dois lados, uma por gole possível; apagam com um pulo quando alguém bebe, com dica
  (tooltip). Aviso de primeira vez quando o rival bebe (`combat_foe_potion`). O painel de Itens mostra "Poções de vida nesta luta:
  N de 3". O cartão do rival na escada e o dos duelos mostram "N poções" (dica com o tipo e quanto cura). Guia: entradas Itens e
  Age de novo. Sons reaproveitados (AUDIO.md).
- **Efeito colateral medido e corrigido: vaivém de pesados.** Com o rival bebendo, o Titã (só tem pesados) avisava um a cada 2
  turnos e o herói, encostado, guardava metade da luta: 35 turnos mesmo calibrado. Agora **pesado aparado pela guarda conta como
  lido**, igual ao pesado no ar: a IA luta normal por 2 turnos antes de avisar outro. Titã: 35 → 22 turnos (bot hábil, mesmos
  valores).
- **Calibragem**: o tuner agora testa as inclinações em ordem (1; 0,93; … 0,72) e fica com a primeira que cabe no teto (ou a mais
  curta). Antes parava na primeira que não encurtava meio turno, e o ruído de uma rodada deixou o Titã sem inclinação. O piso
  ficou em 0,72: com 0,6 o Valerius virou canhão de vidro (vida 0,63, dano 1,6) e a Muralha hábil de uma semente perdeu 568 vezes
  seguidas.
- **Bot** (comportamento de pessoa): no nível máximo, sem poções e sem ouro para 3 grandes, duela para juntar. Antes ele perdia
  para o Imperador 600 vezes, pagando estalagem e 5% de ouro por derrota, e ficava com 0 de ouro e a bolsa vazia para sempre.
- **Campanha, mesmos bots** (`node tests/bots.js`, 6 sementes; campanha / lutas / turnos médios / derrotas):

  | bot · estilo | antes | depois |
  |---|---|---|
  | hábil · Colosso | 100% / 138 / 16,7 / 24 | 100% / 139 / 18,4 / 25 |
  | hábil · Dança | 100% / 144 / 15,5 / 37 | 100% / 251 / 17,3 / 121 |
  | hábil · Muralha | 100% / 268 / 22,9 / 121 | 100% / 354 / 32,7 / 190 |
  | hábil · Predador | 100% / 134 / 13,2 / 20 | 100% / 223 / 20,4 / 90 |
  | médio · Colosso | 100% / 197 / 12,5 / 68 | 100% / 212 / 14,2 / 80 |
  | médio · Dança | 100% / 246 / 11,3 / 120 | 100% / 283 / 14,0 / 149 |
  | médio · Muralha | 100% / 279 / 16,7 / 132 | 100% / 310 / 17,2 / 153 |
  | médio · Predador | 100% / 249 / 11,2 / 108 | 100% / 351 / 14,8 / 184 |
  | descuidado (C/D/M/P) | 0 / 67 / 0 / 67% | 67 / 17 / 0 / 0% |

  Todos os bots hábeis e médios terminam. As lutas ficaram 1 a 3 turnos mais longas (cada gole é um turno sem golpe) e a campanha
  ficou mais difícil: mais derrotas e mais lutas, o que vai na direção da parte C (arena mais lenta). A Muralha hábil ficou com
  lutas de 33 turnos em média: tanque contra rival que agora também cura.
- **Testes**: `verify.js` seção "pocoes e turno" (12: bolsas por liga, mago com mana, duelos 0/1/2, floresta sem poção, limite de 3
  com motivo e recusa no motor, "Age de novo" nunca depois de poção/habilidade e ~30% depois de golpe, IA bebe na hora e nunca
  cheia, cauteloso × bruto, espólio) e o teste do Lampejo agora exige turno gasto e Evasão. Lutas de rival: teto do teste de 28 → 34
  turnos (o pior é o Baldur: Colosso 25, Dança 24, Predador 29, Muralha 53; Muralha × Baldur já dava 46 antes). Total 1094 ok.
  Caminhada completa (`walk.mjs`, 4 resoluções) sem erro. No navegador (1280×720 e 844×390): o rival a 12% bebe, o nome da poção
  sobe sobre ele, uma bolinha apaga (2 → 1), o painel de Itens mostra "3 de 3", os cartões mostram "1 poção" / "2 poções"; 0 erros.
- **Fica em aberto**: Muralha × Baldur (53 turnos) e Predador × Baldur (15% do hábil); Nyx vence mais o bot médio (58%) que o hábil
  (40%), como já acontecia antes (64% × 71%); o descuidado que não se recupera.

### 4.32 Revisão das mecânicas, parte 2B: experiência fora da arena
- **Pedido** (usuário): "a arena deve ser mais devagar de upar nela [...] mas devem existir mais formas secundárias de upar".
  Ideias 12 a 16 da lista de 17. A parte C (arena mais lenta, limite diário só na liga) vem depois e recalibra tudo com os bots
  que já usam estas fontes.
- **Regras puras em `src/game/side.js`**, tela em `src/ui/side.js`, estado no save em `state.side` (saneado; saves de antes chegam
  sem e funcionam). Experiência sempre como fração de **um nível** (`xpToNext` do nível atual), para valer o mesmo no nível 3 e
  no 28. Ouro sempre como múltiplo do **ouro de um duelo Normal do mesmo nível** (`Game.duelGoldAt`): em linha reta (40 + 14 por
  nível, a primeira versão), o treino saía de graça no nível 25 e o bico não pagava nada.

| Fonte | Onde | Limite | Custo | Experiência | Ouro |
|---|---|---|---|---|---|
| Treino com o mestre | Mestre de Estilos, aba Treino | 1 por dia | 1,5 duelo de ouro e 6 horas | 30% de um nível | — |
| Bicos (minijogo) | Quadro da Cidade, aba Bicos | 2 por dia, 6h às 20h | 3 horas | 2% de um nível por acerto (5 tentativas) | 0,2 duelo por acerto |
| Cartaz de procurado | Quadro, aba Procurado; luta no Beco depois das 20h | 1 por semana em cada cidade | a luta (nível +2) | 50% de um nível + a luta | 2,5 duelos + a luta |
| Torneio da semana | Arena, aba Torneio | 1 por semana | inscrição de 0,5 duelo | 80% de um nível no fim + as 3 lutas | 4 duelos + as lutas |
| Descobertas | estrada, caravana, floresta | 1 vez cada | — | cidade 50%, terra da estrada 20%, floresta 30% | — |

- **Bico**: um minijogo de ritmo, o mesmo em toda cidade com o ofício e os sons de lá (amarrar carga no Porto, quebrar pedra em
  Gorkhal, encordoar arcos em Sylvaneth, malhar na forja em Kharzum). Parar o ponteiro na faixa dourada (com colchetes: forma, não
  só cor); a faixa encolhe e o ponteiro acelera a cada tentativa; semente do dia (recarregar não muda). Modo assistido: faixa 50%
  mais larga. Paga por acerto; zero acerto gasta as horas e não paga.
- **Cartaz**: o retrato do procurado é o mesmo boneco da luta, pintado uma vez no cartaz (só cabeça e ombros). O nível fica o do
  dia em que aceitou. O nome nunca é o do herói (no teste o cartaz saiu com o nome do próprio jogador; o sorteio agora evita).
- **Torneio**: a vida não volta entre as lutas (as poções valem); perder ou voltar à praça no meio tira do torneio sem multa nem
  fadiga (a inscrição fica). A semana que vira no meio não apaga o torneio em andamento. A tela de resultado troca "Voltar à praça"
  por "Próxima luta" / "Sair do torneio".
- **Quadro de Contratos** virou **Quadro da Cidade** (contratos, procurado, bicos). Textos antigos do Guia que ainda falavam em
  "Quadro de Duelos" corrigidos. Página nova no Guia: "Fora da arena", com a lista de descobertas (as que faltam aparecem como ???).
- **Testes** (`verify.js`, seção "fora da arena", 42 verificações): treino (custo, horas, 1 por dia, recusa sem ouro e no nível
  máximo); bicos (rodadas mais difíceis, semente estável, acerto na faixa, pagamento, 3º do dia e noite recusados, todo ofício com
  ícone); descobertas (uma vez, origem não paga, save antigo não paga cidades já vistas); cartaz (nível +2, um por cidade, beco só
  de noite e só aceito, recompensa uma vez, semana nova); torneio (níveis 0/+1/+2, inscrição uma vez, vida que não volta, prêmio uma
  vez, derrota sem multa, sair no meio, virada de semana); save (vai e volta, lixo cai, save antigo sem o campo).
- **Bots** (`tests/bots.js --side`): antes de cada duelo de treino o bot usa o mestre se sobra ouro, faz os bicos do dia (acertos:
  hábil 4–5, médio 2–4, descuidado 0–2), caça o procurado da semana de noite e entra no torneio com a vida cheia (o descuidado não
  arrisca cartaz nem torneio). 6 sementes, sem → com:

| bot · estilo | lutas | dias | fora da arena (parte da experiência) |
|---|---|---|---|
| hábil Colosso | 139 → 75 | 122 → 77 | 57% (treino 13, bicos 4, cartaz 19, torneio 20) |
| hábil Dança | 251 → 107 | 380 → 162 | 54% |
| hábil Muralha | 354 → 162 | 534 → 280 | 58% |
| hábil Predador | 223 → 135 | 195 → 146 | 66% |
| médio Colosso | 212 → 121 | 262 → 162 | 58% |
| médio Dança | 283 → 198 | 454 → 359 | 59% |
| médio Muralha | 310 → 185 | 485 → 327 | 59% |
| médio Predador | 351 → 210 | 491 → 335 | 64% |
| descuidado C/D/M/P (campanha) | 67/17/0/0% → 100/100/50/17% | | 37–64% (quase tudo treino e bicos) |

- **Em aberto (parte C)**: com a arena ainda rápida, as fontes novas já respondem por mais da metade da experiência dos bots, e o
  cartaz é a maior (os bots ficam numa cidade só: quem viaja pega até 4 por semana). A parte C desacelera a arena (limite de lutas
  da liga por dia, duelo rápido sem limite mas pagando menos, teto por liga) e recalibra os valores desta tabela juntos, com estes
  mesmos bots.

### 4.33 Menus com o material do lugar (temas dos painéis)
- **Pedido** (usuário): "Faça uma melhora das cores estilos e formatos dos menus para fazer sentido com o que está sendo
  acessado, esse mesmo estilo sempre cansa os olhos". Antes, todo painel usava a mesma moldura marrom e bronze.
- **Como funciona.** `UI.open` põe `data-theme` no `.modal` (tabela `UI.THEME_OF` por id do painel; `d.theme` manda, e a
  Ferraria, a Armaria e o Mercado Arcano passam o tipo da loja). As regras de base em `css/style.css` leem variáveis `--pn-*`
  com o valor antigo de reserva, então painel sem tema (pausa, slots, créditos, resultado) fica igual. `css/themes.css`
  define as variáveis e a forma de cada tema. Uma pergunta aberta por cima ("Vender item raro?") herda o tema de baixo.
- **O que não muda**: tamanhos, espaçamentos, a ordem das coisas e o botão principal (dourado em todo lugar, para o olho achar
  a ação). Só cor, textura, forma da moldura, enfeites dos cantos, letra do título e o som de abrir.

| Tema | Painéis | Material | Forma e enfeite | Som de abrir |
|---|---|---|---|---|
| tavern | Taverna | madeira escura em tábuas, luz de vela no alto, âmbar | título numa viga de madeira; tachas de latão; cartões com moldura de madeira | `door_open` |
| board | Quadro da Cidade, bicos | cortiça numa moldura de madeira | percevejos vermelhos atravessando a moldura; cada cartão é um papel com percevejo | `shuffle` |
| smith | Ferraria | aço escovado com brasa embaixo, laranja | rebites nos 4 cantos; título em letra de chapa estampada | `forge` |
| armorer | Armaria | aço frio com reflexo, azul-aço | rebites; chapa estampada | `equip` |
| forge | Forja de Kharzum | ferro anão sobre brasa forte | rebites de cobre; chapa estampada | (silenciosa, como antes) |
| arcane | Mercado Arcano | anil com estrelas, violeta | cantos bem redondos; estrelas de 4 pontas; título com brilho | `star` |
| school | Mestre de Estilos | laca carmim e areia do ludus | faixa carmim no título; cantos retos com cantoneira grossa | `swing_light` |
| arena | Arena da cidade | carmim imperial e ouro | moldura dupla dourada; losangos; título com brilho | `drum_deep` |
| bank | Banco | verde de cofre com linhas de livro-caixa, latão | moldura dupla; cantoneiras de latão | `coin` |
| gate | Portão | pedra ao entardecer, azul-céu | topo em arco com pedra-chave | `latch` |
| beco | Beco | noite fria e um lampião | sem enfeite; borda tracejada de muro velho; letra condensada | `step_stone` |
| sprout | Ateliê de Sylvaneth | folha élfica | cantos em folha, assimétricos | (silencioso) |
| grove | coração e espírito da floresta | verde fundo com o brilho do espírito | cantos em folha | `step_grass` |
| sheet | Ficha do herói | couro | costura tracejada | `equip` |
| guide | Guia | livro | lombada à esquerda, borda de páginas à direita | `shuffle` |
| camp | encontros da estrada | lona de acampamento | cantos tracejados de corda | `step_dirt` |

- **Contraste** (`verify.js`, seção "temas"): título, destaque, sobretítulo, texto e texto apagado com 4,5:1 ou mais em todo
  tema, medidos contra o chão mais claro do tema já com o brilho do topo somado (o menor ficou 4,9). Na primeira versão o
  texto apagado ficava em 4,1 na Taverna e o sobretítulo em 3,4: o brilho foi reduzido e as cores clareadas até passar.
- **Fotos** (1280x720 e 844x390): 14 painéis, antes e depois; nenhum painel sai da tela, 0 erros. No celular o percevejo da
  direita encostava no botão de fechar: subiu para cima da borda.
- **Testes**: 6 verificações novas (todo tema pedido existe com todas as cores; contraste; som de cada tema existe no
  manifesto; painel sem tema igual; o CSS está no index.html).

### 4.34 Revisão das mecânicas, parte 2C: arena mais lenta, rivais mais distantes
- **Pedido** (usuário): "a arena deve ser mais devagar de upar nela, a distância da força de um oponente para outro nas ligas deve
  ser maior" e, ao aprovar as ideias 6 a 11, "é importante que os delays para duelo sejam apenas para liga, e não funcionem assim
  para duelos rápidos". Regras puras em `src/game/arena.js`; estado no save em `state.ladder.today` e `state.hero.xpBank`
  (saneados; saves de antes chegam sem e começam do zero).

| Regra | Vale para | Número |
|---|---|---|
| Lutas por dia (ideia 6) | só a escada (rival novo e revanche), qualquer resultado | 3; o dia vira dormindo |
| O público cansa (ideia 8) | só a escada | 1ª 100%, 2ª 70%, 3ª 40% do ouro e da experiência |
| Duelo rápido (ideia 7) | duelos do quadro da arena | sem limite; `quickXp` 0,55 → 0,28 (um quarto de um rival do mesmo nível); ouro igual |
| Teto (ideia 9) | escada + duelos rápidos | até o último nível da liga aberta (6, 12, 18, 24); a barra para em `xpToNext − 1`; o resto vai para `xpBank` e entra quando a liga seguinte abre, até o teto dela. Fora da arena não tem teto |
| Diferença de nível (ideia 10) | só a escada | por nível de diferença, quem está acima ganha e quem está abaixo perde: Bronze 3%, Ferro 5%, Aço 7%, Mithril 9%, Lendária 10% do dano (até 4 níveis) |
| Caveiras (ideia 11) | cartões da escada e dos duelos | 1 parelho/folgado, 2 um acima, 3 dois ou mais; campeão conta +1 nível, duelo rápido −1 (não tem o peso do nível) |

- **Rivais mais distantes.** Níveis novos: 1, 3, 5, 6 · 8, 10, 11, 12 · 14, 16, 17, 18 · 20, 22, 23, 24 · 26, 28, 29, 30 (o primeiro
  de cada liga 2 acima do campeão anterior). Metas do bot médio no nível do rival: ~60% (Marcus 85%, primeira luta; campeões
  ~45%); antes eram de 92% a 38%. `tests/tune.js` recalibrou `hpMul`/`dmgMul` (Baldur com inclinação até 0,62 para a luta caber
  no teto de turnos do `verify.js`) e agora imprime a vitória no nível do rival anterior.
- **Por que a diferença de nível pesa.** Só afastar os níveis não bastou: no fim do jogo um nível é ~3% dos pontos de atributo, e no
  nível do rival anterior o bot médio ainda vencia 45–57% (Baldur, Zara, Morgana, Titã). Medido (bot médio, 4 estilos × 30 lutas):

| | antes da parte C | só níveis novos | níveis novos + diferença de nível |
|---|---|---|---|
| vitória no nível do rival (média) | 61% | 57% | 56% (campeões 38–46%) |
| vitória no nível do rival anterior (média) | ~40% | ~29% | **21%** (Lyra 1%, Eldrin 3% … Nyx 39%, Titã 50%) |

  Os que ficam acima de 30% são os de +1 nível (Vex, Nyx, Titã): a liga tem 6 níveis para 4 rivais, então dois saltos por liga
  são de 1 nível.
- **Fontes de fora recalibradas** (parte B): treino 30% → 22% de um nível, bico 2% → 1,5% por acerto, cartaz 50% → 35%, torneio
  80% → 55%. Os preços não mudaram.
- **Bots** (`tests/bots.js`; antes com 3 sementes, depois com 6). Política nova: quem não é descuidado treina até ficar "Parelho" (nível do rival), o
  descuidado até 2 abaixo; no teto, com `--side`, faz o que há fora da arena e luta; sem, luta direto; sem ouro para poções no
  teto, duela pelo ouro; 3 lutas da liga no dia, dorme.

| bot · estilo | lutas com fontes de fora (antes → depois) | dias | fora da arena | lutas só na arena (antes → depois) |
|---|---|---|---|---|
| hábil Colosso | 70 → 96 | 63 → 69 | 59% | 147 → 263 |
| hábil Dança | 98 → 124 | 144 → 145 | 58% | 232 → 330 |
| hábil Muralha | 160 → 142 | 281 → 171 | 63% | 379 → 638 (2 de 3 terminam) |
| hábil Predador | 156 → 128 | 177 → 105 | 65% | 224 → 340 |
| médio Colosso | 136 → 129 | 191 → 142 | 61% | 208 → 355 |
| médio Dança | 161 → 233 | 278 → 393 | 58% | 237 → 661 (2 de 3 terminam) |
| médio Muralha | 178 → 179 | 309 → 259 | 60% | 308 → 568 |
| médio Predador | 247 → 234 | 393 → 336 | 64% | 344 → 498 |

  Só na arena, a campanha leva 1,5 a 2,8 vezes mais lutas, e o campeão no teto pode travar um estilo que não combina com ele
  (Muralha contra Vex/Mithras, Predador contra Eldrin/Baldur/Titã ficam em 0–10% no nível deles): o teto foi feito para isso, e
  passar do nível da liga é pelas fontes de fora. Com elas, todas as campanhas hábeis e médias terminam. A parte de fora ficou em
  58–65% para os bots, que fazem tudo o que o dia oferece; a meta de "metade" não fecha porque, quanto mais longa a campanha, mais
  dias de treino e bicos ela tem.
- **Tela.** Escada: faixa do dia com 3 marcas (cheia = luta que resta), quanto a próxima paga, teto e experiência guardada quando
  pesam; botões "Lutar"/"Revanche" desligados com o motivo quando o dia acaba (o "Tentar de novo" do resultado também); cartão com
  "nível recomendado", o peso do nível ("ele +6% de dano") e as caveiras (número e cor; a dica diz o número do peso). Duelos
  rápidos: o texto diz que são sem limite e pagam um quarto da experiência; no teto, que ela fica guardada. Resultado: o público
  cansado, a experiência que ficou guardada e o cartão da reserva liberada. Ficha: o teto e a reserva no rótulo da barra de
  experiência (o cabeçalho do celular é uma linha só; com fichas a mais ele rolava de lado, pego pela caminhada). Luta: o título do rival diz o peso do nível. Guia: página nova "Arena e ligas". Avisos de primeira vez: `league` (ao abrir
  a arena) e `arena_cap` (primeira experiência guardada). Nenhum som novo.
- **Testes** (`verify.js`, seção "arena mais lenta", 24 verificações): 3 por dia e o motivo; público 100/70/40 no ouro; derrota
  conta; dia novo zera; duelo rápido sem limite e com 0,28; teto (barra cheia − 1, reserva sem perda, treino passa do teto, acima do
  teto tudo guardado, campeão solta a reserva, reserva enorme só até o teto novo, `gainXp` comum sem teto); diferença de nível (só
  escada, vantagem acima, limite de 4, cresce com a liga, entra no `dmgMul` dos dois); caveiras; níveis dos rivais; salto medido com
  o bot médio (no nível ~55%, no anterior ≤ 32%); save (vai e volta, lixo cai).

### 4.35 Revisão das mecânicas, parte 2D: covis da estrada
- **Pedido** (usuário, ideia 18 aprovada em "Faça tudo isso ai"): "Cavernas e ruínas com salas: uma pequena masmorra de 3 lutas e um
  baú, entrando pela estrada", como fonte forte de experiência fora da arena. Regras puras em `src/game/cave.js`; desenho em
  `src/render/cave.js` (cena andável e boca na estrada); cena em `src/scenes/cave.js`; fundo da luta em `src/render/arena.js`
  (`place: 'cave'`). Estado no save em `state.world.caves[id] = { wk, lv, room, chest }` (saneado; save antigo chega sem).
- **Trancados desde §4.40.** Cada covil só abre depois da missão de quem sabe abri-lo (aba Missões da taverna); as regras de
  dentro (salas, chefe, baú, semana) não mudaram.
- **Cinco covis, um por terra**, cada um com uma regra que vale nas três lutas para os DOIS lados (é o lugar, não um presente):

| Terra | Covil | Regra | No começo da luta |
|---|---|---|---|
| Costa | Gruta dos Contrabandistas | Água pela canela | os dois Lentos por 2 turnos |
| Campos do Meio | Cripta do Rei Sem Nome | Silêncio da cripta | os dois Silenciados por 2 turnos |
| Ermo | Covil dos Ossos | Calor do covil | os dois com Fúria por 2 turnos |
| Bosque | Ruína das Raízes | Raízes no chão | os dois Enraizados por 1 turno |
| Serra | Mina Esquecida | Escuro da mina | os dois Ofuscados por 2 turnos |

- **Na estrada.** Cada viagem cruza 2 ou 3 bocas: a da terra de saída (20% do caminho), a dos Campos (54%: na metade a estrada já mostra a faixa "Meio caminho") e a da terra de chegada
  (80%). Os encontros da viagem e seus pontos de busca saem de perto delas (`encEnsure`). A boca é um morro de pedra com o jeito de
  cada covil (vigas na mina, frontão na cripta, totens no covil, arco com cipó na ruína, caixas e âncora na gruta), tochas acesas
  do entardecer em diante, alfinete no mapa da viagem (apagado quando o covil está vazio na semana). Perto: "Entrar" + nome; a
  janela diz a regra, as salas que já caíram na semana e que a vida não volta entre as salas. Entrar não gasta hora.
- **Lá dentro** (2700 de largura, três salas em fila e o baú no fundo). Quem guarda a sala fica de pé no meio dela e não deixa
  passar (o herói para 74 antes; encostar faz ele falar); vencer limpa a sala até a semana virar. A vida que sobra de uma luta é a
  da próxima; poção pela Bolsa; dá para sair a qualquer hora e voltar (a sala vencida continua limpa). Quem mora lá é do nível do
  herói na primeira entrada da semana (subir lá fora não muda), o chefe um acima, campeão e maior. Mesmo save e semana = mesmos
  três (nome sorteado de novo se repetir o da sala anterior; sexo e nome combinando).
- **Quanto rende.** Salas 42%/50%/75% do `quickXp`-base de um rival do mesmo nível (`ROOM`), baú 25% de um nível (`sideXp`) + ouro de
  2 duelos + uma peça + uma poção, uma vez por semana. Sem o teto da arena (`isArenaXp` falso). Medido (`verify.js`): covil
  inteiro = 1,16 nível no 2, 0,99 no 8, 0,92 no 16, 0,88 no 29. Ouro das três lutas ≈ 2 duelos, baú ≈ 2 duelos.
- **Bots** (`tests/bots.js --side`, 4 sementes): um covil por semana (gira entre as terras), entra descansado, poção entre as salas
  abaixo da metade (quem não é descuidado), perdeu sai. Dias de campanha antes → depois:

| bot · estilo | dias (sem covil → com covil) | parte da experiência que veio do covil |
|---|---|---|
| hábil Colosso / Dança / Muralha / Predador | 69 / 146 / 161 / 104 → 66 / 69 / 120 / 78 | 18% / 21% / 21% / 26% |
| médio Colosso / Dança / Muralha / Predador | 156 / 394 / 278 / 406 → 122 / 170 / 142 / 177 | 15% / 17% / 23% / 25% |
| descuidado (4 estilos) | 531–1182 → 591–1225 | 32–48% (quase nunca chega ao baú) |

  O covil virou a maior fonte de fora da arena para o bot médio, e as campanhas mais longas (Dança e Predador médios, que viviam no
  teto da liga) caíram pela metade. Uma pessoa que passa pelas cinco terras na semana pode limpar até cinco covis (~5 níveis): o
  limite é a viagem (cada boca fica numa estrada diferente) e a luta parelha, que fica mais dura sem equipamento do nível.
- **Luta.** Fundo próprio (`_cave`): teto baixo com bicos de pedra, parede bruta, os móveis daquela sala (os mesmos da cena
  andável, `R.CaveArt.paintRoom`), duas tochas vivas, pó (brasas no covil quente), escuro de 60% com luz nas tochas e no brilho do
  lugar. Música `combat_crypt` (chefe: `boss`), ambiente de tochas e vento (e o mar na gruta). A regra aparece em cima do herói na
  cor do covil, com um anel nos dois. O resultado leva de volta ao covil ("Voltar ao covil"; o botão dizia "Voltar à praça" mesmo
  na estrada e na floresta, corrigido junto: "Voltar à estrada" / "Voltar à floresta").
- **Cena.** HUD da floresta (herói, lugar com dia, salas n/3 e a regra, mapa das salas com alfinetes), aviso de primeira vez na boca
  (`road_cave`) e lá dentro (`cave`), página do Guia "Covis", gotas soltas com tom sorteado a cada 2–5 s, música `forest_night`.
  Vencer: faixa "Sala n de 3"; o chefe derruba pedra do teto (`rubble`, tremida) e "Covil limpo". Baú: tampa abre girando na
  dobradiça, brilho, `chest_open` + moedas, janela com o que veio. Sons novos: `cave_drip`, `chest_open`, `rubble` (Mixkit, AUDIO.md).
- **Testes** (`verify.js`, seção "covis", 27 verificações): lugar na estrada (todas as rotas: 2–3, em ordem, longe dos portões);
  40 viagens sem encontro colado numa boca; inimigos iguais ao recarregar, nível travado, chefe +1, nomes diferentes e do sexo
  certo; vencer limpa uma sala por vez; baú só depois do chefe e uma vez; semana nova enche; regra nos dois lados com aviso;
  preparar duas vezes não dobra; sem teto da arena; perder não limpa; rendimento entre 0,8 e 1,3 nível; save (vai e volta, lixo
  cai, baú aberto só com chefe vencido). Caminhada (`walk.mjs`, passo "covil"): boca ao alcance, 3 alfinetes, janela da regra,
  guarda segura, três lutas com volta ao covil, baú paga uma vez, saída na mesma boca, alfinete apagado.

### 4.36 Lutas obrigatórias: quem vem atacando golpeia primeiro

Pedido: "algumas batalhas devem ser obrigatórias, por exemplo o NPC vir na sua direção te atacando; nesse caso o primeiro golpe é
sempre do oponente e não de quem possui a maior agilidade".

- **Regra no motor** (`src/game/combat.js`, `create`). Rival com `foeDef.charged`: a luta começa colada (o rival a 1–3 casas, no
  começo do alcance da arma dele), a vez é dele e a primeira ação é o golpe (a IA poderia guardar ou beber). Vale contra qualquer
  agilidade e também contra a Marca da Caça (`firstMove`): ele já chegou batendo. Depois do golpe a vez é do herói (é UM golpe de
  graça, não um turno a mais). O motor solta o evento `text` "Investida!" no começo; a tela de luta põe a legenda "Fulano chega
  correndo e golpeia antes de você firmar o pé" e o aviso de primeira vez `road_charge`.
- **Quem chega com investida.** (1) O **salteador**, encontro novo de luta (estrada e floresta, peso 0,9, 2 jeitos): vem andando
  pela estrada na sua direção (v0) ou sai do mato logo depois que você passa (v1, só se você está a 150–700 à frente). A 560 ele
  grita, faixa vermelha "Atacado!", e corre a 520 (o herói corre a 370): fugir não adianta, ele não desiste e portão, boca de covil
  e saída da mata dizem "não dá tempo" enquanto ele vem. (2) O **bando** que alcança o herói na perseguição (antes começava pela
  agilidade). O ataque de surpresa do herói continua como era (o rival começa Exposto); a revanche não repete nenhum dos dois.
- **Equilíbrio.** O golpe de graça tira em média um quarto da vida. Com o salteador igual ao bandido, os bots (`tests/bots.js`,
  níveis 4/12/24, 120 lutas cada) venciam 15–25 pontos a menos que contra o bandido opcional; como a luta não tem fuga, o salteador
  ficou com vida ×0,85 e dano ×0,9: vence 0–11 pontos abaixo (hábil 84/96/96%, médio 63/81/77%, descuidado 55/60/63%). Paga
  0,3 da recompensa da viagem e às vezes uma poção; ganhando ou perdendo, o encontro acaba (não volta a atacar em laço).
- **Testes.** `verify.js`, seção "investida" (17): marca no salteador; sem investida o mais ágil começa; com investida o rival
  golpeia primeiro contra agilidade 999 e contra a Marca da Caça; começa colado com o texto; todas as armas sem golpe ilegal; a vez
  volta ao herói; aparece em 15–70% das viagens sem passar de 2 lutas; paga uma vez; perder encerra; velocidades (salteador > herói
  correndo > bando); bando que alcança com investida; portão/covil/saída bloqueados; revanche limpa; aviso. Caminhada (`walk.mjs`,
  passo "investida"): ele vem andando, grita, alcança quem foge, a luta abre sozinha colada, o primeiro golpe é dele, legenda e aviso.

### 4.37 Revisão das mecânicas, parte 2D: jornadas das cidades

Pedido (parte D2): missões de viagem em capítulos, de 3 a 4 por cidade, que podem terminar no covil e dão uma peça única no fim;
cada parte paga de 30% a 50% de um nível. Desde §4.40, a jornada de uma cidade só pode ser aceita com o covil daquela terra aberto, e as
frações valem sobre a curva de antes (no nível de hoje: 23% a 38%).

- **Regra** (`src/game/journey.js`, puro). Uma jornada por cidade, aceita no Quadro (aba "Jornada"), sem prazo. Quatro capítulos:
  (1) a **pista**, uma peça parada na beira da estrada (carroça, acampamento frio, marco derrubado, baú arrombado), que se examina;
  (2) o **vigia**, de pé no meio da estrada com a fogueira atrás, que só luta se for desafiado; (3) a **emboscada**, um capanga
  escondido no mato que sai pelas costas de quem passou e vem correndo (luta obrigatória, investida da 4.36); (4) o **mandante**,
  que toma o lugar do chefe no covil da terra da cidade. Só a parada da vez existe no mundo; ela fica na estrada que sai da cidade
  ou chega nela (para qualquer lado), entre o portão e o covil dela, a 3.600/6.400/8.800 do portão nos dois sentidos (era
  23.200/18.800/15.200 na chegada até o mapa do mundo, 4.38: um lugar não muda de posição com o sentido), longe de marcos,
  placas e covis. O plano de encontros reserva esses pontos (±1.400). Fechar a emboscada
  reabre a sala do chefe se o covil já estava limpo na semana (o baú aberto continua aberto).
- **Pagamento** (uma vez por capítulo, `encPay`): 30%, 35%, 40% e 50% de um nível (soma 1,55; medido 1,58–1,69 nível do 4 ao 26)
  e 1, 1,5, 2 e 3 duelos de ouro do nível. Por cima vem o que a luta paga. No fim, a relíquia e +3 de renome.
- **Quem luta.** Vigia e capanga saem de uma semente fixa por jogo e cidade (a mesma pessoa a cada tentativa); o capanga tem vida
  ×0,85 e dano ×0,9, como o salteador, porque golpeia primeiro. O mandante tem nome, povo e sexo fixos (Orsa Maré-Negra, Grokk
  Sem-Clã, Vaelis Casca-Seca, Brunna Mão-de-Pedra) e é o chefe do covil com +6% de vida. Com +12% de vida e +5% de dano, o bot
  médio no nível 6 caía de 12% (chefe comum) para 1%; com +6% fica na faixa do chefe comum (nível 14: 63% contra 58%; nível 24:
  26% contra 23%). Bots (`tests/bots.js`, 4 estilos × 30 sementes): vigia hábil 82–100%, médio 51–61%, descuidado 38–53%;
  emboscada hábil 84–93%, médio 58–68%, descuidado 44–53%; um pouco mais duras que o salteador comum (médio 66–79%).
  Perder a emboscada vale para o resto da viagem: o capanga espera de pé e luta de frente (sem isso, quem perde voltava ao mesmo
  ponto e a luta obrigatória recomeçava com a vida baixa). Na viagem seguinte a emboscada volta.
- **Relíquias** (amuleto lendário, `relic`: não se compra, não se vende, não aparece em loja). Cada uma tem um verbo que nenhuma
  outra peça tem:
  - Garrafa do Contrabandista (Porto): o primeiro item da luta não gasta o turno.
  - Chifre de Guerra (Gorkhal): uma vez por luta, no primeiro passo à frente (seu ou do rival) que deixa o rival no alcance da sua
    arma, golpe na hora com 70% da força.
  - Semente da Raiz-Mãe (Sylvaneth): turno que começa na mesma casa cria raiz e cura 2%, 4% e depois 6% da vida por turno.
    Sair do lugar arranca a raiz.
  - Picareta do Capataz (Kharzum): golpe de arma em quem carrega um golpe pesado desmonta a carga.

  Primeiras versões que não serviram, medidas antes de mudar:
  - Garrafa: roubar metade da cura do rival disparava 0 vezes, porque rival de estrada e de covil não carrega poção.
  - Chifre: golpe só no seu próprio avanço disparava em 0,3 luta.
  - Picareta: lascar a armadura dava 0 a +3 pontos de vitória; quebrar a guarda disparava 0 vezes, porque o salteador nunca guarda.

  Medida final (bot médio, 200 lutas por nível, rival vigia, níveis 6/14/24): sem amuleto 54/57/55%, Garrafa 56/64/60%, Chifre
  60/64/62%, Semente 57/62/61%, Picareta 60/67/62%. A Gota de Sangue Frio (amuleto comum de grau 2) fica em 57/60/55%.
- **Tela.**
  - Quadro: a folha da jornada com os 4 capítulos numerados (feito com visto e riscado, o da vez com moldura e seta, os que faltam
    apagados), o que cada um paga, a relíquia e o carimbo "Aceita"/"Feita".
  - Estrada: losango dourado com "!" sobre a pista e o vigia (forma e cor diferentes do "!" vermelho de perigo), brilho na pista,
    alfinete no mapa (e no covil, no capítulo final). O rastreador mostra "O Sal Roubado · 2/4" e o objetivo.
  - Resultado: cartão do capítulo com o que pagou e o próximo passo; no fim, a relíquia.
  - Bolsa: "Relíquia: não se vende" no lugar do botão.
  - Luta: efeito e fala de cada relíquia (gole, chifre, raiz, desmonte).

  O controlador da estrada (`src/scenes/journey.js`) tem o mesmo contrato do de encontros e entra junto com ele
  (`AoB.Journey.join`).
- **Testes.** `verify.js`, seção "jornada" (42 verificações): tabelas; paradas em ordem e antes do covil nos 12 sentidos, longe de
  marcos e placas; 60 planos de encontro sem nada em cima de uma parada; aceitar uma vez; capítulo fora de ordem não paga; cada
  fração paga uma vez; texto no gênero de quem lutou; reabrir a sala; o mandante (o mesmo na semana seguinte; os outros covis não
  mudam); a relíquia uma vez, sem venda e fora de todas as lojas em 30 dias × 4 cidades; pagamento pela luta de verdade
  (`applyFightResult`); perder não fecha; emboscada perdida vira luta de frente, sobrevive ao salvar e volta na viagem seguinte;
  rastreador; save; cada relíquia disparando numa luta de verdade. Caminhada (`walk.mjs`, passo "jornada", 1280×720 e 844×390):
  aceitar no Quadro, pista, vigia desafiado, resultado com o capítulo, emboscada com o primeiro golpe dele, o mandante no covil,
  a relíquia na bolsa e o Quadro marcado como feito.
- **Também mudou.** Amuleto com regra não repete mais o texto da peça na linha de status. A regra já diz tudo, e em seis amuletos
  os dois textos discordavam ("+8% de precisão" contra "+6").

### 4.38 Mapa do mundo: a Terra do Meio no centro

Pedido do jogador (ideia 19): "terra do meio é o centro do mapa e todas as cidades se ligam por ela". A ideia original: áreas
cobertas até você passar por elas, e marcadores do que já foi descoberto.

- **Forma do mundo.** Uma estrela. Cada cidade tem um raio de 30 000 passos até o centro, a Terra do Meio; toda viagem é o raio da
  cidade de saída e depois o da cidade de chegada (60 000 passos). O ponto `x` da estrada de A para B fica no raio de A a `x` do
  portão se `x ≤ 30 000`, senão no raio de B a `60 000 − x` (`Game.mapSpot`). Assim o mesmo lugar tem o mesmo ponto no mapa
  pelos dois sentidos e por qualquer viagem que passe por ele.
  - O bioma do meio passou a se chamar **Terra do Meio** (era "Campos do Meio").
  - As paradas das jornadas (4.37) mudaram para caber no mapa: cada parada é um lugar fixo a 3 600, 6 400 e 8 800 passos do portão
    da cidade, nos dois sentidos. Antes, quem saía da cidade achava a parada perto do portão e quem chegava achava longe
    (23 200, 18 800, 15 200 do portão de chegada); no mapa seriam dois lugares.
- **Nuvens.** Cada raio tem 30 trechos de 1 000 passos (uma légua de mapa). Andar a pé revela o trecho e os vizinhos
  (`Game.mapReveal`); sair pelo portão já mostra os dois primeiros. A caravana não revela nada: quem não andou não viu.
  - Uma cidade visitada abre um círculo em volta dela.
  - A Floresta Ancestral abre a terra dela inteira quando é descoberta.
  - Andar uma estrada até o fim abre a terra da cidade inteira. O mar vai junto com a costa, e a Terra do Meio abre com a
    primeira estrada inteira. Com tudo andado (100%), o mapa fica todo limpo. Sem essa regra, metade da carta ficava para sempre
    debaixo das nuvens, e 100% não parecia completo.
  - Covis: aparecem quando você passa a menos de 1 500 passos da boca, ou se já entrou neles.
  - Save: `world.map = { s: {cidade: máscara de 30 bits}, v: {cidade: máscara já vista}, c: [covis vistos] }`. O que foi revelado
    desde a última abertura aparece com uma animação de 1,3 s (as nuvens encolhem até sumir) e um som.
- **Janela.** Abre pela tecla M (LT no controle; a mesma tecla fecha), pelo botão do mapa na placa do lugar (praça, estrada,
  floresta, covil), pela pausa e pelo Portão.
- **O desenho** (`src/render/worldmap.js`). Usa o traço do resto do jogo: cor chapada, contorno de nanquim (`#1f170f`) e sombra
  recortada do lado direito, porque a luz vem da esquerda, como na estrada, nos portões e nos gladiadores.
  - A primeira versão foi uma carta de pergaminho: bege sobre bege, aquarela, rosa dos ventos, escala e rota tracejada em
    vermelho. O jogador achou feia e com cara de gerada, e nada nela tinha o traço do jogo. Foi refeita antes de ser publicada.
  - **Terras.** Cada terra é uma fatia em volta do centro, na cor do bioma, separada da vizinha por uma divisa torta a nanquim.
    A Terra do Meio é o círculo do centro. O mar fica a sudoeste, junto do Porto, com a faixa clara do raso, a praia e um cais.
  - **Estradas e encruzilhada.** Cada estrada é uma faixa de terra batida, com borda de nanquim, até uma praça de pedra no
    centro, onde fica a placa de quatro braços.
  - **Desenhos.** Poucos, grandes e em moitas, com uma semente fixa para o mapa ser o mesmo em todo jogo:
    - Bosque: árvores élficas e cogumelos.
    - Floresta: pinheiros e árvores escuras.
    - Serra: montes com neve, pinheiros e cristais.
    - Ermo: dentes de pedra, dunas e árvores secas.
    - Costa: oliveiras, ciprestes e roças.
    - Terra do Meio: roças e montes de feno.
  - **Nuvens.** Bolas brancas com contorno de nanquim, sombra azulada embaixo e sombra no chão. Só a borda de fora do conjunto
    leva linha, e cada bola cobre a de trás, então o miolo também parece nuvem.
  - **Cidades** (pelo tipo de muralha):
    - Sylvaneth: uma árvore enorme com janelas acesas.
    - Kharzum: a porta talhada na montanha, com o brilho da forja.
    - Porto: muro de mármore com templo e telhado vermelho.
    - Gorkhal: rocha com paliçada de pontas.
    - O nome de cada cidade vai numa placa de madeira. Cidade nunca visitada é só a placa num poste, saindo das nuvens, com
      "nunca foi".
  - **Marcas.** Covis vistos são uma boca de pedra; o selo verde marca o covil limpo nesta semana. A parada da jornada aceita é
    um losango dourado. O herói é um escudo num mastro, com um anel que pulsa. A viagem atual é um brilho dourado por baixo da
    estrada, com setas andando.
  - Cada marca é um botão (mouse, teclado, controle, toque) e diz o que é na linha de baixo. A legenda mostra os próprios
    desenhos da carta (`R.worldMapKey`), e não ícones parecidos, e a parte andada ("21% das estradas andadas").
  - Painel com o tema "map" (nogueira escura com cantos de latão). No celular deitado: mapa à esquerda, texto à direita.
- **Desempenho.** O que não depende do tamanho (costa, divisas, nuvens, posição dos desenhos) é calculado em fatias nos momentos
  ociosos, 2,5 s depois do jogo carregar.
  - A base (terras, estradas, desenhos) fica em até 1,5× de resolução, guardada até mudar a largura.
  - As nuvens ficam guardadas com a chave do que estava revelado; reabrir sem ter andado não repinta nada.
  - Cada nuvem é carimbada de uma bola pronta: pintar as ~450 bolas uma a uma custava ~150 ms por vez no celular simulado.

  Medido no celular simulado (844×390, densidade 3, CPU 4×, carta de 455 px):

  | Medida | 1ª versão das nuvens | Agora |
  | --- | --- | --- |
  | Primeira abertura | ~290 ms | ~165 ms |
  | Reabrir | ~185 ms | ~5 ms |
  | Refazer as nuvens (cada quadro da animação de revelar) | ~150 ms | ~11 ms |
  | Cálculo prévio | um pedaço de 113 ms | fatias de até ~15 ms; termina ~3,6 s depois do jogo carregar; nenhuma tarefa acima de 50 ms |

  Dos ~165 ms da primeira abertura, ~120 ms são o primeiro quadro, quase todo a primeira cópia da carta para a tela: a imagem
  sobe da memória comum para a placa de vídeo. A carta fica na memória comum de propósito (`AoB.canvas`): é o que a protege
  quando a placa de vídeo reinicia (o mesmo cuidado dos corpos e das arenas). No desktop (1280×720), a primeira abertura leva
  ~45 ms e reabrir ~1,5 ms.
- **HUD.** O botão do mapa fica na linha do relógio (só ícone e tecla), para a placa do lugar não crescer. Os avisos do canto
  agora começam abaixo do que estiver na coluna deles: a placa, o botão de pausa e a dica de primeira vez. No celular a dica
  cruzava o aviso, e o aviso cobria o botão de pausa.
- **Testes.** `verify.js`, seção "mapa" (20 verificações): geometria do raio; o mesmo lugar pelos dois sentidos; portão revela o
  começo; viagem inteira revela os dois raios e nenhum outro; caravana não revela; covil escondido longe e visto perto da boca;
  covil em que já entrou; novidades uma vez; jornada no mapa (OUT do portão, covil no capítulo final, some quando feita); save
  limpo, lixo descartado, save inteiro sem perda e save antigo sem mapa; tecla M livre e LT no controle; a tecla chega com painel
  aberto.

  Caminhada (`walk.mjs`, passo "mapa", 1280×720 e 844×390):
  - abrir com M na estrada;
  - a carta pintada, com nuvens onde não andou e terra onde andou;
  - a legenda com os desenhos da carta;
  - as marcas e a frase de onde o herói está; foco numa marca muda a frase;
  - M fecha;
  - a pausa abre e Voltar fecha;
  - o botão da placa na praça e o Portão.

### 4.39 Ligas por cidade (níveis 1 a 75, chefes de duas fases)

Pedido do jogador: "Faça uma liga por cidade, cada um com um nível mínimo necessário, por exemplo, do nível 1 ao 15 primeira
cidade, (precisa upar 5 de forma secundária) do 20 ao 35 com novos Bosses e tudo mais. O jogo atual tem 30 minutos de conteúdo,
quero no mínimo 2 horas".

- **Quatro ligas, uma por cidade** (`D.cityLeagues`, `D.divisions` em `src/data/world.js`). Cada cidade tem três divisões de
  quatro lutas (três rivais e o campeão). O campeão da terceira divisão é o **chefe da cidade**; vencê-lo dá a coroa dela.

  | cidade | liga | níveis | divisões | chefe |
  |---|---|---|---|---|
  | Porto Helênico | Liga do Coliseu | 1–15 | Areia, Bronze, Mármore | Thalassa, a Almirante |
  | Sylvaneth | Liga da Clareira | 20–35 | Raiz, Copa, Lua | Elarë, a Senhora da Clareira |
  | Kharzum | Liga da Câmara de Fogo | 40–55 | Bigorna, Forja, Coração da Montanha | Thrain, o Rei sob a Montanha |
  | Gorkhal | Liga do Fosso | 60–75 | Sangue, Ossos, Fosso | Urzog Coroa-de-Ossos |
  | Porto (final) | Coroa das Quatro Arenas | 75 | — | Imperator Valerius, Senhor das Quatro Arenas |

  `MAX_LEVEL` passou de 30 para 75. São 49 rivais: os 20 de antes foram redistribuídos (alguns com equipamento novo) e 29 são
  novos, com rosto, cultura e sexo combinando com o nome.
- **Portões.** Uma liga pede a coroa da anterior **e** o nível mínimo dela (`Game.divGate`: `kind` 'prev' ou 'level', com o
  motivo em português). A arena para no teto da liga de onde você veio até você chegar ao nível mínimo da próxima
  (`Game.arenaCap`). Os 5 níveis do meio (15→20, 35→40, 55→60) vêm só de fora: estrada, floresta, covis, cartaz e torneio. A
  experiência que a arena der acima do teto fica guardada e entra quando a próxima divisão abre.
- **Força por cidade.** `Game.tierOf(L)` dá a categoria de equipamento, preço e poções (1–7, 8–19, 20–39, 40–59, 60–75); `def.league`
  dos rivais continua sendo essa categoria. O ouro dos rivais vem de `Game.goldAt(L)` (final ×6, chefe ×4, campeão ×2,6, rival ×1,3).
- **Armadura no fim do jogo.** A defesa reduz o dano por `K/(K+def)`. Com K fixo em 100, as lutas do nível 60 em diante iam a 2–3
  vezes o tamanho das do Porto. Agora `Game.armorK(L)` é 100 até o nível 30 e cresce 6 por nível depois.
- **Atributo.** O teto de um atributo era 60 fixo (`Game.attrMax`). No nível 75 o arqueiro parava a precisão em 60, os pontos
  sobravam e os rivais, que não têm teto, seguiam crescendo: o bot Predador perdeu 3.410 vezes seguidas para o Urzog. Agora o teto é
  60 até o nível 30 e 2 por nível depois (150 no 75).
- **Chefes com fases** (ideias 4 e 40). Cada chefe muda de regra duas vezes, com verbos novos no motor: trocar de arma ou de mão
  (`weapon`/`offhand`; o boneco troca na tela, com o gesto de pegar a arma), trocar a IA e as habilidades, curar, e pôr um estado
  no oponente (`foe`). Exemplos: a Almirante troca o tridente por sabre e escudo na ABORDAGEM (60%) e arma armadilhas no MAR
  REVOLTO (30%); Elarë vira a lua cheia e depois RAIZ DO MUNDO com cajado; Urzog fecha o fosso com armadilhas e depois bebe
  SANGUE DO FOSSO. Os campeões de divisão têm uma fase só.
- **Entrada de chefe.** Na primeira luta contra um chefe ou contra Valerius, a música para e a torcida cai para um murmúrio; vêm o
  tambor e faixas de cinema; 1,3 s depois o tema de chefe entra com o título "Chefe de {cidade}". A entrada dura 3,9 s (a comum,
  1,7 s). Da segunda vez em diante, entra direto.
- **Estudo do rival.** Cada derrota para o mesmo rival da escada deixa uma marca (até 5). Na revanche ele bate 5% menos e tem 3%
  menos vida por marca (até −25% e −15%); vencer apaga as marcas. Até o nível 74, quem perde sobe de nível e volta; no 75 não há mais
  nível, e o bot descuidado perdia mais de 3.000 vezes seguidas para a Ghora. A primeira luta não muda.
- **Tela.** A aba da arena virou "Liga da cidade": uma trilha com as quatro ligas e a Coroa (coroada, aberta ou trancada, com o
  motivo), a liga daqui (ou o motivo de estar trancada, com o chefe), as divisões e os rivais. Chefes têm cartão vermelho e
  caveira. A vitória sobre o chefe mostra a coroa no resultado, com a próxima liga e os níveis que faltam. O guia tem as páginas
  "Uma liga por cidade" e "A escada da divisão". O slot do save mostra a divisão e a cidade.
- **Save v2.** `migrateLeagues` (v1→v2) guarda os rivais vencidos das duas primeiras ligas antigas e quem tinha terminado o jogo
  antigo (`oldCrown`). O save guarda as marcas de estudo (só de rival que existe e ainda não caiu).
- **Calibração** (`tests/tune.js`, 60 lutas por estilo). Metas do bot médio no nível do rival: rival 58–62%, campeão 44–45%, chefe
  42%, Valerius 38%. Novo: um **piso por estilo** (15% rival, 12% campeão, 10% chefe, 8% a final). A média sozinha escondia muros: o
  Urzog dava 80% à Dança e 3% ao Predador. Com o piso, um rival que é contra-ataque duro de um estilo fica um pouco mais fácil
  para os outros (Ione 75%, Ravna 78%).
- **Tempo de jogo** (modelo: a campanha dos bots de `tests/bots.js` com fontes de fora, 4 rodadas × 4 estilos, somando segundos por
  ação). Luta = 10,7 s + 3,5 s por rodada. Medidos na cena real: 1,2–2,0 s de animação por rodada, entrada de 1,7 s, chefe 3,8 s.
  Estimados: 2 s de decisão, 5 s de resultado, 4 s de menus. Bico 20 s, treino 8 s, cartaz 18 s, covil 45 s, dormir 8 s, compra 5 s,
  nível 10 s, viagem a pé 286 s. "Conteúdo mínimo" = cada rival vencido uma vez + viagens a pé + o tempo obrigatório fora da arena
  nos portões de nível. "Campanha do bot" = tudo o que o bot fez, com derrotas e treino.

  | bot | conteúdo mínimo antes → depois | campanha do bot antes → depois | terminam antes → depois |
  |---|---|---|---|
  | hábil | 26 → 129 min | 177 → 431 min | 100% → 100% |
  | médio | 23 → 124 min | 247 → 485 min | 100% → 100% |
  | descuidado | 17 → 219 min | 761 → 2.420 min | 94% → 75% |

  O descuidado que não termina é o Muralha: comprou machado e armadura leve e parou em Mok'thar Quebra-Escudos (campeão dos Ossos).
  Com espada e armadura pesada, o mesmo herói vence 87%.
- **Testes.** `verify.js` seção "ligas por cidade" (19: ordem e faixas, categorias, divisões em sequência, coroa, portão de nível,
  teto 15, reserva, nível 20 abre, final, sem pular cidade, migração v1→v2, ouro crescente, armorK, troca de arma da Almirante sem
  curar, regeneração do Thalion, teto de atributo, estudo do rival e save do estudo). `walk.mjs` passo "ligas": a trilha do Porto, a
  entrada do chefe, a troca de arma no motor e no boneco, a coroa no resultado e Sylvaneth trancada pelo nível.

### 4.40 Subir de nível mais devagar; covis trancados por missões

Pedido do jogador: "A evolução no jogo ainda está muito rápida, faça upar de nível ser um pouco mais lento e precisar fazer
missões secundárias novas pra desbloquear estruturas fora da cidade inicial, elas devem fazer sentido e não serem repetitivas".

- **Ritmo.** `Game.xpToNext(L)` = `xpBase(L) × XP_PACE`, com `XP_PACE = 1,3`: cada nível pede 30% mais experiência. As lutas
  pagam o mesmo de antes. As fontes que pagam "uma fração de um nível" (treino, bicos, cartaz, torneio, covil, jornada, pedidos,
  missões) usam a curva de antes (`xpBase`). Assim, todas as fontes ficam 1/1,3 mais lentas por igual, em vez de umas mudarem
  e outras não. Os textos mostram a fração do nível de hoje (`Game.lvlPct`: o treino diz "23% de um nível", não 30%). Os rivais
  são calibrados por nível, então a chance de vitória em cada nível não muda; só o tempo até chegar nele.
- **As "estruturas".** São os cinco covis da estrada (§4.35). Cada um fica trancado até a missão de quem sabe abri-lo, numa
  taverna, na aba nova **Missões**. A Floresta Ancestral e as construções das cidades não têm tranca: a floresta é o caminho
  das linhagens e dos ritos (trancá-la travaria as linhagens), e as lojas são a base do jogo. Cada missão tem um **verbo
  próprio**; nenhuma repete o jeito de resolver de outra.

  | covil | missão | quem pede (taverna) | nível | o que se faz |
  |---|---|---|---|---|
  | Gruta dos Contrabandistas | A Senha da Maré | Irene, a faroleira (Porto) | 3 | **Horário**: o vigia da enseada só aparece de noite (20h–6h). Comprar a senha (2 duelos de ouro) ou arrancá-la na luta; dizer a senha na grade. |
  | Cripta do Rei Sem Nome | O Nome do Rei | Fílon, o escriba (Porto) | 8 | **Decifrar**: três pedras-marco em três lugares (estrada da costa, pé da placa do meio em qualquer estrada, Floresta Ancestral) dão uma sílaba e uma frase cada; a ordem está nas frases. Montar AR-TA-MON na porta; errar custa 10% da vida. |
  | Ruína das Raízes | As Armadilhas da Trilha | Naeris, a druida (Sylvaneth) | 15 | **Destreza**: três armadilhas, cada uma com faixa menor e ponteiro mais rápido; uma tentativa por vez; a que dispara tira 8% da vida e continua armada. A segunda prende um filhote de cervo branco. |
  | Mina Esquecida | O Selo de Kharzum | Thora, escrivã do Conselho (Kharzum) | 25 | **Carregar**: vencer o chefe dos desertores (um nível acima), levar o pedaço do selo até Kharzum. Um desertor vem buscar no caminho e golpeia primeiro; perder qualquer luta fora da arena com o selo no bolso devolve o selo ao acampamento. |
  | Covil dos Ossos | O Osso-Sinete | Morka, guardiã dos ossos (Gorkhal) | 35 | **Furtividade**: a sentinela no alto da pedra vira de tempos em tempos e só vê quem se mexe na frente dela (o "?" enche; correndo, mais rápido; de noite, enxerga menos longe; montado, vê de cara). Vista, ela pula em cima de você e o dorminhoco foge até o dia seguinte. |

- **Faixa de nível.** Quem luta numa missão tem o nível do herói, mas no máximo 5 acima do nível mínimo da missão (o chefe, um a
  mais). Sem esse teto, o chefe dos desertores acompanhava o herói para sempre, e quem perdia nunca "voltava mais forte".
  Medido: o bot descuidado Muralha gastava 399 min na missão do selo; com o teto, 144 min.
- **Onde aparece.** Só a etapa da vez fica no caminho, com o losango dourado de missão, o alfinete na linha do caminho e o
  rastreador no alto da tela. As bocas trancadas têm um desenho próprio por cima (`src/render/seals.js`): grade com cadeado de
  âncora, laje lisa com coroa e três marcas vazias, raízes, tábuas com o selo partido, portão de fêmures. Ao abrir, o desenho
  some subindo em 0,9 s, com tremor e sons (fechadura, pedras, porta). O mapa do mundo põe um cadeado no covil, e a legenda ganha
  "Covil trancado". A jornada de cada cidade termina no covil dela, então só pode ser aceita com ele aberto (o botão diz qual
  missão abre). Cada etapa paga uma vez, e abrir o covil dá +2 de renome.
- **Save v3.** `migrateUnlocks` (v2→v3): o covil que o herói já usou, ou cuja jornada ele aceitou, chega aberto. Nada some; os
  covis que ele nunca tocou ficam trancados, com a missão nova.
- **Conserto de passagem.** `gearDrop` (peças que caem nos encontros) escolhia a categoria por uma conta de antes das ligas por
  cidade (um degrau a cada 6 níveis), que dava peças fortes demais cedo: no nível 25 já caía peça da última categoria (a dos níveis
  60–75). Agora usa `Game.tierOf`, a mesma conta das lojas e dos rivais.
- **Tempo** (o modelo de §4.39, com as ações das missões somadas: conversa 30 s, ida até quem pede 180–420 s, armadilha 12 s,
  furtividade 60 s, pedra 20 s, porta 15 s, senha 20 s, entrega 20 s, e as lutas das missões).

  | bot | conteúdo mínimo: antes → ritmo novo → com missões | missões | campanha do bot: antes → ritmo → missões | terminam |
  |---|---|---|---|---|
  | hábil | 129 → 141 → 137 min | 33 min | 431 → 539 → 538 min | 100% |
  | médio | 124 → 148 → 141 min | 34 min | 485 → 584 → 631 min | 100% |
  | descuidado | 219 → 271 → 267 min | 76 min | 2.420 → 2.539 → 2.515 min | 81% |

  O "conteúdo mínimo" não soma as missões (34 min a mais no bot médio). Ele cai um pouco com as missões porque elas pagam
  experiência dentro das janelas de nível que só se sobem fora da arena. Dia do jogo em que o bot médio abriu cada covil:
  Gruta 9–25, Cripta 23–79, Ruína 45–349, Mina 77–442, Covil dos Ossos 102–466 (o maior de cada faixa é o estilo Dança).
- **Testes.** `verify.js` seção "ritmo de subida" (4) e "covis trancados" (45): cada missão do começo ao fim, cada recusa (nível,
  cidade, dia, horário), o selo perdido na derrota, a sentinela, a ordem errada do nome, o lugar de cada parada, 40 viagens sem
  encontro em cima de uma parada, a faixa de nível dos rivais, sanitize e migração v2→v3. `walk.mjs` passo "chaves": a aba
  Missões, a jornada travada, o cadeado no mapa, a boca trancada, a luta pela senha com o cartão do resultado, a grade que abre, a
  armadilha, a sentinela, a pedra da floresta e a porta da Cripta.

### 4.41 Os 10 itens das subregiões (um por subregião)

Pedido do jogador: "Escolha os 10 melhores e faça" (das 30 ideias, 3 por subregião). Regras em `src/game/regiontools.js`
(funções puras, testadas em Node); telas em `src/ui/regions.js`, `src/ui/inventory.js`, `src/ui/sheet.js`, `src/ui/rest.js`;
luta em `src/game/combat.js` + `src/scenes/combat.js`. **Ferramentas** são uma bolsa à parte (`hero.tools`, no Inventário),
não ocupam espaço de equipamento; as duas peças de "amuleto" e a pistola ocupam.

| subregião | item | onde | o que muda |
|---|---|---|---|
| Baile das Máscaras | Máscara do Espelho (amuleto, 2.300) | mascareiro | 1× por luta, devolve ao rival a técnica que ele acabou de usar |
| Recife dos Naufrágios | Pistola de Pederneira (arremesso, 2.400) | contrabando | 1 tiro por luta (×2,4 do ataque à distância, fura 50% da armadura); na chuva a pólvora molha e falha; recarrega só dormindo em quarto de taverna |
| Feira dos Caminhos | Balança Viciada (650) | câmbio | na pechincha, mostra uma faixa de 2–10% que sempre contém o mínimo escondido; cada oferta com ela pode ser percebida (10%, 18%, 28%, 40%): pego, a banca fecha até amanhã |
| Necrópole | Mortalha (80, vendida até a vivos) | os mortos | vestida na entrada: quem dorme não acorda; quem está de pé só desconfia (abaixo); correr ou lutar rasga |
| Vale dos Uivos | Calendário da Anciã (1.200 + 2 presas) | a Anciã | 1× por semana, a lua anda ou volta um dia para o mundo todo (lobos, prateiro, Fera) |
| Bosque dos Cogumelos | Ampulheta de Esporos (3 Pós de Fada) | a fada | 1× por semana, ao perder: a luta não aconteceu (nada de ouro, fadiga, carga ou poção perdidos), mas 24 h passam; não vale nas provas |
| Posto do Gelo | Caixa de Gelo (2 presas + 1 ferro-estrela) | escambo | entregas dos pedidos ganham +1 dia e a carga não se perde numa derrota na estrada |
| Mosteiro | Pergaminho do Abade (220 + 18/nível) | o copista, depois de meditar, 1× por dia | no Mestre de Estilos, esquece a última técnica de um estilo e devolve os pontos |
| Vila dos Desterrados | Saco de Fundo Falso (700) + Mercadoria quente | Receptador | peça roubada fica "quente" 3 dias: vender chama a guarda; com estrela no mural, o portão revista e confisca; o Saco esconde uma; o Receptador esfria por 25% do preço |
| Templo do Sol | Espelho Solar (amuleto, 2.100) | culto | de dia, ao ar livre e sem chuva, o rival perde a primeira ação (ofuscado) |

- **Mortalha, por que a regra mudou.** A primeira versão fazia o morto acordado atacar ao ver o herói a 160 px. Como a
  Necrópole é vista de lado, não há como contornar ninguém: medido no navegador, passar por um acordado dava luta sempre, e o
  clique longe fazia o herói correr (o que rasga a mortalha). Agora, de mortalha, o acordado diz "Hm...?" e **desconfia** por
  2,2 s antes de atacar; longe dele, a desconfiança cai pela metade do tempo. Andando a 210 px/s, atravessar a janela de 2×160 px
  leva ~1,5 s: quem passa sem parar passa; quem para ao lado (ou volta) é descoberto. De mortalha, o clique longe não corre.
  Medido: de dia e de noite (5 acordados), atravessar andando = 0 lutas; parar ao lado de um acordado = luta em 3,4 s; sem
  mortalha, 1,9 s.
- **Pistola, números** (30 lutas por linha, dano em % da vida do rival; o golpe comum para comparar): nv 8 contra Kael 33% (29/30
  acertos) × 22%; nv 15 contra Selene 36% (27/30) × 20%; nv 22 contra Isolde 20% (29/30) × 10%; nv 30 contra Zara 22% (21/30) ×
  10%. Um tiro forte por luta, sem tirar o papel da arma.
- **Semana.** Calendário e Ampulheta usam `Game.weekOf` (semana 1 = dias 1–7); a tela diz o dia em que voltam.
- **Save.** `sanitizeTools`: ferramentas desconhecidas somem, contagens são limitadas ao máximo de cada uma, a semana e a lista
  quente são conferidas (peça que não existe mais sai da lista).
- **Testes.** `verify.js` seção "os 10 itens das subregiões" (62): compra de cada um, a regra de cada um (30 sementes no
  espelho), a pistola na chuva e no quarto × rua, a balança (faixa contém o mínimo, risco que não zera ao reabrir, banca fechada),
  a mortalha (raios, rasgo, a janela de desconfiança), calendário e ampulheta semanais, caixa de gelo numa derrota na estrada,
  pergaminho (só a última técnica), mercadoria quente (esfria em 3 dias, revista com e sem saco), sanitize, sons, legendas e
  desenho. `walk.mjs` passo "ferramentas" (1280×720 e 844×390): cada tela onde se compra ou usa um item, a revista no portão, o
  Inventário dentro da janela e o tiro com a pistola na mão.

### 4.42 Árvore própria do Morto-Vivo (Pontos de Cova)

Pedido do jogador: "As vertentes devem ter skill trees próprias, mas por enquanto vamos dar o foco na do zumbi" (primeira parte
da atualização dos zumbis; depois vêm as árvores sorteadas dos inimigos e o Zumberlênio). Regras em `src/game/sublineages.js`,
motor em `src/game/combat.js` (ganchos genéricos), IA em `src/game/ai.js`, tela em `src/ui/lineage.js`, luta em `src/scenes/combat.js`.

- **Pontos de Cova**, separados dos de linhagem: 3 ao despertar, +1 a cada 4 níveis a partir do 16 (nível 40 = 9, nível 75 =
  17). `hero.subBonus` (0–9) guarda os pontos de presente (o Zumberlênio dará +2). A árvore custa 25; com uma coroa, 19.
- **13 nós em rede 5 × 3** (Praga em cima, Carne no meio, Horda embaixo); cada nó pede um dos ligados numa coluna anterior.
  **Coroas** na coluna 4 (3 pontos): uma só por herói, e só com 12 pontos já gastos — a tela diz o motivo ("7/12").
- **Reenterrar** (2 Terras de Cova): desaprende tudo e devolve os pontos; as técnicas saem da barra.

| nó | custo | o que faz |
|---|---|---|
| Mordida Contagiosa | 1 | técnica de sempre (agora 1 ponto) |
| Gemido | 1 | puxa o alvo de 1–5 casas até colar; se já tem Praga, +1 camada |
| Fome Sem Fim | 2 | +6% de dano por camada de Praga (até +18%); com 3 camadas cada golpe cura 4% |
| Estouro | 2 | golpe que gasta toda a Praga: 7% da vida máxima por camada (até 21%), sem guarda |
| Peste Andante (coroa) | 3 | a Praga dura +2 turnos; com 3 camadas o vivo não bebe poção de vida |
| Braço Solto | 1 | arremessa o braço (2–5 casas); atordoa quem tem Praga; depois, Sem Braço (arma −30% por 3 turnos) |
| Fingir de Morto | 2 | esquiva o próximo ataque e guarda um crítico que passa pela guarda |
| Sem Dor | 2 | Atordoado e Apavorado não pegam; golpe de arma tira 10% menos |
| Carne que Não Cai (coroa) | 3 | um golpe mortal segurado por camada de Praga no oponente (até 3) |
| Mão da Cova | 1 | técnica de sempre; Enraizar agora dura 2 (com 1 a raiz sumia antes do alvo andar: bug antigo) |
| Horda | 2 | Lento + Horda: no turno do alvo, 3% da vida e uma camada de Praga |
| Devorar | 2 | só abaixo de 25% da vida do alvo; matar cura 30% |
| Rei da Cova (coroa) | 3 | a luta começa com o oponente Enraizado; carniçal e afogado deixam passar |

- **Gemido: puxar em vez de assustar.** A primeira versão dava Medo. A bot (9 rivais × 3 estilos × 30 sementes, n = 810, ±1,7%)
  mostrou o caminho da Praga 4–6 pontos abaixo dos outros: o Medo faz o alvo recuar sozinho a cada turno e o zumbi, de perto,
  gastava o turno seguinte voltando. O Gemido agora puxa (o mesmo `pull` do Poço de Gravidade, com desenho próprio).
- **IA do Estouro.** Com 1 camada ele rende pouco e apaga o bônus da Fome Sem Fim: a IA espera 2 camadas (com 3, é o golpe da vez).
- **Vitórias (n = 810 por linha)** — nível 40: vivo 45,1%, zumbi antigo (3 nós) 47,4%, Praga 43,6%, Carne 46,3%, Horda 46,9%;
  nível 60: 53,3 / 51,6 / 53,2 / 53,1 / 51,9%. A árvore não fica mais forte que não ser zumbi; cada caminho tem a sua vez.
  O Estouro barato (10 PM, recarga 4) foi testado e desfeito: com Gemido e IA consertados, o custo original já empata.
- **Save v4.** `migrateCova` devolve aos pontos de linhagem o que os 3 nós antigos custavam (2, 2 e 3); um zumbi antigo de nível
  18 começa com −1 de Pontos de Cova a pagar (a tela mostra 0 e espera o próximo nível).
- **Testes.** `verify.js` seção "árvore do Morto-Vivo" (38): estrutura, pontos, coroas, Reenterrar, migração, cada regra de
  combate, Gemido puxando, a IA (Estouro com 1 × 3 camadas em 40 sementes) e a tela. `walk.mjs` passo "cova" (1280×720 e
  844×390): a rede, a coroa fechada com o motivo, aprender, Reenterrar e uma luta inteira de zumbi pela IA.

### 4.43 Árvores sorteadas nos zumbis e vampiros inimigos

Pedido do jogador: "todo zumbi com quem vamos lutar deve ter a skill tree evoluída em um ponto aleatório, o mesmo com vampiros".
Regras em `src/game/sublineages.js` (`Game.rollTree`, `Game.foeTree`, `Game.foeTreeRange`, `Game.foeTreeInfo`, `Game.foeTreeLine`).

- **Quem:** moradores da Necrópole e a Rainha Morwen (árvore do Morto-Vivo); vampiros da rua à noite e o Krag, rival do Sangue
  (Sangue Antigo). O Conde Valdric, sem árvore, segue com a regra antiga da criatura.
- **Quanto:** de um piso a um teto que sobem com o nível. Morto-Vivo: teto 1 + nível/6 (até 13); Sangue: 1 + nível/10 (até 10);
  piso = metade. Sempre começa pela raiz; cada nó pede um ligado já aprendido; uma coroa só. A coroa do inimigo pede árvore de 12
  pontos contando a própria coroa — com "12 gastos antes", o teto de 13 nunca chegava lá (o teste pegou: 0 coroas em 720 sorteios).
  Resultado: 4,5% dos zumbis no nível 66, 12,5% no 75. Senhor da Noite só com a árvore inteira.
- **Legível:** cada inimigo tem uma fileira favorita (60% das escolhas): mais da metade dos nós fica nela ("um zumbi da Horda").
- **Sempre o mesmo:** a semente é o inimigo (o morador pela casa dele, não pelo dia; o Krag pelo id, igual em todo save).
- **Prêmio:** +5% de XP e ouro por ponto na árvore.
- **Sem dobra:** o morto com a vertente não soma a Praga da criatura (40%) à da vertente (35%); o vampiro com árvore usa a regra
  da linhagem (Sede em todos; Névoa só com o nó), em vez da regra fixa de criatura em que todo vampiro virava névoa.
- **Tela:** o cartão do vampiro mostra um chip por nó e o prêmio; o morto vem correndo, então a luta abre com uma legenda da árvore;
  guia "Inimigos com árvore" com as faixas tiradas da mesma conta.
- **Bots (herói com a IA duelista, 3 estilos × 60 sementes, n = 180 por linha), vitórias antes → depois:** vampiro 61,7 → 66,7%
  (nível 10), 69,4 → 71,7% (25), 64,4 → 60,6% (40), 56,7 → 46,1% (60), 45,0 → 48,9% (75); morto 65,0 → 67,2%, 77,8 → 78,9%,
  76,1 → 74,4%, 78,9 → 69,4%, 76,7 → 71,7%. Cedo fica um pouco mais fácil (sem Névoa garantida); do meio para o fim, mais duro, e o
  prêmio acompanha (+25% a +50%).
- **Testes:** `verify.js` seção "árvores sorteadas" (9): o sorteio em 720 casos (raiz, pré-requisitos, coroa, teto, barra ≤ 6,
  prêmio), faixas, fileira favorita, mesma árvore em dias diferentes, regras sem dobra, Névoa só com o nó, bots e a tela.
  `walk.mjs` passo "rua": o cartão com um chip por nó, sem nada vazando, nos dois tamanhos.

### 4.44 Arma secundária (arco, besta e peças únicas nas costas)

Pedido do jogador: "Adicione arma secundária no jogo, para arcos, bestas e itens únicos, gasta um turno para trocar de arma, inimigos
também devem poder trocar de arma e devem ter estratégias quanto mais fortes [...] arcos devem ter limites de 10 disparos por partida
e bestas 3". Escolhas confirmadas com "tudo recomendado": o arremesso segue com o próprio botão; arco na mão é permitido, com 10
flechas, e sem flecha bate como porrete fraco; os feitiços básicos ficam num grupo próprio, fora da barra de 6 (§4.45, próxima etapa).
Regras em `src/data/items.js` (classe `xbow`, `AMMO`, `DRY_CLUB`, `UNIQUE_ALT`, `D.altOk`, `D.ammoOf`), `src/game/arsenal.js`
(regras das peças únicas, secundária dos oponentes), `src/game/combat.js` (opção `swap`), `src/game/ai.js` (`swapScore`).

- **Espaço novo:** "Secundária" no boneco (11 espaços, 6 linhas). Só cabe arco, besta ou peça única (`D.altOk`). Na bolsa, o botão
  "Nas costas" a põe lá; no boneco, "Trocar de mão" troca mão e costas (fechado se a arma da mão não cabe nas costas). Arrastar
  para o espaço também vale.
- **Trocar gasta a vez** (`ENDS_TURN.swap`): botão "Trocar" na barra de ataque, tecla Q, L3 no controle (LB e RB são Correr).
  A barra mostra o que vem e a munição ("Besta · 3/3").
- **Munição por luta:** arco 10 flechas, besta 3 virotes, cheia de novo na luta seguinte (como os arremessos). Golpe comum e técnica
  de alcance gastam um disparo; o pesado gasta quando sai. Sem munição, a peça vira porrete de 1 casa, com Força e 45% do dano
  (`DRY_CLUB`); o botão diz "sem virotes · porrete" e o número fica vermelho.
- **Besta (5 níveis, na ferraria como 3ª oferta do dia):** a arma de abrir a luta. Alcance 2–6, tiro 1,6× e atravessa 35% da
  armadura, recua 3 casas. Por que tiro forte e não só dano alto na peça: do nível 15 em diante o atributo pesa mais que o dano da
  peça, e a besta viraria um arco qualquer; o multiplicador do disparo vale em todo nível.
- **Peças únicas (só na secundária ou na mão):** Chicote do Domador (Gorkhal, 720) arranca a arma do oponente com golpe comum que
  acerta; ele luta de punhos até gastar um turno com "Pegar a arma" (o botão pulsa em brasa); volta a arrancar 3 turnos depois.
  Tocha de Guerra (Porto, 240): acesa na mão, a criatura da noite à frente perde a regra própria (Névoa, Fome, Abraço...) e o golpe
  tem 30% de queimar. Arco do Sopro (Sylvaneth, 1500): sem flecha, cada tiro custa 10% da mana máxima.
- **Oponentes:** quanto mais alta a categoria, mais gente leva secundária (bronze 0%, depois 25/45/60/75%); 14 rivais têm uma
  escolhida à mão (7 com arco, como Kael e Aelin; 7 com besta, como Vex e Hilda). A IA troca para atirar quando o herói está longe e volta para a
  arma da mão quando ele cola. Bug achado nos bots e corrigido: Aelin trocava um arco carregado por um arco seco das costas quando
  colada (2,96 trocas e 9,6 tiros por luta → 0,63 trocas e 12,1 tiros).
- **Tela e cena:** a peça das costas aparece desenhada nas costas (corpo do rascunho e boneco antigo); o golpe vira "Atirar" com o
  alcance; texto flutuante quando a munição fica baixa; "Desarmado!" com faíscas e o punho na mão; avisos na primeira vez
  (`combat_swap`, `combat_dry`, `combat_disarmed`); guia "Combate → Arma secundária" (7 verbetes).
- **Sons:** reaproveitados, nenhum gravado novo: `arrow_shot` mais grave (0,72) e `latch` (1,7) para a besta; `bag_rummage` para
  as costas; `clash`/`whiff`/`rubble` no desarme; `fire`/`growl` na tocha; `pickup`/`equip` ao pegar a arma.
- **Bots (`tests/bots.js --parity --runs 20`, 44 rivais, vitórias do herói antes → depois):** hábil 74,7 → 73,9%, médio 59,7 →
  58,5%, descuidado 32,8 → 32,1% (os rivais ficaram um pouco mais duros com a secundária). Tabela de paridade (72 casas): diferença
  média de 2,4 pontos.
- **Testes:** `verify.js` seções da arma secundária (regras, IA, tela; 62 verificações) e a da IA com arco seco nas costas.
  `walk.mjs` passo "secundaria": Nas costas, Trocar de mão fechado/aberto, botão Trocar com a munição, Q gasta a vez e vira
  Atirar, luta até o fim, nos tamanhos de computador e celular; o boneco de 6 linhas cabe sem rolar a janela em 1280×720.

### 4.45 Rei da Cova: a porta dos 3 mortos é luta obrigatória

Pedido do jogador: "Se você matar 3 zumbis não deveria ser possível negar a luta com ele". Antes, o 3º morto da noite abria uma
janela com Lutar / Ajoelhar / Fugir. Agora (`src/ui/regions.js`, `kingComes`) a terra treme, o Rei fala uma linha e a luta começa
sozinha, como a do morador que alcança o herói: o primeiro golpe é dele (`charged`), seja qual for a agilidade. Se o herói sair da
Necrópole antes (a tampa fica chamada até o sol nascer), bater na cripta traz o Rei batendo do mesmo jeito. Ajoelhar saiu (era outra
forma de recusar a luta); o Morto-Vivo continua vindo pelo rito da Rainha ou pela cova de presente depois de vencer o Rei. Perder
continua sem transformar: Mordida Real por 3 dias.

### 4.46 Armas de osso do Rei: o material e o Trovão de raio roxo

Pedidos do jogador: "Como está o modelo do martelo de kharzum de osso? Os raios devem ficar roxos" e depois "o roxo deve ser mais
forte pro escuro, deve passar a mesma imponência [do Trovão], faça uns detalhes pretos". Antes, a cópia de osso (`ob_…`) era desenhada
igual à arma de origem (só o nome mudava) e no inventário caía no ícone de linha.

- **Material** (`src/render/weapons.js`, `boneArt`): a arma é pintada como sempre dentro do carimbo e cada pixel vira um de 3 tons de
  osso pela luz; contorno continua tinta; pedras e cristais (cores fortes fora do dourado) viram a cor do encantamento preso (Praga
  verde sem encantamento). Por cima, só dentro da silhueta: linhas de crescimento, poros, uma rachadura, cabo de vértebras; atrás do
  pomo, o nó de articulação. Custo medido: 1–7 ms uma vez por arma e tamanho, ~0,3 ms por quadro depois. A luz que se mexe (`live`)
  sai na cor do encantamento preso.
- **Trovão de Kharzum de osso** (`boneTop`): anéis do cabo, faces e uma placa no centro voltam em preto (`#17121c`), com 4 rebites e
  rachaduras pretas; o raio é roxo fundo (`#6e22d6`) de contorno quase preto, fio roxo claro (nunca branco). Faíscas roxas com contorno
  preto (desenho por cima: luz somada de roxo escuro some no fundo escuro) e brilho roxo.
- **Onde aparece**: na mão do herói (`R.equipLook` marca `bone`), no Rei (`src/scenes/combat.js`, `lookOf`: as regras usam a peça de
  molde, o boneco dele sai em osso), no ícone do inventário/loja/espólio (`iconURL`), e o desarme tira a marca.
- **Testes**: verify (faíscas, brilho e raio roxos só na cópia; tons do osso; marca no `equipLook`), walk `rei` (o Rei segura o
  Trovão em osso, o herói o de ouro — falha no código anterior), walk `osso`.

### 4.47 Ligas nunca trancam por nível alto; o arcanista abre pela divisão OU pelo nível

Pedido do jogador: "Você deve poder fazer ligas mesmo se passar o nível delas, estou bloqueado de fazer encantamentos das sombras
só pq cheguei no nível 60 antes de fazer a liga élfica".

- **O que estava**: a liga já aceitava herói acima do nível (só pede o nível mínimo e a coroa anterior), mas duas coisas faziam o
  jogador mais forte parecer trancado: o arcanista só fazia Pacto Sombrio e Bênção Solar depois da divisão Raiz (a ordem, não a
  força), e a arena mostrava um cadeado com "Teto da arena: nível 25" a um herói de nível 60, que lia como "nível alto demais".
- **Agora**: `Game.enchantOpen` (`src/game/enchant.js`) abre o encantamento pela divisão aberta OU pelo nível em que essa divisão
  começa (Raiz → nível 20; Bronze → nível 7). O motivo diz os dois caminhos; o guia diz "a partir de Raiz ou do nível 20". Na arena
  (`src/ui/sheet.js`), acima do teto o chip vira "Acima do nível: liga aberta" (sem cadeado) e explica que a experiência da arena
  fica guardada até a divisão aberta alcançar o nível do herói.
- **Medido**: nível 60 sem liga nenhuma → Pacto e Bênção com o botão ligado (120 de ouro), em 1280×720 e 844×390; nível 60 com a
  coroa do Porto → os 3 rivais da Raiz abertos e a luta começa; nível 15 sem a Clareira → o Pacto espera, com o motivo novo.
- **Testes**: verify (4 checagens novas na seção encantamentos), walk `ligas`.

### 4.48 Forja anã: a batida lida na hora certa e o Ofício de forja

Pedido do jogador: "As runas para armadura (dos mineiros) estão muito difíceis de pegar grau maior que I, faça o minigame ir ficando
mais fácil conforme a experiência de forja".

- **Duas causas, medidas**: (1) o botão "Bater" disparava no `click`, que só chega quando o dedo SOBE ou a tecla volta; cada batida
  era avaliada ~70–100 ms atrasada, e a marca já tinha passado do miolo. (2) As janelas são estreitas: na terceira batida o ponto
  dourado dura ~70 ms e o miolo ~35 ms.
- **A batida**: `src/ui/runes.js` lê o `pointerdown`/`keydown` (Espaço, Enter ou a tecla de confirmar) com o carimbo do próprio evento
  (`e.timeStamp`), que vale se tiver chegado há menos de 250 ms; o `click` que vem depois é ignorado (sem batida dupla — um bug que
  o walk `runas` pegou na primeira versão: o botão ainda tinha o `onClick` antigo e um clique contava duas vezes).
- **Ofício de forja** (`D.forgeRanks`, `D.forgeEase`, `D.forgeXp` em `src/data/runes.js`; `Game.forgeRank/forgeEase/forgeXpFor` em
  `src/game/runes.js`): cada forja dá 3 + a soma das notas (0–2 por batida; errar todas ainda dá 3). Seis postos — Aprendiz (0),
  Ajudante de Fole (5), Malhador (12), Ferreiro (22), Mestre-Ferreiro (35), Mão de Kharzum (50). Cada posto: ponto dourado +15% e
  marca +10% mais lenta; no último, ×1,75 e ×1,5. Guardado em `hero.forgeXp` (save antigo começa em 0; lixo ou negativo vira 0).
- **Na tela**: chip do posto no alto do martelo e na aba da forja (com quanto falta); o resultado mostra "+N de ofício", a barra até o
  próximo posto e, ao subir, a frase "Agora você é X: o ponto dourado fica Z% maior e a marca P% mais lenta" + o som `levelup`
  (reusado; legenda própria "Subiu de posto na forja" — `Audio.play` aceita `caption` com texto). Guia, página Runas.
- **Simulado** (`erro ~ N(0, σ)` + atraso; % de grau II ou melhor / % de grau III):

  | Jogador | antes | depois, Aprendiz | Ferreiro (posto 3) | Mão de Kharzum |
  |---|---|---|---|---|
  | iniciante (σ 90 ms) | 37 / 5 | 35 / 4 | 75 / 22 | 92 / 42 |
  | celular (σ 60, +60 ms) | 34 / 4 | 58 / 12 | 94 / 46 | 99 / 72 |
  | médio (σ 45) | 58 / 11 | 74 / 21 | 98 / 66 | 100 / 88 |
  | bom | 86 / 33 | 91 / 40 | 100 / 87 | 100 / 98 |

  ("depois" já sem o atraso do `click`; fica ~20 ms de tela.) Forjas até o posto, simuladas com a experiência real: Ferreiro em
  3,4 (hábil) a 4,4 (iniciante); Mão de Kharzum em 6,9 a 8,7 — cada forja custa ouro e Ferro-Estrela, então o ofício acompanha o jogo.
- **Testes**: verify (16 checagens novas em runas: postos, folga, experiência por sessão, save, a batida no `pointerdown`), walk
  `runas` (batidas 2·1·2 pelo botão e pela tecla), browser com `?qa=1` (largura 0,26 → 0,299 e ciclo 1,8 s → 1,98 s no posto 1;
  apertar e soltar o mouse conta uma batida só).

### 4.49 Grevas, saiote e calças que aparecem no boneco

Pedido do jogador: "As grevas/ calça ficam invisíveis nos personagens".

- **Causa** (`src/render/body.js`, medida em fotos antes/depois): a peça chegava ao boneco em todas as cenas, mas (1) a greva era a
  MESMA placa lisa que a armadura média/pesada já pinta na canela quando o espaço das pernas está vazio — com armadura pesada nível 2,
  com e sem grevas nível 2 davam o mesmo desenho, pixel por pixel; (2) com a leve, o bronze do nível 0 (grevas e saiote) é quase a cor
  da pele morena.
- **Agora**: a greva tem o desenho dela (`greave`, `kneeCop`): joelheira em cúpula (pintada na coxa e na canela, inteira em qualquer
  ordem), forro de couro escuro aparecendo nas bordas, crista no meio da canela e duas correias atrás da panturrilha. O saiote
  (`pteruges`) virou seis tiras de metal sobre forro escuro, com o vão entre elas. As calças já liam bem (cor do herói escurecida).
  Tudo é assado no atlas do corpo (uma vez por combinação), sem custo por quadro.
- **Testes**: verify (6 checagens na seção equipamento), fotos da praça e da luta (herói de pesada + grevas 2 contra Thalassa, que
  usa grevas 1) e de 4 origens × 2 sexos.

### 4.50 Rei da Cova, porta 1 (segunda versão): três mortos chamam o Rei de verdade

Relato do jogador: "Eu lutei contra três zumbis e mesmo assim não fui forçado a lutar contra o ZUMBERLÊNIO". A cadeia de verdade
(morto acordado pega o herói → luta → resultado → volta à Necrópole → `U.afterFight` → `kingComes`) foi rodada no navegador.
O teste de caminhada antigo pulava essa cadeia: chamava `regionWin` três vezes direto. Três causas, todas consertadas:

| Causa | Onde | Antes | Agora |
| --- | --- | --- | --- |
| Outro morto pega o herói durante a entrada do Rei (o tremor de ~2 s) | `src/scenes/region.js` | De noite os cinco andam: a cena virava a luta com ele e o Rei desistia de sair | Com o Rei chamado, nenhum morto pega o herói: eles param e olham. A volta de qualquer luta tem 1,2 s de fôlego. Um pulo que começou antes do chamado é desfeito |
| Cada luta na Necrópole passa 2 h no relógio | `src/game/king.js` | Contava só na MESMA noite (20h–6h): lutas começadas de madrugada viravam o dia e a conta sumia | Os mortos se SOMAM, de dia ou de noite, até o Rei sair |
| De dia dois mortos andam (três dormem nas covas) | idem | Morto vencido de dia não contava | Conta. No 3º o Rei sai na hora, mesmo com sol |

Regras de agora:
- **Chamado (pend):** fica guardado até a luta com o Rei acontecer.
- **Uma luta com o Rei por jornada (6h–6h).** Se ele já lutou nesta, três mortos novos ficam esperando. Ele vem assim que o herói
  pisar na Necrópole na jornada seguinte (antes da Máscara de Osso).
- **Depois de cada luta com ele, a conta recomeça do zero.**
- **Save da primeira versão:** um `call` sem luta vira `pend`, e `kn` sai (`kst`, em king.js).

Medido no navegador (`?qa=1`, 1280×720):

| Início | Lutas | Relógio | Resultado | Erros |
| --- | --- | --- | --- | --- |
| 22h | 3 mortos | 22h → 4h | Luta com Zumberlênio, golpe dele primeiro | 0 |
| 9h (de dia) | 2 acordados + 1 que dormia | 9h → 15h | Luta com Zumberlênio: "Nem o sol me segura" | 0 |

Testes em `tests/verify.js` (seção "Rei da Cova: as duas portas"): 3 de dia chamam; o caso do jogador (2 de dia + 1 de noite);
a conta soma entre noites; espera na mesma jornada (3h da madrugada seguinte incluída); o save da 1ª versão; os mortos param
com o Rei chamado.

### 4.51 Arma de osso nas costas continua de osso

Relato: "O martelo de osso, se nas costas, volta a ficar normal". A secundária pendurada (#116) era desenhada sem o boneco
(`RW.draw(…, null, null)`), e o osso de `R.Weapons.draw` vem de `pup.equip.bone`.

O conserto:
- `R.equipLook` passa a levar `alt.bone` e `alt.ench` (o encantamento preso, de `hero.enchants`; na luta, de `f.altEnchant`).
- `R.altPup` monta o "boneco" mínimo que o desenho lê.
- Os dois desenhos das costas (boneco por código e arte do corpo) pintam a de osso em osso, com as pedras na cor do encantamento.
- Secundárias que não são de osso seguem como antes.

Antes e depois na praça: o Trovão de ouro nas costas virou o Trovão de osso com o raio roxo.

### 4.52 Fundos sem corte, anel do Imperador no dedo, janelas atrás de quem passa

- "Alguns fundos estão cortados": os cenários em ladrilho passaram a usar `AoB.stampRow` (borda no pixel inteiro, sem fresta),
  a tela do ladrilho é medida pelo tamanho real, e as nuvens da arena e da rua entram entre o céu e o cenário.
- "Pq o anel do imperador se equipa no amuleto?": `c_anel` é do espaço `ring`; saves antigos migram sem perder nem duplicar.
- "As janelas ficam na frente do corpo dos personagens": janelas são pintadas atrás de quem passa (pessoas e bois da carroça).

### 4.53 Jogos de tempo: o aperto vale quando o dedo desce

Relato: "O ambiente bicos tem um delay para funcionar, o que faz com que eu sempre perca no minigame".

Causa: Bicos, a armadilha do bosque e o roubo das bancas julgavam no `click` do botão, que só sai quando o dedo sobe, com o
ponteiro ainda andando. A forja já lia a descida (não mudou).

O conserto:
- `UI.onPress` (pointerdown) e `UI.pressKeys` (descida da tecla, subida engolida) nos três jogos; no roubo, tocar na barra também vale.
- `AoB.trail`: vale o que esteve na tela nos `AoB.PRESS_LAG` = 30 ms antes do aperto (o atraso normal de tela e toque), e o
  ponteiro para onde valeu.

Medido com toques reais (CDP, 844×390, dedo 110 ms na tela), tocando no meio da faixa:

| | antes | depois |
|---|---|---|
| Bicos | 0/15 | 15/15 |
| Armadilha | 2/9 | 9/9 |
| Roubo | 0/6 | 6/6 |

Tocando fora da faixa: 0 acertos nos três. Jogador simulado (mira o meio, erro de mão de 50 ms): 1ª rodada dos Bicos 96%,
5ª 61%; a armadilha mais difícil 50%. O jogo continua pedindo mira nas rodadas rápidas.

### 4.54 A aura do encantamento segue o formato da arma; sai a elipse dos lutadores

Antes, o brilho do encantamento era um tubo reto no eixo da arma: no machado corria pelo cabo e deixava a lâmina de fora; no arco
flutuava em diagonal. Agora sai do desenho de cada peça (`R.Weapons.aura`, `src/render/weapons.js`): a silhueta da lâmina ou da
cabeça vira um halo no formato exato dela, atrás, e um contorno por onde a energia corre, na frente (cada encantamento do seu jeito:
labaredas, geada, arcos, correntes). As partículas nascem desse contorno e o cabo, na mão, fica de fora. Vale também para os punhos.
A aura é calculada uma vez, quando o boneco é criado. Custo medido (celular simulado, CPU 4×, sem GPU): cerca de 1 ms a mais por
quadro por lutador encantado.

A elipse translúcida atrás de cada lutador (a "aura do estilo de luta", dourada nos campeões) foi retirada: ficava sempre visível e
lia como um símbolo sem sentido. O estilo continua na barra de recurso, e os campeões continuam com a capa e a corrente.

### 4.55 Vigília, parte 1: a árvore da Chama

A árvore de 6 nós da Vigília saía dos pontos de linhagem e só somava bônus. A nova tem pontos próprios, um recurso próprio e três
caminhos que se jogam de jeitos diferentes. (A parte 2 está em 4.56; a Ordem, parte 3, fica para depois.)

**Chama** (0 a 5, começa em 1). Guardar acende uma; apanhar acende no máximo uma por rodada. Cada Chama dá +3% no dano e −3% no
que se leva. As técnicas gastam Chama, então há a escolha entre segurar o bônus e usar a técnica.

**Pontos de Vigília:** 3 no nível 8 e +1 a cada 5 níveis (16 no 75). Raiz (Castigo) e 12 nós em três fileiras; uma coroa só, com 6
pontos gastos. No nível máximo cabem cerca de dois caminhos, nunca a árvore toda. "Reacender" desaprende tudo por 3 Lágrimas.

| Caminho | Nós | Coroa |
| --- | --- | --- |
| Aurora (ataque) | Marca da Aurora (Alumiado: +15% de dano e ele não se esconde), Lança Solar (queima a Chama), Meio-Dia | **Amanhecer:** pede 4 de Chama; o dia nasce na arena, a noite e a lua perdem a força, +20% de dano até o fim |
| Vela (defesa) | Vigília (guardar cura), Acender Vela (cura quem acendeu, queima criatura sombria), Santuário | **Último Vigia:** uma vez, o golpe mortal deixa de pé com 10% e a Chama cheia |
| Lanterna (controle) | Luz Cegante, Olhos da Vigília (vê o plano do rival), Farol (cala) | **Anjo Guardião:** a cada 3 turnos golpeia de qualquer distância |

**Ver o próximo golpe** só vale porque o rival decide antes e mantém o plano se ainda puder (`src/game/combat.js`, `peekFoe`): quem
lê pode sair do alcance, guardar ou calar. **Criaturas sombrias** (`Game.isDark`): vampiros, mortos, seres das sombras,
lobisomens e quem carrega o Sangue ou as Sombras.

**Na tela:** cinco labaredas sob as barras (cheia ou apagada muda a forma e a cor), a vela no chão derretendo a cada turno, o
amanhecer repintando o céu com um esmaecimento de 2 s (`R.Arena.dawnTo`), o plano do rival num selo sob a vida dele, e som, gesto,
cor e palavra para cada técnica. No celular, a barra de ações passa a caber em uma fileira a partir de 844 px de largura (antes
quebrava em duas ou três e tapava as pernas dos lutadores e a vela).

**Save v5:** quem já era da Vigília recebe de volta os pontos de linhagem gastos, mantém o Castigo e é avisado uma vez na praça.

**Equilíbrio** (bots, árvore de um caminho, mesmo herói e estilo, contra as outras três linhagens, 1440 lutas por linha):

| | nível 30 | nível 60 |
| --- | --- | --- |
| Vigília antiga | 76,2% | 75,7% |
| Aurora | 77,4% | 73,8% |
| Vela | 79,6% | 73,5% |
| Lanterna | 70,3% | 76,4% |
| Natureza, para comparar | 79,0% | 76,9% |

A meta era dar identidade sem passar do topo anterior. Os bots não jogam os Olhos da Vigília como uma pessoa jogaria (não mudam a
jogada ao ler o plano), então a Lanterna na mão de um jogador atento tende a render mais que o medido.

### 4.56 Vigília, parte 2: o rito que atravessa a noite e o Presente do Poupador

**O rito** (`src/game/vigil.js`) custa 8 Essências Vampíricas, gastas só na vitória. São quatro lutas separadas, ligadas pela cena:
três sombras (anoitecer, meia-noite, madrugada) e, ao amanhecer, Seraphiel. A vida passa de uma luta para a outra (+20% entre
elas). Há uma **chama de 3 pavios**: as sombras usam o *Sopro Frio*, avisado um turno antes; Guardar protege, Atordoar
interrompe, e sem pavio o rito acaba. Cada onda vencida acende uma fileira de velas. No fim o relógio vai para as 6 h. Quem já
era da Vigília refaz o rito sem pagar, para receber o Presente.

**Seraphiel** desce com o nascer do sol, com asas e máscara de luz. Na metade da vida abre as asas (barreira e Santuário).
Vencida, ela se curva e sobe: não morre. Ela **não tem cura**: na primeira versão tinha, e um herói de defesa empatava no teto de
60 rodadas e perdia o rito.

**Presente do Poupador:** a arma da mão vira a versão consagrada (marfim e ouro, runa na lâmina), levando encantamento e runa de
ferreiro. Pacto Sombrio vira Bênção Solar, e a arma consagrada passa a recusá-lo; os demais encantamentos continuam livres. Sem
arma que possa receber (punhos, osso do Rei), o Presente fica guardado.

- **Poupar** (só com a arma na mão) gasta o turno e tem recarga de 2. A chance é baixa: vida cheia 1%, metade 7%, um quinto 16%,
  um décimo 20%; chefe e campeão, metade disso. O botão mostra a chance.
- Cada poupado dá ao herói, para sempre, **+1 de agilidade** (passa do máximo) e **+2% de dano contra criaturas sombrias**.
- Criaturas sombrias e ritos não podem ser poupados.

**Equilíbrio do rito** (bots jogando as quatro lutas seguidas, 40 por linha; "hábil" sempre guarda no sopro, "médio" lembra 2 de
cada 3 vezes):

| | nível 8 | nível 16 | nível 28 | nível 45 |
| --- | --- | --- | --- | --- |
| hábil, pior a melhor estilo | 98–100% | 100% | 100% | 57–100% |
| médio, pior a melhor estilo | 83–100% | 95–100% | 93–100% | 48–98% |

Antes de tirar a cura do anjo, a Muralha hábil fazia 0% no nível 28. Quem ignora o aviso do sopro perde quase sempre nas ondas.

**Armas nas costas:** arco, lança e outras secundárias passaram a ficar na diagonal, com a ponta atrás do ombro e nada abaixo da
cintura (antes o braço de baixo do arco aparecia entre as pernas). Há um teste para isso em `tests/verify.js`.

### 4.57 Vigília, parte 3: a Ordem, as rondas noturnas e a loja das Lágrimas

Proposta aprovada: "Ordem da Vigília: uma guardiã dá rondas noturnas, e as Lágrimas compram relíquias e a cor das asas."

Regras em `src/game/order.js`, a cena em `src/scenes/ronda.js`, o desenho em `src/render/order.js`, a tela em `src/ui/order.js`.

**A Guardiã Hélia** fica na praça das 20h às 6h, entre o Mercado Arcano e o Mestre de Estilos. Quem não jurou a Vigília ouve
uma recusa. É **uma ronda por noite**, e as três se revezam pelas rondas concluídas (quem falha repete a mesma):

| ronda | o que se faz | paga | +1 Lágrima se |
| --- | --- | --- | --- |
| Os lampiões | acender cinco lampiões; uma sombra vai apagar o que ficou mais longe, e foge de quem chega perto | 3 | ela não apagar nenhum |
| Levar para casa | acompanhar alguém da Arena ao Portão (a pessoa só anda com você por perto) e iluminar a viela certa antes de passar | 3 | a primeira viela iluminada for a certa |
| Quem não tem sombra | quatro encapuzados, dois clarões: gente projeta sombra na parede, o vampiro não; depois apontar | 4 | gastar um clarão só, ou nenhum |

Cada ronda acaba numa luta na rua. A luta de ronda **não gasta horas** (senão amanhecia no meio dela). Perder a luta, apontar a
pessoa errada, amanhecer ou sair da cidade perde a ronda daquela noite.

**Patentes:** Pavio (0), Chama (3 rondas, dá as Asas da Alvorada), Farol (7), Aurora (12).

**Loja** (também aberta pela aba Linhagem, só para olhar e comprar):

- Relíquias (não se sorteiam, não se vendem): *Pavio Eterno* (8, começa com 3 de Chama), *Selo da Aurora* (10, criatura
  sombria começa Alumiada), *Rosário de Cera* (10, cada Chama gasta cura 4%), *Espelho de Prata* (14, guardando, 40% do dano
  que passa volta em luz).
- Asas (só aparência, menores que as de Seraphiel): Alvorada (grátis), Prata (4), Anil (5), Rubi (6, Farol), Crepúsculo (8,
  Aurora). Renunciar à Vigília as guarda; jurar de novo as devolve.

**O vampiro da terceira ronda** usa a árvore do Sangue Antigo, como os da rua. A primeira versão sem ela valia as regras do
Conde (cura maior e Névoa de graça): o perfil cuidadoso fazia 50–75% e o descuidado 0% num herói de defesa de nível 28.

**Equilíbrio das lutas de ronda** (robôs, 60 lutas por linha, pior a melhor estilo, sem relíquias):

| | nível 8 | nível 16 | nível 28 | nível 45 |
| --- | --- | --- | --- | --- |
| hábil | 88–100% | 87–100% | 95–100% | 85–100% |
| médio | 83–100% | 73–100% | 88–100% | 63–100% |
| descuidado | 60–100% | 47–100% | 60–100% | 27–100% |

O ponto mais duro é o descuidado de nível 45 nos lampiões com o estilo Colosso (27%). Os vampiros da rua, medidos do mesmo
jeito, ficam em 35–100% para o descuidado.

### 4.58 Rei da Cova: a luta em cena (coroa, súditos, arma e cabeça)

Proposta aprovada: "Fechar o Rei": o que a luta mostra, não só o que ela faz. O desenho segue o esboço v3 aprovado ("Coroa de ossos... pode começar"). Regras e portas estão em 4.50 e nos itens 115a–115c do histórico; aqui o desenho e o som.

Desenho: `src/render/body.js` (`drawBoneCrown`, em duas camadas; `_lostHeadArt`) e `src/render/gladiator.js` (`riseAt`, `drawLoose`, `loseHead`, `_headStep`). Cena: `src/scenes/combat.js` (`kingIntro`, `drawKingArm`, `drawMounds`, `minionEvent`, `crownEvent`, `headFalls`).

- **Coroa:** aro escuro com dois filetes de ouro e pedra verde, torta, com dedos de osso de alturas diferentes. A fileira de trás é desenhada antes da cabeça e a da frente depois do cabelo: a crista amarela passa no meio. A crista faz parte dele e nunca some.
- **Abertura (4,3 s):** ele sai de um monte de terra de mãos nuas (`pup.unarmed`), ergue o braço, a cópia de osso da arma do herói sobe do chão de pé (três estalos), voa para a mão dele, e ele ri: "HAHAHA! GOSTOU? É SUA." (texto e risada gravada). Vale para todas as armas; a soqueira também sai em osso (`Weapons.fist`, etiqueta `bone`).
- **Súdito:** morto cinza-esverdeado, de trapos e mãos nuas, com aparência própria. Não copia o look do Rei: o focinho é escolha do jogador, e o Zumberlênio é a única exceção. Sai de um monte de terra no meio do caminho e leva os golpes de perto no lugar do Rei (evento `minion`: `rise`, `hit`, `fall`, `bite`); a regra mora em `src/game/combat.js` (`shielded`). Recebe luz como os dois lutadores.
- **Coroa Bumerangue:** a coroa sai da cabeça, acerta na ida, passa do alvo, acerta na volta e pousa de novo (1,02 s). O segundo golpe da fila espera a coroa voltar.
- **Bafo Real:** nuvem verde da boca até o alvo, com o gesto de grito (antes saía como golpe de arma).
- **Perdeu a Cabeça:** o estado `headless` solta a cabeça do pescoço. É a cabeça dele (rosto, cavanhaque, crista e coroa); ela voa para trás, quica até três vezes, rola, termina de pé, meio tombada, e reclama do chão: "MINHA CRISTA!". No pescoço fica o corte com o osso.
- **Sons:** `king_laugh` (duas risadas, Mixkit 421 e 409), `bone_crack`, `bone_fall` e `head_thud`. `rubble`, `equip`, `swing_*` e `growl` são reaproveitados.
- **Guia:** a seção "O Rei da Cova" tem "Na luta" (`src/ui/lineage.js`).

Teste: `tests/walk.mjs`, passo `reiluta`: sobe de mãos nuas, a arma sobe do chão e chega à mão ainda na abertura, a coroa e a crista estão lá, o súdito não tem focinho nem coroa e leva os golpes, a coroa voa e volta, e a cabeça para no chão perto do corpo.

### 4.59 Dicas no toque e barras finas

No celular não existe "passar por cima". Tocar num botão da luta abria a explicação junto com a ação e ela tapava o golpe; num ícone de estado, a explicação sumia quando o dedo saía. Regra atual (`src/core/ui.js`, `_touchTips`):

- **Botão da luta:** tocar age, sem abrir nada. Segurar (0,4 s) mostra a explicação, e soltar **não** age.
- **Botão travado, ícone de estado e selo:** tocar mostra a explicação; ela fecha no próximo toque (ou em 6 s).
- **Botões fora da luta, mouse e teclado:** como antes.

A barra fina (mana e recurso de estilo) no celular deitado passou de 0,8 para 0,95 rem: o número era cortado. Teste: `tests/walk.mjs`, passo `dedo` (toque de verdade no celular; mouse e teclado no computador).

### 4.60 Alquimia e Destilaria do Vale

Spec própria: `2026-12-27-alquimia-design.md`. Regras em `src/game/alchemy.js`, janela e página do guia em `src/ui/alchemy.js`.

- **Destilaria:** parada nova no Vale dos Cogumelos (verbo **Destilar**). Ofício `hero.alchXp`, cinco postos (Aprendiz, Oficial, Mestre, Grão-mestre, Mestre-alquimista), 14 receitas. A receita de posto mais alto aparece trancada, com o que pede.
- **Ingredientes:** cada mancha de cogumelos dá para **comer** (efeito sorteado no dia) ou **colher** (a cor tem propriedade fixa). Somam-se Pó de Fada, Seiva, Presa, Essência Vampírica, Ferro-Estrela, Lágrima de Vigília, Terra de Cova e Cinza Solar.
- **Sai da Destilaria:** elixires, frascos de arremesso (atordoam, enfraquecem, envenenam, queimam, empestam) e poções de cura fortalecidas. Nada disso se compra nem se vende.
- **Quem bebe:** vampiro (herói ou rival) só bebe a Poção de Essência; o Morto-Vivo não bebe poção de cura nenhuma (a Carne em Conserva é comida e continua).
- **Testes:** `verify.js`, seção Alquimia; `walk.mjs`, passo `alquimia`.

### 4.61 Feitiços básicos: Fuga, Salto e Recarregar (#117)

Pedido: "feitiços básicos como teleportar para o ponto mais afastado do inimigo, recarregar munição, se aproximar do inimigo" e
inimigos "com estratégias quanto mais fortes".

| Feitiço | Custo | O que faz | Trava quando |
| --- | --- | --- | --- |
| Fuga | 12 PM, recarga 5 | vai para a ponta do próprio lado (os dois nunca se cruzam); se isso não abrir 5 casas, joga o outro para trás | preso, já longe e na ponta |
| Salto | 12 PM, recarga 5 | cola no rival, sem pisar em armadilha | preso, já colado |
| Recarregar | 10 PM, recarga 4 | enche a aljava das duas armas | cheia; sem arco nem besta nem aparece |

Todo herói sabe os três (botão Feitiços; teclas Z, X, C; V abre a janela; no controle, R3). Não ocupam a barra de 6 técnicas. Silêncio e
Prova sem técnica travam. O Lampejo, que é comprado, ganhou o que o separa dos básicos: o próximo golpe de arma passa pela Guarda.

**Oponentes** (`Game.basicsOfFoe`): Gladiador sabe a Fuga; Boss sabe os três, com o Salto em recarga nos dois primeiros turnos.
Selvagem e Social não trocam mais de arma por vontade própria. Ficam de fora bichos, mortos, o Rei, Seraphiel, o Coliseu do Céu e o rito.
A IA só foge quando o outro colou, há espaço, ele não atira e existe com que bater de longe; depois saca a arma de longe.

**Medido** (`tests/bots.js`, 60 lutas por célula, bot hábil; "antes" é o jogo sem os três feitiços):

| Estilo de arco (só arcos) contra | antes | Salto do chefe, Fuga só até a ponta | como ficou |
| --- | --- | --- | --- |
| Ragnar | 100% | 27% | 57% |
| Valério | 100% | 8% | 43% |
| Thrain | 98% | 67% | 85% |
| Urzog | 72% | 67% | 67% |
| Thalassa | 100% | 90% | 98% |

Média dos 4 estilos contra dez rivais fortes: 82,7% → 79,3%. A queda vem do Salto do chefe sozinho (sem ele os números voltam aos de
antes, e limitar o salto a uma vez por luta não muda nada). Por isso a Fuga garante 5 casas em vez de o Salto ficar mais raro. Os rivais
fracos e médios não sabem os feitiços e não mudaram.

### 4.62 A assinatura de cada chefe (#118)
Pedido: melhorar a característica única de cada chefe, dar virada própria aos de covil (os mais genéricos) e tirar a Fúria
repetida de quatro campeões. Regra da casa: **uma regra só de cada um, com um verbo que nenhum outro usa e uma resposta que se
aprende**, contada antes (selo na janela de aceitar a luta), na entrada (legenda "Só dele") e durante (selo verde com a conta
regressiva, aviso de golpe com o conselho próprio, marca vermelha no chão). Código: `src/game/signatures.js`
(`Game.signatureOf(def)`); cada regra é uma "peça" do oponente, pelo mesmo caminho das Provas e do Rei.

| Chefe | Assinatura | Resposta |
|---|---|---|
| Brutus | Chifres: golpe sem guarda empurra; na parede, Exposto | guardar, não deixar a parede atrás |
| Selene | a esquiva termina em golpe pelas costas (+70%) | guardar quando o selo aparece |
| Thalion | a casca da virada racha: Exposto e sem rebrota | quebrar a barreira |
| Mithras | Espelho devolve o 1º feitiço, flecha ou arremesso | golpe de perto, ou gastar o espelho com pouco |
| Gunnar | escudo em brasa em turnos (queima de perto) | esperar esfriar ou bater de longe |
| Magna | para para reforjar; depois os golpes queimam | golpe forte interrompe |
| Ragnar | Combo 3 + golpe sem guarda arranca a arma | guardar ou atordoar |
| Mok'thar | guardar deixa o braço dormente no turno seguinte | guardar só o que importa |
| Thalassa | Maré a cada 4 turnos empurra 2 (na parede, Lento) | contar o selo, não encostar nas estacas |
| Elarë | espinheiro na casa à frente a cada 3 turnos | Salto, ou lutar de longe |
| Thrain | Abalo racha a pista menos a casa colada nele | colar |
| Urzog | cura-se enquanto você sangra | guarda e Antídoto |
| Valerius | Polegar: quem bateu menos em 4 turnos fica Exposto | manter a pressão |
| Covil da costa | barril na sua casa (pega os dois a 1 casa) | sair 2 casas, ou puxá-lo junto |
| Covil dos campos | habilidade usada demora +2 | alternar |
| Covil do ermo | recuar andando leva machadinha | Fuga (teleporte) |
| Covil do bosque | teto racha e cai na sua casa | um passo |
| Covil da serra | gancho puxa de 3+ casas | quem atira precisa de guarda |
| Espírito Corrompido | cura-se com você Enraizado | não ser preso |
| Conde Valdric | sua poção de vida o cura em 8% | beber só na hora, ou magia |

Seraphiel, Fenrik, o Sem-Rosto, Sóris, o Irmão Silente, Zumberlênio e MARLENIOLTZ já tinham regra própria e não mudaram.
**Fúria repetida:** as viradas de Brutus, Gunnar, Magna e Ragnar (e a do Conde Valdric e a da Rainha Morwen) deixaram de usar
a mesma Fúria; a Morwen passou a levantar um súdito e fechar uma barreira.
**Equilíbrio:** cada chefe foi reajustado (`hpMul`/`dmgMul`, `BOSS_TUNE` nos covis, ×0,94 no rito de sangue, ×0,87 na Morwen)
para o robô médio vencer mais ou menos o mesmo tanto de antes. A dificuldade veio para a regra, não para os números.
Lutas contra Thrain, Magna e os covis do bosque e da serra ficaram alguns turnos mais longas.

### 4.63 O Juramento: o caminho de locomoção (#153 e #154)

Pedido do jogador: melhorar a cidade do juramento, abrir a vertente a qualquer linhagem, focá-la em locomoção (quanto mais
meditação ou sacrifício, conforme a linhagem, melhor) e terminar no Céu, ou em outro lugar para os sombrios, sem asas e sem
guardião. Regras em `src/game/juramento.js`, telas em `src/ui/juramento.js`, desenho em `src/render/mosteiro.js`.

**Fora da vertente.** O Juramentado antigo (vertente da Vigília com voto de combate) deixou de existir. O juramento mora em
`hero.jur = { on, dev, day }`, então Morto-Vivo, Fera, Brasa e Sem-Rosto também juram. Nível 16, sem luta. Renunciar à
linhagem guarda a devoção e para os passos. Save v6: o Juramentado antigo recebe os pontos de volta e a devoção das
meditações que já fez, nunca menos que o 2º passo.

**Devoção (0 a 30), uma prática por dia.** Vigília e Natureza meditam; Sangue Antigo e Sombras sacrificam (35% da vida, só
com 45% ou mais; ou ouro, 1,5 duelo do nível). No Mosteiro vale 2; pela Ficha, fora dele e já jurado, vale 1. Jurar pede 2.

| Passo | Devoção | O que faz |
|---|---|---|
| Passo Leve | 2 | a pé, +10% e +1,5% por devoção (até +40%); as viagens gastam menos horas |
| Passo sem Peso | 5 | na luta, avança e recua uma casa a mais |
| Nada Prende | 9 | rede, raiz, gravidade, lentidão e puxão não pegam; armadilha não dispara; o Empurrão vale duas vezes |
| Caminho Encurtado | 13 | Dar o Passo: ir direto a uma cidade ou subregião já pisada (1 hora) |
| O Último Passo | 18 | quem medita vai ao Céu (os anjos recebem); quem sacrifica, ao Avesso |

Dar o Passo sai da praça, da estrada ou de uma subregião; não sai com alguém esperando no portão nem em escolta. A viagem em
curso acaba ali. Também há o cartão no Portão da cidade e a Porta sem Chave no fim do Mosteiro.

**O Avesso.** Subregião fora de qualquer estrada, sempre noite, sem inimigos: Fonte Negra (vida cheia, sem cansaço e uma
Essência Vampírica por dia), Lago Espelho (duelo contra o próprio herói, uma vez por dia, sem custo na derrota) e Feira dos
Sombrios (terra de cova, presa, cinza solar e essência vampírica).

**Mosteiro refeito.** Acima das nuvens: pico com pagode, pilares de rocha, parapeito, cerejeiras e pinheiros; portal, sino,
Salão do Silêncio, Poço das Oferendas, Cadeira do Abade (o abade sentado nela) e a Porta sem Chave. Os monges usam túnica.

## 5. Arquitetura técnica

Scripts clássicos (sem módulos, sem build) sob o namespace `window.AoB`, abre por duplo clique.

```
src/core/    util (rng, math), input, audio, save, settings, engine (loop, cenas), ui
src/data/    registries: origens, itens, habilidades, estilos, rivais, cidades
src/game/    entidades, combate (puro, sem DOM), IA, progressão, contratos
src/render/  gladiador, arena, praça, partículas
src/scenes/  título, criação, praça, combate, lojas, estilos, guia...
tests/       verify.js (Node), bots.js (simulador de campanha), walk.mjs (Playwright)
```

Regra de ouro: `src/game/*` e `src/data/*` não tocam DOM — rodam em Node para os testes e os bots.

**Testes** (rodar antes de cada publicação):

| Comando | O que prova | Tempo |
|---|---|---|
| `node tests/verify.js` | 2299 verificações exatas do motor: dados (estados, ícones, tomos, redes, rivais), determinismo, cada verbo de feitiço, IA, loja, floresta, linhagens, vampiros, encantamentos, runas, culturas, provas, renome, estrada, limpeza de save | ~1 s |
| `node tests/bots.js` | campanha inteira jogada por bots (cuidadoso, médio, descuidado) nos 4 estilos | ~11 s |
| `node tests/walk.mjs` | navegador sem janela em 1280×720 e 844×390 (toque): título → criação → praça → lojas → duelo → ficha → recarregar/Continuar → pausa → guia (todas as páginas) → os 6 feitiços → rua → floresta → estrada a pé (Portão → andar → salvar/Continuar → chegar) → rito. Falha com erro de página, de console, arquivo faltando, cena que não abre ou layout quebrado nos painéis (rolagem lateral, texto vazando, caixa fora da área). O passo `alquimia` cobre a Destilaria do Vale (colher, destilar, o elixir e o frasco na luta, o vampiro). São 35 passos; `--part 1/2` e `--part 2/2` com `--sizes` rodam em processos separados ao mesmo tempo | ~21 min em um processo |

`verify.js` foi conferido quebrando o motor de propósito: sem a ação livre do Lampejo, sem o puxão do Poço, sem o bônus da
Tempestade e sem a absorção da Imagem, cada um faz o teste falhar. A checagem de layout do `walk.mjs` achou, na primeira rodada,
"Mão secundária" cortado no inventário (1280×720) e as etiquetas de origem passando da borda do guia no celular; os dois foram
corrigidos no CSS.

## 6. Fora de escopo desta versão (mantido em `legacy/`)
Eventos e inimigos na estrada, missões de viagem (escolta, investigação, recuperação) e montaria. Entram como expansões sobre a
estrada andável (§4.20), que já entrou. Já entraram, estudadas e refeitas (não copiadas): os 10 espaços de equipamento, a Forja anã e o Ateliê
élfico (runas), e — nesta rodada — as culturas humanas (cada uma com um verbo de luta, `src/game/cultures.js`), o renome global
que só sobe e premia o jeito de lutar de cada cidade (`src/game/renown.js`) e as Provas dos Mestres de Gorkhal com Marcas de
Guerra (`src/data/trials.js`, `src/game/trials.js`). As Linhagens (Sangue, Luz, Natureza, Sombras), a Corrupção (Coração da floresta) e o modo de teste (`?qa=1`) já
entraram; o Titã do jogo antigo nunca foi jogável (estava trancado, sem rito nem árvore).

## 7. Compatibilidade
Saves do jogo anterior não são carregáveis diretamente (formato novo e incompatível por escolha de
reescrita). Existe um **importador** na tela de saves: lê os slots do jogo anterior no mesmo
navegador e cria um herói novo com nome, origem, nível (limitado), ouro e atributos equivalentes.
