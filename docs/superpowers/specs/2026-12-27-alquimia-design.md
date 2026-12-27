# Alquimia e Destilaria do Vale: spec

> **Status:** implementado (as três fases). O que mudou em relação ao rascunho está na seção 12.
> **Escopo:** ofício de alquimia, Destilaria do Vale, cogumelos como ingredientes, ingredientes de cenário e as duas poções de cura fortalecidas, com as regras de vampiros e zumbis.

## 1. Objetivo

Hoje cada cogumelo dá um efeito para a próxima luta e some. A alquimia transforma esses ingredientes em poções que o jogador prepara, guarda e usa, e que só se abrem conforme o ofício cresce.

Três princípios:

- **O ofício decide o que se pode fazer; o ingrediente decide se dá para fazer agora.** Uma receita exige posto e ingrediente, nunca só um dos dois.
- **Nada do que já existe perde utilidade.** Um material que hoje serve a um rito continua servindo a ele; a alquimia só soma um uso.
- **Os números de equilíbrio são propostas.** Os bots (tarefa #57) decidem os valores finais.

## 2. Ofício de alquimia

Segue o modelo do ofício de forja: `hero.forgeXp` e `D.forgeRanks`. A alquimia tem `hero.alchXp`, começando em 0.

- **Experiência:** cada destilação dá experiência base (proposta: 3, como a forja). Aprender uma receita nova dá mais (a calibrar).
- **Postos:** cinco. O posto mais alto é o **nível avançado** (Mestre-alquimista). Os limiares de experiência saem dos bots.

| Posto | Desbloqueia | Ingrediente além da base |
|---|---|---|
| Aprendiz | Elixir de Força, Elixir de Vento, Elixir de Pedra | Pó de Fada + cogumelo |
| Oficial | Pó Atordoante, Pó Enfraquecedor, Frasco Venenoso (arremessos) | Pó de Fada + cogumelo |
| Mestre | Melhorar uma poção que você já tem: ela ganha um segundo efeito | Seiva Ancestral ou Presa de Lobo |
| Grão-mestre | Elixir de Pedra forte; Elixir de Luz | Ferro-Estrela (Elixir de Pedra forte); Lágrima de Vigília (Elixir de Luz) |
| Mestre-alquimista (avançado) | Poção de Essência; Poção de Seiva | Essência Vampírica + Poção de Vida média (Essência); Poção de Vida Grande + 3 Seivas (Seiva) |

- **Elixir de Luz** (proposta, a confirmar): Poção de Vida média + Lágrima de Vigília. Cura 50% e tira um estado ruim.

## 3. Destilaria do Vale

- **Lugar:** uma parada nova no Vale dos Cogumelos, com o verbo **Destilar**, como as outras paradas do mapa da subregião.
- **Como se destila:** escolhe-se a receita (só as abertas pelo posto), vê-se a prévia do resultado, e confirma-se. Sem minijogo.
- **Receita aprendida:** a primeira vez que se destila uma receita, ela fica aprendida para sempre.
- **Onde fica o que é permanente:** a lista de receitas aprendidas vai em `state.world`, não em `state.world.regions.cogumelos.did`. O `did` zera todo dia (como já zera `did.known` da cor).

## 4. Cogumelos como ingredientes

Cada cor tem uma propriedade **fixa**. O sorteio diário (`Game.shrooms`) continua valendo só para quem come o cogumelo. Destilar usa sempre a mesma propriedade, então dá para planejar receitas.

| Cor | Propriedade | Elixir ou arremesso |
|---|---|---|
| Rubro | Força | Elixir de Força: Fúria por 2 turnos |
| Anil | Vento | Elixir de Vento: Evasão por 2 turnos e solta Lentidão, Rede e Gravidade |
| Dourado | Pedra | Elixir de Pedra: Barreira de 30% e estanca o Sangramento |
| Violeta | Tonto (atordoa) | Pó Atordoante (arremesso): atordoa o rival |
| Musgo | Fraqueza | Pó Enfraquecedor (arremesso): −15% de dano do rival |
| Osso | Podre | Frasco Venenoso (arremesso): envenena o rival |

O arremesso deixou de ser só a bomba: qualquer frasco leva um estado (com força e camadas) e, se tiver, dano (`use.throw` em `items.js`).

## 5. Ingredientes de cenário e materiais que ganham uso

Auditoria dos materiais de hoje. Quase todos já têm gasto. Os que têm pouco uso e ganham uma receita nova:

| Material | Uso atual | Uso novo |
|---|---|---|
| Lágrima de Vigília | Uma compra (loja das Lágrimas) | Elixir de Luz (Grão-mestre) |
| Terra de Cova | Só ritos da Necrópole (3 para o Morto-Vivo) | Receita nova a definir; o rito continua igual |
| Cinza Solar | Só o rito da Brasa | Receita nova a definir; o rito continua igual |
| Essência Vampírica | Elixir de Sangue (removido desta spec) | Poção de Essência (avançado) |
| Ferro-Estrela | Loja do Gelo | Elixir de Pedra forte (Grão-mestre) |
| Seiva Ancestral | Loja do Gelo (Poção Grande, 1 seiva) | Poção de Seiva (avançado) e Mestre |
| Presa de Lobo | Loja da estrada e bênção da floresta | Melhorar poção (Mestre) |

**Risco:** uma receita que consome Terra de Cova ou Cinza Solar concorre com o rito, que pede 3. Os bots dizem quantas receitas cabem sem faltar material para o rito.

**Não tratado aqui:** máscara de osso (só aparece na loja da Vila das Máscaras; nenhuma missão dá). Fica como está.

## 6. Poções de cura fortalecidas (avançado)

Disponíveis só no posto Mestre-alquimista.

**Poção de Essência**
- Receita: Poção de Vida média + 1 Essência Vampírica.
- Cura 75% (igual à Poção Grande). Proposta.
- Quem bebe: **vampiros** (todos). Zumbis não bebem (ver seção 7).

**Poção de Seiva**
- Receita: Poção de Vida Grande + 3 Seivas Ancestrais.
- Cura 90%, acima da Grande (75%). Proposta.
- Quem bebe: **todos os que podem beber poção**. Como vampiros só bebem a Essência, eles não bebem esta (ver seção 7).

Ambas contam no limite de 3 curas por luta (`Game.HEAL_CAP`, `combat.js:813`).

## 7. Regras de vampiros e zumbis

**Vampiros (`lineage === 'sangue'`)**
- Nenhuma poção de cura comum, em nenhuma luta, para o personagem controlado e para os vampiros inimigos.
- A única poção que vampiros bebem é a **Poção de Essência**.
- Vampiros curam por feitiços de cura, como já fazem.
- Hoje a proibição só vale na luta do Rei (`king.js:69`). Esta regra a generaliza; a regra do Rei continua.

**Zumbis (`sub === 'zumbi'`)**
- Nenhuma poção de cura, inclusive a Essência.
- Continuam com a **Carne em Conserva** (vendida na Necrópole, `regions.js:48`, com `excl: 'necropole'`). Não muda.
- Curam por feitiços de cura, como já fazem.

**Implementação:** o teste atual de poção (`potionBan`, `combat.js:41-44`) olha as regras do adversário. A regra nova é do próprio personagem: um teste de "quem bebe" no uso do item, antes do `potionBan`. O uso de poção acontece em `combat.js:815-819`.

**Consequência para vampiros:** antes do posto avançado, um vampiro não tem poção nenhuma. Ele cura só por feitiços. Isso é uma mudança grande para quem joga como vampiro hoje; os bots devem medir o tempo de luta e o número de derrotas nos primeiros postos.

**Ponto em aberto:** pela leitura desta spec, a Seiva não é bebida por vampiros. Se a intenção for que os dois fortalecidos sejam para todos os vampiros, a regra de vampiros muda para "só poções de avançado", e a Seiva entra nela.

## 8. Save

- `hero.alchXp`: default 0 em saves antigos, como `forgeXp` (`progression.js:105` e `:175`).
- Receitas aprendidas: `state.world`, permanente.
- Cada receita é um consumível com id fixo em `D.consumables`. O inventário já guarda contagens por id, então o save não ganha formato novo.
- Saves antigos carregam sem receitas aprendidas e com ofício 0.

## 9. Testes

**`tests/verify.js`**
- Posto: receita bloqueada abaixo do posto; liberada no posto; receita exige posto **e** ingrediente.
- Ingrediente consumido exatamente uma vez por destilação.
- Propriedade fixa do cogumelo: mesma cor, mesma propriedade, em dias diferentes.
- Receita aprendida sobrevive à virada do dia.
- Save antigo carrega com `alchXp = 0` e sem receitas.
- Poção de Seiva consome a Grande e as 3 Seivas.
- Vampiro não bebe poção comum; bebe a Essência. Zumbi não bebe nenhuma poção de cura; a Carne funciona.
- Limite de 3 curas por luta vale para as poções novas.

**`tests/walk.mjs`** (uma parte, 1280×720 e 844×390)
- Destilar no Vale com ingrediente e sem ingrediente; receita bloqueada mostra o que falta.
- Usar um elixir numa luta.
- Vampiro tenta uma poção comum: bloqueada, com a mensagem.

**Bots**
- Horas até cada posto; receitas por dia com a oferta de ingredientes; faltas de material para os ritos.

## 10. Fases

1. **Ofício, Destilaria, elixires e arremessos** (postos Aprendiz e Oficial). Dados, cena, testes.
2. **Mestre e Grão-mestre:** melhorar poção, Elixir de Pedra forte, Elixir de Luz.
3. **Avançado:** Poção de Essência, Poção de Seiva, e as regras de vampiros e zumbis (seção 7). A regra só entra quando a Essência existir, para não deixar vampiros sem poção nenhuma antes de haver uma.

## 11. Perguntas em aberto

- **Nível avançado:** assumi que é o posto mais alto (Mestre-alquimista). Se for o Grão-mestre, troco.
- **Seiva para vampiros:** ver seção 7.
- **Elixir de Luz e as receitas de Terra de Cova e Cinza Solar:** são propostas; os efeitos e os custos precisam ser confirmados.
- **Números:** cura de 75% e 90%, experiência por destilação e limiares dos postos são propostas, a calibrar pelos bots.

## 12. O que mudou na implementação

| Tema | Rascunho | Ficou | Por quê |
|---|---|---|---|
| Elixir de Vento | Evasão 1 turno | 2 turnos, solta Lentidão, Rede e Gravidade | 1 turno seria pior que a Bomba de Fumaça da loja |
| Elixir de Pedra | Barreira 25% | 30% e estanca o Sangramento | 25% era igual ao pergaminho da loja |
| Elixir de Pedra forte | a definir | Elixir de Pedra-Estrela: 45% | posto de Grão-mestre |
| Elixir de Luz | tira um estado ruim | tira todos | um só seria pior que a Poção Purificadora, de posto abaixo |
| Melhorar poção (Mestre) | segundo efeito | Poção de Vigor (Presa: cura 50% + Fúria) e Purificadora (Seiva: cura 50% + limpa sangramento, fogo, veneno e lentidão) | duas receitas com nome próprio |
| Terra de Cova e Cinza Solar | receitas a definir | Frasco da Cova (2 camadas de Praga) e Frasco Solar (dano +30% sobre a bomba e queimadura forte) | Grão-mestre |
| Limiares dos postos | a calibrar | 0, 18, 45, 80, 120 de ofício; destilar dá 3, a primeira vez de uma receita dá mais 3 | proposta, sem simulação de bots |
| Colher | não previsto | cada mancha oferece Comer ou Colher (uma das duas por dia) | sem colher não havia ingrediente |
| Vampiros inimigos | não bebem | o Krag deixa de levar 2 poções; vida e dano dele sobem (1,4/1,48 → 1,75/1,68) | medido com 160 lutas: bot médio 55% e hábil 61%, como antes (só tirando as poções eram 73%) |
| Seiva para vampiros | em aberto | vampiro não bebe | leitura do pedido: a Essência é a única |

Não medido: horas até cada posto e faltas de material para os ritos (os bots de campanha não destilam).

## 13. Visual (segunda volta, a pedido: "o design está muito feio")

- **Destilaria no Vale:** oficina dentro de um cogumelo gigante (porta, janela acesa, chaminé, lampiões e ervas nas lamelas, alambique à esquerda, estante à direita, piso de pedra).
- **Janela:** estante de madeira com um frasco por receita (uma prateleira por posto; trancados em silhueta) e, ao lado, a folha da receita escolhida com os ingredientes desenhados e o botão Destilar. A caixa de confirmação saiu: o que se gasta já está à vista acima do botão. Na destilação, os ingredientes voam para o frasco.
- **Frascos e ingredientes:** `src/render/potions.js`, desenhados no traço do jogo, um formato por poção. Valem também na bolsa, na lista de itens da luta, na taverna e no espólio.
- **Fundo do Vale:** os cogumelos gigantes que passavam da beira do ladrilho saíam cortados em linha reta; agora continuam do outro lado.

