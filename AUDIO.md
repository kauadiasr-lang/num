# AUDIO.md — registro dos sons

Todos os efeitos são **gravações reais** de bibliotecas gratuitas para uso comercial sem crédito obrigatório; cada evento do jogo usa 2 a 5 variações (sorteadas com leve variação de tom) e mais de uma biblioteca, para o jogo não soar igual a todos que usam uma só.

- **Mixkit** — Mixkit Sound Effects Free License (uso comercial, sem crédito).
- **Freesound** — só sons CC0 1.0.
- **Kenney** — CC0 1.0.

## Processamento
Aparar silêncio inicial abaixo de -50 dBFS, recorte por `max` com fade de saída, mono 44,1 kHz, normalizar o pico por som, MP3 64 kb/s (ambiências 48 kb/s, em laço com fade de 30 ms na emenda).

## Fontes

| Arquivo de runtime | Biblioteca | Título / arquivo | Licença | Bytes originais | Bytes runtime |
| --- | --- | --- | --- | ---: | ---: |
| `ui_hover_1.mp3` | Kenney | kenney-impact-sounds/impactWood_light_000.ogg | CC0 | 6,343 | 2,551 |
| `ui_hover_2.mp3` | Kenney | kenney-impact-sounds/impactWood_light_001.ogg | CC0 | 6,373 | 2,551 |
| `ui_hover_3.mp3` | Kenney | kenney-impact-sounds/impactWood_light_002.ogg | CC0 | 6,366 | 2,551 |
| `ui_click_1.mp3` | Kenney | kenney-rpg-audio/metalClick.ogg | CC0 | 13,615 | 3,387 |
| `ui_click_2.mp3` | Kenney | kenney-rpg-audio/beltHandle1.ogg | CC0 | 10,820 | 2,551 |
| `ui_click_3.mp3` | Kenney | kenney-rpg-audio/handleSmallLeather.ogg | CC0 | 10,492 | 2,760 |
| `ui_back_1.mp3` | Kenney | kenney-rpg-audio/bookFlip2.ogg | CC0 | 12,393 | 3,387 |
| `ui_back_2.mp3` | Kenney | kenney-rpg-audio/cloth3.ogg | CC0 | 12,432 | 3,387 |
| `ui_deny_1.mp3` | Kenney | kenney-impact-sounds/impactPlank_medium_001.ogg | CC0 | 12,082 | 3,805 |
| `ui_deny_2.mp3` | Kenney | kenney-impact-sounds/impactWood_medium_002.ogg | CC0 | 6,607 | 3,178 |
| `ui_open_1.mp3` | Kenney | kenney-rpg-audio/bookOpen.ogg | CC0 | 8,273 | 1,715 |
| `ui_open_2.mp3` | Kenney | kenney-rpg-audio/creak1.ogg | CC0 | 15,761 | 5,268 |
| `ui_open_3.mp3` | Mixkit | Paper slide (mk:1530) | Mixkit SFX Free | 37,161 | 7,776 |
| `ui_close_1.mp3` | Kenney | kenney-rpg-audio/bookClose.ogg | CC0 | 9,292 | 2,133 |
| `ui_close_2.mp3` | Kenney | kenney-rpg-audio/creak2.ogg | CC0 | 19,012 | 5,268 |
| `ui_tab_1.mp3` | Kenney | kenney-rpg-audio/bookFlip1.ogg | CC0 | 18,248 | 4,223 |
| `ui_tab_2.mp3` | Kenney | kenney-rpg-audio/bookFlip3.ogg | CC0 | 9,077 | 2,133 |
| `ui_tab_3.mp3` | Mixkit | Page turn single (mk:1104) | Mixkit SFX Free | 18,060 | 3,805 |
| `ui_tick_1.mp3` | Kenney | kenney-interface-sounds/tick_001.ogg | CC0 | 4,497 | 879 |
| `ui_tick_2.mp3` | Kenney | kenney-interface-sounds/tick_002.ogg | CC0 | 4,514 | 670 |
| `ui_tick_3.mp3` | Kenney | kenney-interface-sounds/tick_004.ogg | CC0 | 5,031 | 1,088 |
| `ui_toggle_1.mp3` | Kenney | kenney-interface-sounds/toggle_001.ogg | CC0 | 7,369 | 1,715 |
| `ui_toggle_2.mp3` | Kenney | kenney-interface-sounds/toggle_003.ogg | CC0 | 8,654 | 1,715 |
| `ui_toast_1.mp3` | Kenney | kenney-interface-sounds/pluck_001.ogg | CC0 | 6,317 | 1,297 |
| `ui_toast_2.mp3` | Kenney | kenney-interface-sounds/pluck_002.ogg | CC0 | 6,941 | 1,924 |
| `ui_loaded_1.mp3` | Kenney | kenney-interface-sounds/confirmation_002.ogg | CC0 | 14,169 | 4,850 |
| `coin_1.mp3` | Kenney | kenney-rpg-audio/handleCoins.ogg | CC0 | 25,394 | 6,940 |
| `coin_2.mp3` | Kenney | kenney-rpg-audio/handleCoins2.ogg | CC0 | 13,094 | 2,760 |
| `coin_3.mp3` | Mixkit | Clinking coins (mk:1993) | Mixkit SFX Free | 34,658 | 6,940 |
| `coin_big_1.mp3` | Mixkit | Gold coin prize (mk:1999) | Mixkit SFX Free | 64,305 | 9,448 |
| `coin_big_2.mp3` | Mixkit | Money bag drop (mk:1989) | Mixkit SFX Free | 42,486 | 9,448 |
| `buy_1.mp3` | Mixkit | Coins handling (mk:1939) | Mixkit SFX Free | 37,793 | 9,448 |
| `buy_2.mp3` | Kenney | kenney-rpg-audio/metalLatch.ogg | CC0 | 10,208 | 2,551 |
| `equip_1.mp3` | Kenney | kenney-rpg-audio/cloth1.ogg | CC0 | 16,508 | 5,268 |
| `equip_2.mp3` | Kenney | kenney-rpg-audio/clothBelt.ogg | CC0 | 21,491 | 5,268 |
| `equip_3.mp3` | Kenney | kenney-impact-sounds/impactPlate_light_001.ogg | CC0 | 11,730 | 5,268 |
| `pickup_1.mp3` | Kenney | kenney-rpg-audio/handleSmallLeather2.ogg | CC0 | 10,028 | 2,342 |
| `pickup_2.mp3` | Kenney | kenney-rpg-audio/dropLeather.ogg | CC0 | 11,695 | 3,805 |
| `star_1.mp3` | Mixkit | Relaxing bell chime (mk:3109) | Mixkit SFX Free | 42,891 | 10,075 |
| `star_2.mp3` | Mixkit | Achievement bell (mk:600) | Mixkit SFX Free | 62,322 | 10,075 |
| `levelup_1.mp3` | Mixkit | Game experience level increased (mk:2062) | Mixkit SFX Free | 98,285 | 21,359 |
| `fanfare_win_1.mp3` | Mixkit | Grand brass fanfare (mk:631) | Mixkit SFX Free | 167,966 | 35,779 |
| `fanfare_boss_1.mp3` | Mixkit | Medieval show fanfare announcement (mk:226) | Mixkit SFX Free | 260,243 | 30,973 |
| `record_1.mp3` | Mixkit | Final level bonus (mk:2061) | Mixkit SFX Free | 86,124 | 15,717 |
| `unlock_1.mp3` | Mixkit | Unlock new item game notification (mk:254) | Mixkit SFX Free | 69,920 | 14,254 |
| `reveal_uncommon_1.mp3` | Mixkit | Light spell (mk:873) | Mixkit SFX Free | 78,920 | 14,254 |
| `reveal_rare_1.mp3` | Mixkit | Magic sparkle whoosh (mk:2350) | Mixkit SFX Free | 102,610 | 18,225 |
| `reveal_legend_1.mp3` | Mixkit | Magic spell mystery whoosh (mk:2345) | Mixkit SFX Free | 174,761 | 27,838 |
| `title_hit_1.mp3` | Mixkit | Classic clock gong (mk:1066) | Mixkit SFX Free | 245,833 | 29,301 |
| `drum_deep_1.mp3` | Mixkit | Drum deep impact (mk:563) | Mixkit SFX Free | 139,372 | 19,688 |
| `defeat_1.mp3` | Mixkit | Losing drums (mk:2023) | Mixkit SFX Free | 98,035 | 21,359 |
| `defeat_2.mp3` | Mixkit | Hard horror hit drum (mk:565) | Mixkit SFX Free | 122,209 | 21,359 |
| `door_open_1.mp3` | Kenney | kenney-rpg-audio/doorOpen_1.ogg | CC0 | 22,848 | 7,776 |
| `door_open_2.mp3` | Kenney | kenney-rpg-audio/doorOpen_2.ogg | CC0 | 30,280 | 8,612 |
| `door_close_1.mp3` | Kenney | kenney-rpg-audio/doorClose_1.ogg | CC0 | 18,564 | 5,895 |
| `door_close_2.mp3` | Kenney | kenney-rpg-audio/doorClose_3.ogg | CC0 | 20,889 | 6,104 |
| `latch_1.mp3` | Mixkit | Gate latch click (mk:1924) | Mixkit SFX Free | 7,096 | 1,715 |
| `forge_1.mp3` | Mixkit | Hammer bounce in the forge (mk:836) | Mixkit SFX Free | 39,775 | 8,612 |
| `forge_2.mp3` | Kenney | kenney-impact-sounds/impactMetal_medium_001.ogg | CC0 | 6,151 | 1,715 |
| `forge_3.mp3` | Kenney | kenney-impact-sounds/impactMining_001.ogg | CC0 | 11,481 | 7,567 |
| `potion_1.mp3` | Mixkit | Game magical potion drink (mk:2828) | Mixkit SFX Free | 38,887 | 9,866 |
| `step_stone_1.mp3` | Kenney | kenney-impact-sounds/footstep_concrete_000.ogg | CC0 | 5,808 | 1,297 |
| `step_stone_2.mp3` | Kenney | kenney-impact-sounds/footstep_concrete_001.ogg | CC0 | 6,308 | 1,506 |
| `step_stone_3.mp3` | Kenney | kenney-impact-sounds/footstep_concrete_002.ogg | CC0 | 6,255 | 1,506 |
| `step_stone_4.mp3` | Kenney | kenney-impact-sounds/footstep_concrete_003.ogg | CC0 | 5,805 | 1,506 |
| `step_stone_5.mp3` | Kenney | kenney-impact-sounds/footstep_concrete_004.ogg | CC0 | 5,912 | 1,506 |
| `step_grass_1.mp3` | Kenney | kenney-impact-sounds/footstep_grass_000.ogg | CC0 | 8,290 | 3,805 |
| `step_grass_2.mp3` | Kenney | kenney-impact-sounds/footstep_grass_001.ogg | CC0 | 8,313 | 3,805 |
| `step_grass_3.mp3` | Kenney | kenney-impact-sounds/footstep_grass_002.ogg | CC0 | 8,278 | 3,805 |
| `step_grass_4.mp3` | Kenney | kenney-impact-sounds/footstep_grass_003.ogg | CC0 | 8,129 | 3,805 |
| `step_grass_5.mp3` | Kenney | kenney-impact-sounds/footstep_grass_004.ogg | CC0 | 7,800 | 3,805 |
| `step_wood_1.mp3` | Kenney | kenney-impact-sounds/footstep_wood_000.ogg | CC0 | 5,949 | 2,760 |
| `step_wood_2.mp3` | Kenney | kenney-impact-sounds/footstep_wood_001.ogg | CC0 | 5,929 | 2,551 |
| `step_wood_3.mp3` | Kenney | kenney-impact-sounds/footstep_wood_002.ogg | CC0 | 5,895 | 2,551 |
| `step_dirt_1.mp3` | Kenney | kenney-rpg-audio/footstep00.ogg | CC0 | 9,475 | 2,342 |
| `step_dirt_2.mp3` | Kenney | kenney-rpg-audio/footstep01.ogg | CC0 | 9,900 | 2,551 |
| `step_dirt_3.mp3` | Kenney | kenney-rpg-audio/footstep02.ogg | CC0 | 9,528 | 2,551 |
| `step_dirt_4.mp3` | Kenney | kenney-rpg-audio/footstep03.ogg | CC0 | 10,559 | 2,551 |
| `shuffle_1.mp3` | Kenney | kenney-rpg-audio/cloth2.ogg | CC0 | 11,787 | 3,596 |
| `shuffle_2.mp3` | Kenney | kenney-rpg-audio/cloth4.ogg | CC0 | 11,043 | 3,596 |
| `shuffle_3.mp3` | Kenney | kenney-rpg-audio/clothBelt2.ogg | CC0 | 20,013 | 4,641 |
| `thunder_1.mp3` | Mixkit | Fast thunder impact (mk:1279) | Mixkit SFX Free | 272,311 | 29,301 |
| `thunder_2.mp3` | Mixkit | Thunder deep rumble (mk:1296) | Mixkit SFX Free | 566,871 | 48,527 |
| `thunder_3.mp3` | Mixkit | Distant thunder explosion (mk:1278) | Mixkit SFX Free | 396,200 | 40,586 |
| `swing_light_1.mp3` | Mixkit | Dagger woosh (mk:1487) | Mixkit SFX Free | 11,848 | 2,551 |
| `swing_light_2.mp3` | Mixkit | Fast sword whoosh (mk:2792) | Mixkit SFX Free | 12,513 | 6,940 |
| `swing_light_3.mp3` | Mixkit | Sword blade swish (mk:1506) | Mixkit SFX Free | 37,616 | 6,940 |
| `swing_heavy_1.mp3` | Mixkit | Sword slash swoosh (mk:1476) | Mixkit SFX Free | 51,453 | 10,354 |
| `swing_heavy_2.mp3` | Mixkit | Air woosh (mk:1489) | Mixkit SFX Free | 71,724 | 10,075 |
| `swing_heavy_3.mp3` | Mixkit | Quick saber cut (mk:2158) | Mixkit SFX Free | 34,401 | 10,354 |
| `swing_punch_1.mp3` | Mixkit | Punch through air (mk:2141) | Mixkit SFX Free | 29,127 | 8,055 |
| `swing_punch_2.mp3` | Mixkit | Air in a hit (mk:2161) | Mixkit SFX Free | 42,800 | 7,776 |
| `hit_blade_1.mp3` | Mixkit | Sword blade lashes chainmail armor (mk:2776) | Mixkit SFX Free | 37,841 | 7,776 |
| `hit_blade_2.mp3` | Mixkit | Sword pierces armor (mk:2761) | Mixkit SFX Free | 37,683 | 7,776 |
| `hit_blade_3.mp3` | Kenney | kenney-rpg-audio/knifeSlice.ogg | CC0 | 15,532 | 4,641 |
| `hit_blade_4.mp3` | Kenney | kenney-rpg-audio/knifeSlice2.ogg | CC0 | 15,099 | 5,059 |
| `hit_heavy_1.mp3` | Mixkit | Heavy sword smashes metal (mk:2795) | Mixkit SFX Free | 50,213 | 9,448 |
| `hit_heavy_2.mp3` | Mixkit | Sword strikes armor (mk:2765) | Mixkit SFX Free | 35,701 | 9,030 |
| `hit_heavy_3.mp3` | Mixkit | Samurai Sword Impact (mk:2789) | Mixkit SFX Free | 36,955 | 9,030 |
| `hit_axe_1.mp3` | Kenney | kenney-rpg-audio/chop.ogg | CC0 | 9,370 | 2,551 |
| `hit_axe_2.mp3` | Kenney | kenney-impact-sounds/impactWood_heavy_002.ogg | CC0 | 6,146 | 2,969 |
| `hit_blunt_1.mp3` | Kenney | kenney-impact-sounds/impactMining_000.ogg | CC0 | 12,035 | 7,358 |
| `hit_blunt_2.mp3` | Kenney | kenney-impact-sounds/impactMining_002.ogg | CC0 | 11,235 | 6,940 |
| `hit_blunt_3.mp3` | Kenney | kenney-impact-sounds/impactPunch_heavy_001.ogg | CC0 | 10,861 | 4,850 |
| `hit_punch_1.mp3` | Mixkit | Impact of a strong punch (mk:2155) | Mixkit SFX Free | 36,132 | 8,055 |
| `hit_punch_2.mp3` | Mixkit | Body punch quick hit (mk:2153) | Mixkit SFX Free | 16,077 | 4,014 |
| `hit_punch_3.mp3` | Mixkit | Soft quick punch (mk:2151) | Mixkit SFX Free | 10,199 | 3,596 |
| `hit_punch_4.mp3` | Kenney | kenney-impact-sounds/impactPunch_medium_001.ogg | CC0 | 8,701 | 3,805 |
| `hit_punch_5.mp3` | Kenney | kenney-impact-sounds/impactPunch_medium_003.ogg | CC0 | 9,509 | 4,223 |
| `hit_arrow_1.mp3` | Mixkit | Metal arrow hit (mk:2769) | Mixkit SFX Free | 37,846 | 7,776 |
| `hit_arrow_2.mp3` | Mixkit | Metal arrow fast hit (mk:2770) | Mixkit SFX Free | 39,439 | 7,776 |
| `hit_flesh_1.mp3` | Mixkit | Video game blood pop (mk:2361) | Mixkit SFX Free | 52,689 | 9,448 |
| `hit_flesh_2.mp3` | Mixkit | Game blood pop slide (mk:2363) | Mixkit SFX Free | 85,385 | 9,448 |
| `crit_accent_1.mp3` | Kenney | kenney-impact-sounds/impactMetal_heavy_001.ogg | CC0 | 7,279 | 3,387 |
| `crit_accent_2.mp3` | Mixkit | Short bass hit (mk:2299) | Mixkit SFX Free | 36,222 | 8,821 |
| `block_1.mp3` | Kenney | kenney-impact-sounds/impactPlate_heavy_000.ogg | CC0 | 10,032 | 4,432 |
| `block_2.mp3` | Kenney | kenney-impact-sounds/impactPlate_heavy_002.ogg | CC0 | 10,188 | 4,432 |
| `block_3.mp3` | Kenney | kenney-impact-sounds/impactPlate_medium_001.ogg | CC0 | 11,491 | 5,477 |
| `block_4.mp3` | Mixkit | Hitting metal armor (mk:2775) | Mixkit SFX Free | 36,589 | 8,194 |
| `clash_1.mp3` | Mixkit | Metallic sword strike (mk:2160) | Mixkit SFX Free | 43,948 | 7,776 |
| `clash_2.mp3` | Kenney | kenney-impact-sounds/impactMetal_medium_001.ogg | CC0 | 6,151 | 1,715 |
| `guard_1.mp3` | Kenney | kenney-impact-sounds/impactPlate_light_003.ogg | CC0 | 10,626 | 4,641 |
| `guard_2.mp3` | Kenney | kenney-rpg-audio/beltHandle2.ogg | CC0 | 15,410 | 3,596 |
| `arrow_shot_1.mp3` | Mixkit | Arrow shot through air (mk:2771) | Mixkit SFX Free | 35,283 | 7,776 |
| `arrow_shot_2.mp3` | Mixkit | Arrow whoosh (mk:1491) | Mixkit SFX Free | 36,954 | 7,776 |
| `arrow_whizz_1.mp3` | Mixkit | Arrow whizz in battle (mk:2767) | Mixkit SFX Free | 39,569 | 7,776 |
| `whiff_1.mp3` | Mixkit | Short wind swoosh (mk:1461) | Mixkit SFX Free | 44,058 | 6,940 |
| `whiff_2.mp3` | Mixkit | Cinematic wind swoosh (mk:1471) | Mixkit SFX Free | 41,968 | 6,940 |
| `dodge_1.mp3` | Mixkit | Fast whoosh transition (mk:1490) | Mixkit SFX Free | 57,624 | 6,104 |
| `dodge_2.mp3` | Mixkit | Cinematic wind swoosh (mk:1471) | Mixkit SFX Free | 41,968 | 6,104 |
| `slam_1.mp3` | Kenney | kenney-impact-sounds/impactMining_004.ogg | CC0 | 11,668 | 7,149 |
| `slam_2.mp3` | Mixkit | Big cinematic impact (mk:788) | Mixkit SFX Free | 225,505 | 18,504 |
| `slam_3.mp3` | Kenney | kenney-impact-sounds/impactPunch_heavy_004.ogg | CC0 | 10,452 | 4,850 |
| `cast_1.mp3` | Mixkit | Fast magic game spell (mk:883) | Mixkit SFX Free | 70,081 | 13,418 |
| `cast_2.mp3` | Mixkit | Light spell (mk:873) | Mixkit SFX Free | 78,920 | 13,418 |
| `fire_1.mp3` | Mixkit | Short fire whoosh (mk:1345) | Mixkit SFX Free | 95,215 | 13,418 |
| `fire_2.mp3` | Mixkit | Fire swoosh burning (mk:1328) | Mixkit SFX Free | 104,959 | 13,418 |
| `fire_hit_1.mp3` | Mixkit | Fire explosion (mk:1343) | Mixkit SFX Free | 183,779 | 15,717 |
| `ice_1.mp3` | Kenney | kenney-impact-sounds/impactGlass_heavy_001.ogg | CC0 | 8,946 | 4,014 |
| `ice_2.mp3` | Kenney | kenney-impact-sounds/impactGlass_medium_002.ogg | CC0 | 8,341 | 4,850 |
| `ice_3.mp3` | Kenney | kenney-interface-sounds/glass_003.ogg | CC0 | 5,732 | 1,506 |
| `heal_1.mp3` | Mixkit | Heal soft water spell (mk:878) | Mixkit SFX Free | 70,771 | 16,553 |
| `heal_2.mp3` | Mixkit | Big woosh heal choir (mk:661) | Mixkit SFX Free | 283,163 | 23,031 |
| `barrier_1.mp3` | Mixkit | Magic sparkle whoosh (mk:2350) | Mixkit SFX Free | 102,610 | 14,881 |
| `barrier_2.mp3` | Kenney | kenney-interface-sounds/glass_001.ogg | CC0 | 6,103 | 2,760 |
| `stun_1.mp3` | Kenney | kenney-impact-sounds/impactBell_heavy_001.ogg | CC0 | 15,577 | 13,418 |
| `stun_2.mp3` | Mixkit | Arcane chain spell (mk:879) | Mixkit SFX Free | 134,118 | 13,418 |
| `buff_1.mp3` | Mixkit | Video game magic item unlock (mk:2349) | Mixkit SFX Free | 61,046 | 13,418 |
| `debuff_1.mp3` | Mixkit | Magical stone slide (mk:1528) | Mixkit SFX Free | 84,576 | 10,910 |
| `bleed_1.mp3` | Mixkit | Gore video game blood splash (mk:263) | Mixkit SFX Free | 47,704 | 8,612 |
| `bleed_2.mp3` | Mixkit | Body cutting impact (mk:2199) | Mixkit SFX Free | 117,216 | 8,612 |
| `burn_1.mp3` | Mixkit | Soft woosh fire (mk:1346) | Mixkit SFX Free | 133,201 | 8,612 |
| `trap_set_1.mp3` | Kenney | kenney-rpg-audio/metalLatch.ogg | CC0 | 10,208 | 2,551 |
| `trap_set_2.mp3` | Kenney | kenney-rpg-audio/metalClick.ogg | CC0 | 13,615 | 4,223 |
| `trap_trigger_1.mp3` | Kenney | kenney-impact-sounds/impactMetal_heavy_003.ogg | CC0 | 6,209 | 2,133 |
| `trap_trigger_2.mp3` | Mixkit | Gate latch click (mk:1924) | Mixkit SFX Free | 7,096 | 1,715 |
| `knock_1.mp3` | Kenney | kenney-impact-sounds/impactSoft_heavy_001.ogg | CC0 | 6,689 | 5,059 |
| `knock_2.mp3` | Kenney | kenney-impact-sounds/impactSoft_heavy_003.ogg | CC0 | 6,665 | 4,850 |
| `telegraph_1.mp3` | Mixkit | Warfare horn (mk:2289) | Mixkit SFX Free | 156,379 | 15,717 |
| `telegraph_2.mp3` | Mixkit | Hard horror hit drum (mk:565) | Mixkit SFX Free | 122,209 | 11,746 |
| `death_1.mp3` | Mixkit | Body impact falling into the sand (mk:2498) | Mixkit SFX Free | 33,248 | 8,403 |
| `death_2.mp3` | Mixkit | Heavy fall into mud (mk:753) | Mixkit SFX Free | 23,801 | 5,268 |
| `gasp_1.mp3` | Mixkit | Male astonished gasp (mk:966) | Mixkit SFX Free | 42,174 | 7,776 |
| `gasp_2.mp3` | Mixkit | Female astonished gasp (mk:964) | Mixkit SFX Free | 36,850 | 7,776 |
| `cheer_1.mp3` | Mixkit | Huge crowd cheering victory (mk:462) | Mixkit SFX Free | 311,174 | 52,497 |
| `cheer_2.mp3` | Mixkit | Stadium joy shouting crowd (mk:3022) | Mixkit SFX Free | 495,777 | 52,497 |
| `cheer_3.mp3` | Mixkit | Small group cheer and applause (mk:518) | Mixkit SFX Free | 345,057 | 40,586 |
| `applause_1.mp3` | Mixkit | Stadium crowd light applause (mk:362) | Mixkit SFX Free | 356,661 | 56,468 |
| `whistle_1.mp3` | Mixkit | Cheering crowd loud whistle (mk:610) | Mixkit SFX Free | 504,323 | 40,586 |
| `boo_1.mp3` | Mixkit | Crowd disappointment long boo (mk:463) | Mixkit SFX Free | 845,486 | 36,615 |
| `heartbeat_1.mp3` | Mixkit | Human single heart beat (mk:490) | Mixkit SFX Free | 36,640 | 8,612 |
| `amb_crowd_1.mp3` | Mixkit | Big crowd talking loop (mk:364) | Mixkit SFX Free | 1,811,286 | 180,472 |
| `amb_wind_1.mp3` | Mixkit | Wind blowing ambience (mk:2658) | Mixkit SFX Free | 1,880,530 | 180,472 |
| `amb_birds_1.mp3` | Mixkit | Morning birds (mk:2472) | Mixkit SFX Free | 6,547,966 | 216,521 |
| `amb_crickets_1.mp3` | Mixkit | Summer night crickets loop (mk:1789) | Mixkit SFX Free | 1,239,214 | 192,383 |
| `amb_rain_1.mp3` | Mixkit | Light rain loop (mk:1253) | Mixkit SFX Free | 1,292,028 | 180,472 |
| `amb_fire_1.mp3` | Mixkit | Campfire crackles (mk:1330) | Mixkit SFX Free | 926,321 | 120,442 |
| `amb_sea_1.mp3` | Mixkit | Sea waves with birds loop (mk:1185) | Mixkit SFX Free | 1,179,599 | 180,472 |
| `cave_drip_1.mp3` | Mixkit | Water drop splashes in cave — [página](https://mixkit.co/free-sound-effects/discover/cave/) (mk:3179) | Mixkit SFX Free | 62,144 | 9,448 |
| `bat_flap_1.mp3` | Freesound | Bat wings (Gammelsmurfen778) — [página](https://freesound.org/people/Gammelsmurfen778/sounds/546823/) (fs:546823; corte 6,2–8,6 s, passa-alta 280 Hz) | CC0 | 564,711 | 19,688 |
| `bat_flap_2.mp3` | Mixkit | Small bird flutter — [página](https://mixkit.co/free-sound-effects/discover/flutter/) (mk:2694; passa-alta 280 Hz) | Mixkit SFX Free | 66,677 | 13,418 |
| `bat_flap_3.mp3` | Freesound | Light Wing Flap (TurboFool) — [página](https://freesound.org/people/TurboFool/sounds/561009/) (fs:561009; passa-alta 280 Hz) | CC0 | 51,658 | 11,746 |
| `chest_open_1.mp3` | Mixkit | Scary wooden door opening — [página](https://mixkit.co/free-sound-effects/discover/wooden/) (mk:190) | Mixkit SFX Free | 112,637 | 14,254 |
| `rubble_1.mp3` | Mixkit | Stone debris falling — [página](https://mixkit.co/free-sound-effects/discover/stone/) (mk:403) | Mixkit SFX Free | 194,424 | 21,359 |
| `barber_snip_1.mp3` | Freesound | Scissors Snipping in Air 170427_1459 (megashroom) — [página](https://freesound.org/s/390167/) (fs:390167; corte 0,05–0,8 s, dois cortes; passa-alta 200 Hz) | CC0 | 131,616 | 6,522 |
| `barber_snip_2.mp3` | Freesound | Scissors / cutting / hair cutting (Breviceps) — [página](https://freesound.org/s/445965/) (fs:445965; corte 0,2–1,0 s; passa-alta 200 Hz) | CC0 | 69,545 | 6,940 |
| `neigh_1.mp3` | Mixkit | Intense horse stallion neigh — [página](https://mixkit.co/free-sound-effects/horse/) (mk:76; corte a partir de 0,15 s, até 2,4 s) | Mixkit SFX Free | 81,113 | 18,852 |
| `neigh_2.mp3` | Mixkit | Stallion horse neigh — [página](https://mixkit.co/free-sound-effects/horse/) (mk:1762; corte a partir de 0,1 s, até 2,4 s) | Mixkit SFX Free | 90,711 | 19,688 |
| `snort_1.mp3` | Mixkit | Hard big horse snort — [página](https://mixkit.co/free-sound-effects/horse/) (mk:80; até 1,3 s) | Mixkit SFX Free | 46,509 | 10,701 |
| `growl_1.mp3` | Mixkit | Hellhound monster growl dog wolf creature — [página](https://mixkit.co/free-sound-effects/discover/wolf-growl/) (mk:3014; até 2,2 s, passa-baixa 6 kHz) | Mixkit SFX Free | 46,747 | 17,389 |
| `bleat_1.mp3` | Mixkit | Sheep sounds — [página](https://mixkit.co/free-sound-effects/discover/sheep/) (mk:1741; até 1,2 s) | Mixkit SFX Free | 31,205 | 10,075 |
| `bleat_2.mp3` | Mixkit | Little goat bleat — [página](https://mixkit.co/free-sound-effects/discover/bleat/) (mk:319; até 1,2 s) | Mixkit SFX Free | 31,628 | 8,194 |
| `hoof_trot_1.mp3` | Mixkit | Horse fast walking on dirt ground — [página](https://mixkit.co/free-sound-effects/horse/) (mk:78; laço 0,4–12,4 s, 48 kb/s; nível medido em pedaços de 0,5 s: −35 a −40 dB, sem chegada nem saída) | Mixkit SFX Free | 460,275 | 72,481 |
| `hoof_gallop_1.mp3` | Mixkit | Horse fast gallop in the dirt — [página](https://mixkit.co/free-sound-effects/horse/) (mk:77; laço 0,4–12,4 s, 48 kb/s; −27 a −33 dB em pedaços de 0,5 s, constante) | Mixkit SFX Free | 463,832 | 72,481 |
| `gull_1.mp3` | Freesound | Seagull single call (steaq) — [página](https://freesound.org/people/steaq/sounds/263786/) (fs:263786; até 1,2 s; passa-alta 300 Hz) | CC0 | 12,108 | 3,596 |
| `gull_2.mp3` | Freesound | Seagull (AlienXXX) — [página](https://freesound.org/people/AlienXXX/sounds/798340/) (fs:798340; a partir de 7,8 s; até 1,4 s; passa-alta 300 Hz) | CC0 | 299,194 | 11,746 |
| `gull_3.mp3` | Freesound | Seagull (AlienXXX) — [página](https://freesound.org/people/AlienXXX/sounds/798340/) (fs:798340; a partir de 3,3 s; até 1 s; passa-alta 300 Hz) | CC0 | 299,194 | 8,612 |
| `crow_1.mp3` | Freesound | Crow Caw (qubodup) — [página](https://freesound.org/people/qubodup/sounds/813115/) (fs:813115; até 1 s) | CC0 | 16,386 | 5,686 |
| `crow_2.mp3` | Freesound | Crow Caw (Jofae) — [página](https://freesound.org/people/Jofae/sounds/361470/) (fs:361470; até 1 s) | CC0 | 11,847 | 3,387 |
| `crow_3.mp3` | Mixkit | Crow shor crowing — [página](https://mixkit.co/free-sound-effects/discover/crow/) (mk:316; até 1 s) | Mixkit SFX Free | 23,799 | 5,895 |
| `hawk_1.mp3` | Mixkit | Hawk call squawk — [página](https://mixkit.co/free-sound-effects/discover/hawk/) (mk:1277; até 2,4 s) | Mixkit SFX Free | 55,404 | 18,852 |
| `hawk_2.mp3` | Mixkit | Hawk bird squawk — [página](https://mixkit.co/free-sound-effects/discover/hawk/) (mk:1268; até 2,4 s) | Mixkit SFX Free | 61,666 | 19,688 |
| `rooster_1.mp3` | Mixkit | Rooster crowing in the morning — [página](https://mixkit.co/free-sound-effects/discover/rooster/) (mk:2462; a partir de 0,3 s; até 3,6 s) | Mixkit SFX Free | 125,676 | 29,301 |
| `rooster_2.mp3` | Freesound | Rooster Crow 1 (BenjaminNelan) — [página](https://freesound.org/people/BenjaminNelan/sounds/435508/) (fs:435508; até 2,4 s) | CC0 | 54,006 | 16,344 |
| `owl_1.mp3` | Freesound | Owl Hoot (Breviceps) — [página](https://freesound.org/people/Breviceps/sounds/465697/) (fs:465697; até 4,4 s; passa-alta 120 Hz) | CC0 | 104,766 | 33,898 |
| `owl_2.mp3` | Freesound | owl_hooting_000102_0145S3 002-070 000-002 037-044.wav (Gerent) — [página](https://freesound.org/people/Gerent/sounds/558397/) (fs:558397; a partir de 1 s; até 3,2 s; passa-alta 120 Hz) | CC0 | 102,048 | 26,166 |
| `wolf_howl_1.mp3` | Mixkit | Lone wolf howling — [página](https://mixkit.co/free-sound-effects/wolf/) (mk:1729; até 5,5 s) | Mixkit SFX Free | 190,036 | 44,556 |
| `wolf_howl_2.mp3` | Freesound | 22_Lobo_aullando.wav (JoseAgudelo) — [página](https://freesound.org/people/JoseAgudelo/sounds/472402/) (fs:472402; até 5,5 s) | CC0 | 102,014 | 36,615 |
| `bell_toll_1.mp3` | Mixkit | Cinematic church bell hit — [página](https://mixkit.co/free-sound-effects/church-bell/) (mk:619; até 6 s) | Mixkit SFX Free | 186,528 | 48,527 |
| `bell_toll_2.mp3` | Freesound | bec low bell solo.wav (HMTSCCSound) — [página](https://freesound.org/people/HMTSCCSound/sounds/554655/) (fs:554655; a partir de 0,2 s; até 6 s) | CC0 | 727,385 | 48,527 |
| `chimes_1.mp3` | Freesound | wind chimes - single 04.wav (Anthousai) — [página](https://freesound.org/people/Anthousai/sounds/398496/) (fs:398496; até 3 s) | CC0 | 94,176 | 24,494 |
| `chimes_2.mp3` | Mixkit | Wind chimes — [página](https://mixkit.co/free-sound-effects/discover/wind-chimes/) (mk:2014; até 3 s) | Mixkit SFX Free | 77,984 | 20,106 |
| `creak_1.mp3` | Mixkit | Ship hull creak — [página](https://mixkit.co/free-sound-effects/discover/ship-creak/) (mk:3076; a partir de 0,4 s; até 3 s; passa-baixa 5 kHz) | Mixkit SFX Free | 144,400 | 24,494 |
| `creak_2.mp3` | Freesound | shipcreaks1.wav (deleted_user_1371021) — [página](https://freesound.org/people/deleted_user_1371021/sounds/113361/) (fs:113361; até 2,6 s; passa-baixa 5 kHz) | CC0 | 114,685 | 21,359 |
| `wings_1.mp3` | Freesound | Beating wings of a pigeon (gerardcatala) — [página](https://freesound.org/people/gerardcatala/sounds/153277/) (fs:153277; até 1,2 s) | CC0 | 30,527 | 10,075 |
| `wings_2.mp3` | Freesound | pigeons flying wings noise.wav (5ro4) — [página](https://freesound.org/people/5ro4/sounds/701283/) (fs:701283; a partir de 2,3 s; até 1,2 s) | CC0 | 89,223 | 10,075 |
| `pistol_shot_1.mp3` | Freesound | Musket Shot.wav (mlsulli) — [página](https://freesound.org/people/mlsulli/sounds/234869/) (fs:234869; até 1,6 s) | CC0 | 56,304 | 13,418 |
| `pistol_shot_2.mp3` | Freesound | old musket bang.wav (bruno.auzet) — [página](https://freesound.org/people/bruno.auzet/sounds/538795/) (fs:538795; até 1,6 s) | CC0 | 85,584 | 13,418 |
| `pistol_click_1.mp3` | Freesound | Flint Strike (Za-Games) — [página](https://freesound.org/people/Za-Games/sounds/539973/) (fs:539973; até 0,6 s) | CC0 | 16,334 | 5,268 |
| `pistol_click_2.mp3` | Freesound | A rifle being dry fired once (serøutōnin--deprivəd) — [página](https://freesound.org/people/serøutōnin--deprivəd/sounds/725402/) (fs:725402; até 0,6 s) | CC0 | 15,029 | 4,641 |
| `mirror_chime_1.mp3` | Freesound | Glass Ping (tix99) — [página](https://freesound.org/people/tix99/sounds/745014/) (fs:745014; até 1,4 s) | CC0 | 12,195 | 11,328 |
| `mirror_chime_2.mp3` | Mixkit | Wine glass clink — [página](https://mixkit.co/free-sound-effects/discover/clink/) (mk:2936; até 1,4 s) | Mixkit SFX Free | 18,987 | 10,075 |
| `cloth_tear_1.mp3` | Freesound | Tearing fabric (melle_teich) — [página](https://freesound.org/people/melle_teich/sounds/565970/) (fs:565970; até 1,3 s) | CC0 | 27,552 | 7,985 |
| `cloth_tear_2.mp3` | Freesound | Cloth Rip Even Long (Rudmer_Rotteveel) — [página](https://freesound.org/people/Rudmer_Rotteveel/sounds/591527/) (fs:591527; até 1,3 s) | CC0 | 84,325 | 10,910 |
| `page_turn_1.mp3` | Freesound | Page Turn 04 (LilMati) — [página](https://freesound.org/people/LilMati/sounds/397551/) (fs:397551; até 1 s) | CC0 | 23,432 | 7,149 |
| `page_turn_2.mp3` | Mixkit | Single book paging — [página](https://mixkit.co/free-sound-effects/page/) (mk:1101; até 1 s) | Mixkit SFX Free | 83,309 | 8,612 |
| `page_turn_3.mp3` | Freesound | Page Turn, Big Book (supaluci) — [página](https://freesound.org/people/supaluci/sounds/726518/) (fs:726518; até 1 s) | CC0 | 30,476 | 8,612 |
| `scale_tick_1.mp3` | Mixkit | Gear fast lock tap — [página](https://mixkit.co/free-sound-effects/metal/) (mk:2857; até 0,5 s) | Mixkit SFX Free | 35,813 | 4,641 |
| `scale_tick_2.mp3` | Mixkit | Gear metallic lock sound — [página](https://mixkit.co/free-sound-effects/metal/) (mk:2858; até 0,5 s) | Mixkit SFX Free | 35,603 | 4,641 |
| `bag_rummage_1.mp3` | Freesound | Backpack Shuffling.wav (VaderNinja) — [página](https://freesound.org/people/VaderNinja/sounds/574457/) (fs:574457; a partir de 0,4 s; até 1,8 s) | CC0 | 159,094 | 14,881 |
| `bag_rummage_2.mp3` | Freesound | aggressive bag-rummage.WAV (rLess) — [página](https://freesound.org/people/rLess/sounds/367232/) (fs:367232; a partir de 1 s; até 1,8 s) | CC0 | 280,996 | 14,881 |
| `hourglass_1.mp3` | Freesound | Hourglass - Sand flow light (Vrymaa) — [página](https://freesound.org/people/Vrymaa/sounds/825859/) (fs:825859; a partir de 4 s; até 2,6 s) | CC0 | 1,127,760 | 21,359 |
| `hourglass_2.mp3` | Freesound | Hourglass - Sand flow light (Vrymaa) — [página](https://freesound.org/people/Vrymaa/sounds/825859/) (fs:825859; a partir de 16 s; até 2,6 s) | CC0 | 1,127,760 | 21,359 |
| `hourglass_3.mp3` | Mixkit | Sand swish — [página](https://mixkit.co/free-sound-effects/discover/sand/) (mk:1494; até 1,2 s) | Mixkit SFX Free | 62,840 | 10,075 |
| `bone_crack_1.mp3` | Mixkit | Bone breaking with echo — [página](https://mixkit.co/free-sound-effects/discover/bones/) (mk:2937; até 0,9 s; passa-alta 180 Hz) | Mixkit SFX Free | 38,520 | 7,776 |
| `bone_crack_2.mp3` | Freesound | Bone Crack (cb9382) — [página](https://freesound.org/people/cb9382/sounds/872378/) (fs:872378; até 0,9 s; passa-alta 180 Hz) | CC0 | 8,640 | 2,760 |
| `bone_crack_3.mp3` | Freesound | Bone Snap/Break (Ryanz-Official) — [página](https://freesound.org/people/Ryanz-Official/sounds/641074/) (fs:641074; até 0,9 s; passa-alta 180 Hz) | CC0 | 12,336 | 5,268 |
| `bone_fall_1.mp3` | Freesound | Small Bones Breaking.wav (ProductionNow) — [página](https://freesound.org/people/ProductionNow/sounds/234235/) (fs:234235; a partir de 0,2 s; até 1,8 s) | CC0 | 140,193 | 14,881 |
| `bone_fall_2.mp3` | Freesound | Small Bones Breaking.wav (ProductionNow) — [página](https://freesound.org/people/ProductionNow/sounds/234235/) (fs:234235; a partir de 1,5 s; até 1,6 s) | CC0 | 140,193 | 13,418 |
| `head_thud_1.mp3` | Kenney | kenney-impact-sounds/impactSoft_heavy_000.ogg | CC0 | 6,570 | 4,850 |
| `head_thud_2.mp3` | Kenney | kenney-impact-sounds/impactSoft_heavy_001.ogg | CC0 | 6,689 | 5,059 |
| `head_thud_3.mp3` | Kenney | kenney-impact-sounds/impactSoft_heavy_002.ogg | CC0 | 6,749 | 5,059 |
| `king_laugh_1.mp3` | Mixkit | Evil dwarf laugh — [página](https://mixkit.co/free-sound-effects/evil-laugh/) (mk:421; até 2,6 s) | Mixkit SFX Free | 42,267 | 14,045 |
| `king_laugh_2.mp3` | Mixkit | Troll warrior laugh — [página](https://mixkit.co/free-sound-effects/laugh/) (mk:409; até 2,6 s) | Mixkit SFX Free | 95,573 | 21,359 |
| `brew_1.mp3` | Mixkit | Deep water bubbles — [página](https://mixkit.co/free-sound-effects/bubbles/) (mk:1321; até 1,8 s) | Mixkit SFX Free | 57,291 | 14,881 |
| `brew_2.mp3` | Mixkit | Liquid bubble — [página](https://mixkit.co/free-sound-effects/bubbles/) (mk:3000; inteiro, 1,1 s) | Mixkit SFX Free | 36,328 | 9,030 |

**Total:** 34,692,713 → 3,946,795 bytes (88.6% menor).

## Sons próprios das subregiões (`src/render/regionscape.js` CALLS, tocados por `src/scenes/region.js`)
Antes, cada subregião tinha só o ambiente em laço (mar, vento, gente, pássaros, grilos). Agora cada uma tem um ou dois sons do que se vê
nela, com 10 eventos novos (22 arquivos, linhas acima: `gull`, `crow`, `hawk`, `rooster`, `owl`, `wolf_howl`, `bell_toll`, `chimes`,
`creak`, `wings`). O desenho só pede os sons e a cena os toca, então os sons continuam com "menos movimento" ligado.

| Lugar | Som | Quando | Intervalo |
|---|---|---|---|
| Vila das Máscaras | gaivota (`gull`) | de dia | 14–30 s |
| Recife dos Piratas | gaivota; rangido de casco (`creak`) vindo do navio ou da taverna-navio | gaivota de dia; rangido sempre | 9–20 s; 12–26 s |
| Feira da Encruzilhada | galo (`rooster`, com legenda) | de manhã | 16–34 s |
| Necrópole de Vel-Mor | corvo (`crow`); coruja (`owl`) | corvo sempre; coruja de noite | 10–22 s; 16–34 s |
| Aldeia dos Uivos | uivo (`wolf_howl`, com legenda); coruja | de noite | 24–48 s (lua cheia: 2,2× mais vezes e 1,35× mais alto); 15–30 s |
| Vale dos Cogumelos | coruja | de noite | 14–28 s |
| Mosteiro do Juramento | sininhos de vento (`chimes`); sino (`bell_toll`, com legenda) | sininhos sempre; o sino bate 3 vezes quando a hora passa das 6, 12 e 18 | 14–30 s |
| Vila dos Desterrados / Altar do Sol | falcão (`hawk`) | de dia | 16–34 s / 18–36 s |
| Posto do Gelo | rajada: o laço `amb_wind` sobe +0,2 enquanto a neve sopra forte (sem arquivo novo) | quando a rajada passa | o da rajada da cena |

- **De onde vem.** Bicho no céu: o som sai do pássaro desenhado mais perto do meio da tela; se ele estiver longe, sai da borda da tela
  do lado dele. Coisa parada (navio): sai de onde ela está. Bicho longe (coruja, lobo, galo): sai de fora da tela, de um lado ao acaso,
  com mais eco.
- **Mistura.** O pan segue a posição na tela (até 80% para um lado). Fora da tela, o volume cai com a distância, até 15%. O tom varia
  ±6% (o padrão do motor de som) e cada som espera pelo menos 0,3 s antes de tocar de novo. Só uivo, sino e galo têm legenda; os
  outros são clima e não avisam nada.
- **Pombos e gaivotas no chão.** Batem asas (`wings`) quando levantam voo perto do herói, e em 60% das vezes também gritam. De noite eles
  dormem: somem do chão, não levantam voo e não tocam nada.
- **Sino do Mosteiro.** Tocar o sino da aurora (a ação do lugar) agora toca o sino gravado (`bell_toll`). Antes era o tambor grave
  (`drum_deep`) como substituto.
- **Grilos.** O laço de grilos entra quando a noite cai com o herói dentro da subregião. Antes ele só era ligado na entrada.

## Sons reaproveitados (sem arquivo novo)
Eventos que usam sons já registrados acima, com outro tom/volume, porque o som novo seria o mesmo tipo de gravação:

| Evento | Som (tom) | Por quê |
|---|---|---|
| Seraphiel desce depois do Rei (`src/ui/dawn.js`) | `reveal_legend` + `wings` (0.6) + `drum_deep` (0.7) | asas grandes batem devagar; o tambor é a chegada de chefe |
| Beber o Cálice de Seraphiel | `potion` + `reveal_legend` + `wings` (0.75) | a bebida, a luz e as asas que abrem |
| Anjo grita e mergulha, no Céu (`src/scenes/heaven.js`) | `telegraph` + `wings` | o mesmo aviso de quem ataca correndo, mais as asas |
| Oração no portão do Céu | `chimes` + `heal` | sininhos e a vida que volta |
| Pégaso (montar, parado, voar) | `neigh` (1.18), `snort`, `wings` (uma batida a cada 0,57 s) | é um cavalo com asas: o mesmo relincho, mais agudo |
| Pantera (montar, chamar, passos) | `growl` (0.72), `step_dirt` baixo (1.12) | felino grande: o rosnado mais grave e a pata quase muda |
| Lume pego no Avesso, e os sete juntos | `chimes` (sobe a cada um) + `pickup`; `reveal_legend` + `growl` | o brilho que se junta; no sétimo, ela chega |
| Sino do Perdão (`src/scenes/heaven.js`) | `bell_toll` + `wings` | é um sino de bronze, e outros cinco descem na hora |
| O portão se abre e a chegada na cidade | `door_open` + `chimes` | folhas pesadas de madeira e ouro, e os sininhos da rua |
| Rua da cidade do Céu (`src/scenes/skycity.js`) | `amb_birds` + `amb_wind` + `amb_sea` baixinhos; `chimes` ou `wings` a cada 14–26 s; `step_stone` | pássaros, altura e a água do canal; passos em mármore |
| Entrar numa luta do Coliseu | `drum_deep` + `cheer` | o tambor de chefe e a arquibancada cheia |
| MARLENIO V perde um pedaço da vida (`src/scenes/combat.js`) | `rubble` (1.25) + `drum_deep` (1.2 → 0.8) | pedra que quebra, mais grave a cada pedaço |
| Os quatro vencidos: o líder se levanta | `rubble` (0.6) + `bell_toll` (0.7) | algo pesado sai do lugar, lá no alto |
| MARLENIOLTZ I chega (`src/scenes/ltzfight.js`) | `drum_deep`, `creak` + `rubble` quando as armas saem da mão dos donos, `thunder`, `growl`, depois `boss_heart` | silêncio primeiro, a arquibancada range, e a música só entra com o nome dele |
| Uma arma mira | `telegraph` + `creak` | o mesmo aviso das outras lutas, com madeira forçada |
| Espada, martelo, machado e arco caem | `swing_light`/`swing_heavy` + `clash`; `slam` + `rubble`; `swing_heavy` duas vezes; `arrow_shot` + `arrow_whizz` | cada arma soa como ela é, com o golpe no instante da queda |
| Ele perde o controle | `mirror_chime` + `clash` + `bone_fall` | algo de cristal que quebra e as quatro armas no chão |
| Pisar numa arma caída | `pickup` + `whiff` + `cheer` | ela sai voando, e o dono comemora na arquibancada |
| Ele morre e volta | `death`, `heartbeat`, depois `thunder` + `growl` | dois segundos de silêncio com um coração batendo antes do trovão |
| Mente do Primeiro ataca | `swing_light` ou `arrow_shot` | a mesma arma, sem mão |
| Descer voando do mirante | `wings` (0.8) + `whiff` (0.6) | asas grandes e o ar que passa |
| Devoto furioso na praça | `gasp`, depois `telegraph` (0.9) | alguém se espanta antes do grito |
| Semente Voraz brota | `trap_trigger` (1.25) + `heal` (0.8) | estalo de madeira + vida voltando |
| Coração da Floresta (raízes) | `trap_trigger` (0.8) | raiz saindo do chão |
| Pele de Musgo / Bênção da Floresta | `heal` (1.25 / 1.0) | cura leve |
| Cervo Branco (montar, chamar) | `snort` (1.45, vol 0.32) | nenhuma biblioteca livre tem gravação de cervo: o bufo do cavalo mais agudo e baixinho fica no lugar (substituto declarado) |
| Lobo de Guerra andando | `step_dirt` (1.35, vol 0.15–0.22), um por pisada | pata macia na terra, sem laço de casco (reaproveitado, mais agudo) |
| Montar / apear | `shuffle` (vol 0.4) + grito do bicho; apear: `step_dirt` + `shuffle` | couro da sela e o pé no chão (reaproveitados) |
| Marrada do carneiro | `hit_heavy` (vol 0.8) + `slam` (+0,05 s) + `bleat` (+0,08 s) | a pancada dos chifres, o corpo no chão e o carneiro (reaproveitados + o balido novo) |
| Casco do carneiro e do cervo | `hoof_trot` / `hoof_gallop` (tom 1.22 / 1.12, vol 0.7 / 0.32) | o mesmo laço do cavalo, mais agudo (bicho mais leve) e, no cervo, quase mudo (ele é o bicho silencioso) |
| Emboscada / Véu | `dodge` (0.6) | sair da sombra |
| Roubar Sombra | `debuff` (1.3) | algo tirado do alvo |
| Corrompido perto (praça da mata) | `drum_deep`, `heartbeat` (legenda própria) | ameaça e o coração da mata |
| Colher seiva | `pickup` + `reveal_uncommon` | coleta com um brilho |
| Colher cogumelo | `step_grass` + `pickup` | o pé no mato e a coleta |
| Destilar | `brew` (novo, acima) + `potion` (1.25, +0,55 s); receita nova: `reveal_uncommon` (+0,8 s); posto novo: `levelup` | o caldo borbulha e o vidro enche |
| Arremesso de frasco (bomba e Destilaria) | `swing_light` (0.8) ao lançar; no alvo `ice` (1.35) + `fire_hit` (fogo) ou `debuff` | o braço, o vidro estourando e o que ele leva |
| Lampejo (sumir / aparecer) | `whiff` + `dodge` (1.3) | deslocamento de ar, rápido |
| Poço de Gravidade | `drum_deep` (0.8) + `debuff` (0.7) | puxão grave |
| Tempestade Arcana | `thunder` (1.1, volume sobe com os estados consumidos) | raio |
| Âncora do Tempo (marca / volta) | `ui_tick` (0.7 / 0.6) + `heal` (0.8) | tique de relógio |
| Imagem Espelhada (cria / quebra) | `reveal_uncommon` + `barrier` (1.4) / `block` (1.6) + `whiff` | brilho / estilhaço agudo |
| Luta de rua (vampiro na praça) | `amb_crickets`, `amb_wind`, `amb_rain` sem `amb_crowd` | rua de noite, sem plateia |
| Cripta do Ritual de Sangue | `amb_fire` 0,2 e `amb_wind` 0,06, sem plateia nem chuva | o crepitar baixo das oito velas e uma corrente de ar; lugar coberto |
| Templo da Vigília | `amb_birds`, `amb_wind`, `amb_rain` da hora, sem plateia | a céu aberto, de dia |
| Arremesso (pilo, facas, funda, rede) | `swing_light` (1.25 facas, 1.4 funda) / `swing_heavy` (0.9 rede) ao lançar; o acerto usa os sons de golpe | o braço cortando o ar; a rede é mais pesada |
| Na Brecha (manoplas) | `hit_blunt` (1.15) + pausa de 50 ms | soco de metal entrando no meio do gesto |
| Aparar (braçadeiras) | `block` (1.3) + `hit_blade` (1.5, baixo) | a lâmina escorrega no metal |
| Bater e Sair / Impulso | `dodge` (1.2) / `whiff` (0.8) | passo rápido / arrancada |
| Empurrão (na borda, uma vez por luta) | `guard` (0.8, vol 0.9) + `whiff` (0.9, vol 0.5) | baque surdo do escudo/braço no peito e o ar deslocado; o empurrado desliza com pó (reaproveitados: nenhum som de empurrão gravado ainda) |
| Rival bebe poção | `potion` (0.9) + `heal` (0.9), as bolinhas do nome apagam com um pulo | os mesmos do herói: o rival usa a mesma poção (reaproveitados) |
| Espólio: poção que o rival não bebeu | `potion` (0.7, rate 1.1) na tela de resultado | o vidro tilintando na bolsa (reaproveitado, um pouco mais agudo) |
| Treino com o mestre | `swing_heavy` (0.6) + `clash` (0.45, +0,25 s) + `coin` (0.5, +0,5 s) | um golpe, o mestre apara, o ouro pago (reaproveitados) |
| Barbeiro: pagar o corte | `barber_snip` (novo, acima) + `coin` (+0,12 s) | a tesoura e depois o ouro no balcão (a moeda é a de sempre) |
| Bico em Porto (amarrar carga): acerto / erro | `knock` (0.7, sobe 4% a cada acerto) / `whiff` (0.5, rate 0.9) | o nó batendo na madeira do fardo / a corda que escapa |
| Bico em Gorkhal (quebrar pedra): acerto / erro | `slam` / `hit_blunt` | a marreta no veio / a pancada seca que não racha |
| Bico em Sylvaneth (encordoar arcos): acerto / erro | `arrow_shot` / `whiff` | a corda que canta / a corda frouxa |
| Bico em Kharzum (malhar na forja): acerto / erro | `forge` / `hit_blunt` | o martelo no ferro no ponto / ferro frio |
| Bico: acerto paga | `coin` (0.35, +0,08 s) junto do som do ofício | moeda a cada acerto |
| Bico: fim | `coin_big` (0.6); sem nenhum acerto, `ui_deny` (0.6) | o patrão paga / não paga |
| Cartaz aceito | `shuffle` (0.6) + `latch` (0.4, +0,2 s) | o papel arrancado do quadro e dobrado |
| Descoberta (lugar novo) | `reveal_uncommon` (0.55) com o aviso | o mesmo brilho de peça incomum: achado (reaproveitado) |
| Inscrição no torneio | `coin` (0.6) | a taxa paga |
| Campeão do torneio | `fanfare_boss` (a 3ª luta é "campeão") | a fanfarra de chefe que já existe |
| Nível vindo de fora da luta | `levelup` (1.0) + a faixa dourada | o mesmo da tela de resultado |
| Abrir a Taverna | `door_open` (0.45) no lugar do `ui_open` | a porta de madeira (tema do painel, `UI.THEME_SFX`) |
| Abrir o Quadro da Cidade e o Guia | `shuffle` (0.55 / 0.45) | papel |
| Abrir a Ferraria | `forge` (0.3) | uma batida de martelo, baixinha |
| Covil: olhar a boca na estrada | `cave_drip` (0.35, tom 0.9) | a gota lá dentro, ouvida da entrada |
| Covil: entrar / sair | `step_stone` (0.5 / 0.4) e a faixa com `title_hit` (0.35, tom 0.75) | o passo na pedra |
| Covil: andar lá dentro | `step_stone` (0.18–0.28, tom 0.84–1.0) | o mesmo passo da estrada, mais grave |
| Covil: ambiente | `amb_fire` (0.16) + `amb_wind` (0.07), na gruta `amb_sea` (0.14); gotas `cave_drip` soltas a cada 2,2–5,5 s, tom 0.8–1.25 | tochas, corrente de ar, mar lá fora; a gota nunca em laço |
| Covil: morcegos do teto soltando | `bat_flap` (arquivo novo, ver Fontes; 0.45–0.6, tom 0.92–1.12), uma vez por bando, quando o herói chega a ~230 un. | asas de couro batendo rápido; os morcegos da noite na estrada e na floresta ficam calados (longe, no céu) |
| Covil: música | `forest_night` andando, `combat_crypt` na luta, `boss` no chefe | as faixas CC0 que já existem (nenhuma nova) |
| Covil: encostar em quem guarda / desafiar | `telegraph` (0.35, tom 0.7) / `telegraph` (0.5, tom 0.8), chefe `drum_deep` (0.5) | o aviso de golpe que vem |
| Covil: sala limpa / chefe vencido | `door_open` (0.35, tom 0.8) / `fanfare_boss` + `rubble` (0.75) e tremida | a passagem abre / o teto cede |
| Covil: abrir o baú | `chest_open` (0.7) + `coin_big` (0.6, +0,45 s) + `reveal_uncommon` (0.45, +0,6 s) | tampa, moedas, o brilho da peça |
| Covil: baú com o chefe vivo | `ui_deny` | não dá |
| Covil: a regra do lugar no começo da luta | `debuff` (0.45, tom 0.85) + anel nos dois | o mesmo som de estado ruim, porque pega os dois |
| Salteador: sai do mato pelas costas | `shuffle` (0.6) + `step_grass` (0.5, +0,1 s) | as folhas mexendo e o pé no capim |
| Salteador: vê você e parte para cima | `telegraph` (0.55) + `swing_heavy` (0.3, tom 0.8, +0,12 s) e a faixa vermelha "Atacado!" | o aviso de golpe e a arma sendo erguida |
| Investida: portão, covil ou saída da mata na fuga | `ui_deny` | não dá tempo |
| Jornada: aceitar no Quadro | `shuffle` (0.6) + `latch` (0.4, +0,2 s) | o papel e o prego do quadro, como o cartaz de procurado |
| Jornada: examinar a pista | `shuffle` (0.5) + `reveal_uncommon` (0.35, +0,1 s) | mexer na peça e achar algo |
| Jornada: capítulo pago | `coin_big` (0.55) + `reveal_uncommon` (0.4, +0,12 s); subiu de nível, `levelup` (0.7) | as moedas e o brilho do achado |
| Jornada: o vigia avista você / desafiar | `equip` (0.45, tom 0.9) + `step_dirt` (0.35) / `equip` (0.5) | ele firma o pé e mostra a arma; não é o aviso de golpe (ele não ataca sozinho) |
| Jornada: a emboscada sai do mato | `shuffle` (0.6) + `step_grass` (0.5) + `telegraph` (0.55) + `swing_heavy` (0.3, tom 0.8) e a faixa "Emboscada!" | o mesmo do salteador: é a mesma luta obrigatória |
| Jornada: fim (relíquia no resultado) | `reveal_legend` | o mesmo som de peça lendária |
| Relíquia Garrafa: gole rápido | `whiff` (0.5, tom 1.3) + anel verde-mar | o gole rápido, já de pé |
| Relíquia Chifre: golpe de oportunidade | `drum_deep` (0.6, tom 1.1) + tremida 0.25 | o toque grave do chifre |
| Relíquia Semente: raiz | `step_grass` (0.5, tom 0.8) + raízes verdes no pé | o capim mexendo sob o pé parado |
| Relíquia Picareta: desmonte | `block` (0.45, tom 1.25) + `rubble` (0.25, tom 1.4) + lascas cinza; "Interrompido!" do `stun` | metal batendo e lascas caindo |
| Abrir a Armaria e a Ficha | `equip` (0.5 / 0.35) | couro e metal da armadura |
| Abrir o Mercado Arcano | `star` (0.4) | o brilho de feitiço |
| Abrir o Mestre de Estilos | `swing_light` (0.35) | um golpe de treino no ar |
| Abrir a Arena | `drum_deep` (0.45) | o tambor do coliseu |
| Abrir o Banco | `coin` (0.4) | moeda |
| Abrir o Portão | `latch` (0.5) | o ferrolho do portão |
| Abrir o Beco | `step_stone` (0.45) | passos na pedra da rua |
| Abrir o coração e o espírito da floresta | `step_grass` (0.45) | passos na grama |
| Abrir um encontro da estrada | `step_dirt` (0.4) | passos na terra |
| Pergunta por cima de um painel ("Vender item raro?") | `ui_open` | herda o tema de baixo, mas com o som comum (é uma pergunta, não um lugar) |
| Ancorado / Falange | `guard` (0.7 / 0.85) | pé firme, escudo erguido |
| Chão Firme (botas cravadas) | `step_dirt` (0.7) | os cravos mordendo a areia |
| Eco / Maré / Juramento (anéis) | `cast` (1.5) / `heal` (1.3) / `barrier` (1.2) | magia sem custo, mana voltando, promessa cumprida |
| Forja: batida no metal | `forge` (0.78 errou / 1.0 ponto / 1.12 miolo) + `clash` (1.35, só no miolo) ou `hit_blunt` (0.7, ao errar); `fire` baixo ao abrir | martelo na bigorna; o tom diz a nota antes do ícone |
| Forja / Ateliê: grau da runa | `reveal_uncommon` / `reveal_rare` / `reveal_legend` (grau I / II / III) | a mesma escada de raridade das recompensas |
| Ateliê: a runa brota | `step_grass` + `heal` (1.25) + `reveal_uncommon` | folhas se abrindo e vida |
| Runa cresceu (cartão de vitória) | `reveal_rare` | promoção, como um item raro |
| Cerco / Crisol | `debuff` (0.8) / `fire_hit` (1.3) + `debuff` (1.1) | o braço pesa / o mal volta queimando |
| Mente de Pedra / Fardo / Fardo pela metade | `barrier` (1.4) / `drum_deep` (1.2) / `guard` (0.9) | a mana apara / a dívida fica / a guarda alivia |
| Canto (a arma canta / o canto corta) | `whiff` (1.6) / `hit_blade` (1.45) + `whiff` (1.7) | zumbido agudo e o corte de novo |
| Olho Fino / Orvalho / Espinheiro | `arrow_whizz` (1.35) / `heal` (1.45, baixo) / `trap_trigger` (1.25) | mira / gotas / galhos saindo do chão |
| Pacto, Castigo, Mártir, Anjo (linhagens) | `bleed`+`buff`, `barrier` grave, `drum_deep`+`heal`, `cast`+`heal` agudos | ver §4.14 da especificação |
| Estrada: passos | `step_stone` (serra, ermo) / `step_grass` (bosque, campos) / `step_dirt` (costa) a cada 4º passo, `step_dirt` nos outros; tom ±8% | o chão de terra batida da estrada com o piso da terra por cima |
| Estrada: fundo de cada terra | `amb_sea` 0,2 + `amb_birds` 0,28 (costa), `amb_birds` 0,34 + `amb_wind` 0,12 (campos), `amb_wind` 0,3 (ermo), `amb_birds` 0,42 (bosque), `amb_wind` 0,4 (serra); misturados pelo mesmo peso das terras na divisa; de noite `amb_crickets`, com chuva `amb_rain` | o som troca junto com a paisagem, aos poucos |
| Estrada: portão, faixa de terra nova | `door_open` (0.45–0.5) / `title_hit` (0.3, tom 1.1) | o portão da cidade / a mesma vinheta das faixas de título |
| Estrada: carroça, viajante, bicho | — (sem som próprio ainda) | **falta**: rodas de madeira, boi, casco e o salto do bicho entram com a #26 (sons gravados) |
| Encontro: aceitar pedido | `unlock` (0.5) | o mesmo "abriu" das portas: algo novo no mapa |
| Encontro: consertar a carroça | `forge` (0.5) + `step_wood` + `knock` (0.35 / 0.6 s depois) | martelada, madeira assentando, a roda encaixa |
| Encontro: bando grita / vai atacar | `whistle` (0.5) + `telegraph` (0.45) | assobio do bando e o aviso de perigo de sempre |
| Encontro: bando desiste e volta | `ui_back` (0.3, sem legenda) | recuo |
| Encontro: emboscada (atacar pelas costas) | `dodge` (0.5) | sair da sombra, como Emboscada |
| Encontro: treino do bando / ladrão ameaça | `swing_light` / `whiff` (0.25, sem legenda) | golpes no ar ao fundo |
| Encontro: altar (oferenda) | `buff` (0.7) + `reveal_rare` (0.15 s depois) | bênção com brilho de raro |
| Encontro: fogueira (descansar) / ferido curado | `heal` (0.5–0.6) | vida voltando |
| Encontro: ruínas (empurrar a pedra / baú / armadilha) | `step_stone` + `latch` / `unlock` / `trap_trigger` | pedra arrastada, trinco, tampa, mola |
| Encontro: pagamento | `coin_big` ou `pickup` + `reveal_uncommon`; `levelup` se subir | os mesmos das recompensas da arena |
| Encontro: mercador de estrada | `coin` / `potion` (compra), `ui_deny` (sem ouro) | os mesmos da loja |
| Banco: guardar / sacar | `coin` (0.6) / `coin_big` (0.6), tom ±6% | moedas entrando no cofre / saindo para a bolsa |
| Banco: cofre guardar / pegar | `latch` (0.55) / `unlock` (0.55) | trinco do cofre |
| Pausa: baixar cópia do herói | `latch` (0.5) | trinco (um arquivo guardado) |
| Aviso de primeira vez: aparece / Entendi | `ui_toast` (0.6) / `back` | beliscão de corda curto (pede atenção sem assustar); o Guia usa o clique de botão |
| Banco: juros ao voltar à praça | `coin` (0.5) + aviso | moeda pingando |
| Beco: entrar | `shuffle` (0.5) | palha e pano mexidos (sem porta) |
| Dormir: quarto / rua tranquila / roubado | `door_open` / `shuffle` + `heal` / `gasp` + `coin` grave (0.8) | porta de manhã / espreguiçar / susto e moedas indo embora |
| Fadiga: ganhou um nível, 3 noites em claro | `heartbeat` (0.35–0.45) | coração pesado |
| Fundos das cidades: mar do Porto, vulcão de Gorkhal, braseiros | — (sem som próprio ainda) | **falta**: ondas e gaivotas no Porto, ronco do vulcão e estalo dos braseiros entram com a #26; as presas de vampiro e a troca de nomes não fazem som |
| Poção bebida fora da luta | `potion` (0.7) + `heal` (0.5) 180 ms depois | os mesmos da luta |
| Comprar uma ferramenta (Balança, Mortalha, Caixa de Gelo, Saco) | `buy` + `coin` + `reveal_uncommon` | a compra de sempre, com um brilho de "coisa rara" |
| Calendário da Anciã: comprar / girar a lua | `coin_big` + `page_turn` (novo); girar: `page_turn` + `chimes` (0,35) | papel do calendário + o sino de vento do Vale |
| Ampulheta de Esporos: trocar com a fada | `hourglass` (novo) + `reveal_rare` | areia correndo + a revelação rara |
| Balança: pego no flagra | `scale_tick` (novo, tom 0.7) + `boo` (0,5) | o ponteiro, e a feira vaiando |
| Receptador: esfriar a peça | `forge` (0,45) + `coin` | lixa e martelo no cabo + o pagamento |
| Mortalha: vestir | `cloth_tear` (novo, tom 0.6, vol 0.25) + `equip` | pano grosso se assentando (o rasgo bem mais grave e baixo) |
| Morto desconfiado ("Hm...?") | `growl` (tom 0.62, vol 0.16) | um rosnado baixinho de quem farejou alguma coisa |
| Espelho Solar | `mirror_chime` (novo, tom 1.35) + clarão | o mesmo vidro do espelho, mais agudo (é luz, não reflexo) |
| Revista no portão | `bag_rummage` (novo) | a bolsa virada de boca para baixo |

**Músicas gravadas** (`assets/audio/music/`, lista por cena em `src/data/music-manifest.js`, tocador em `src/core/music.js`). Todas **CC0**
(OpenGameArt, licença conferida na página de cada uma; páginas com CC-BY, OGA-BY ou NC ficaram de fora). Mixkit não entra: a licença de
música da Mixkit proíbe uso em videogames. A trilha procedural de antes continua como reserva: toca se o arquivo falha ou demora (3 s; 1,5 s
se nada estiver tocando) e cede lugar à gravada quando ela chega.

**Estrada a pé** (sem arquivo novo): cada terra toca uma faixa da sua cidade com os mesmos pontos de laço — Costa: `porto_minstrel`; Campos do
Meio: `forest_peace`/`forest_explore`; Ermo: `gorkhal_tribal`; Bosque: `sylvaneth_whisper`; Serra: `kharzum_shore`; de noite, `forest_dark` em
toda estrada. Troca na divisa com o crossfade de 1,6 s; a reserva gerada é a da floresta. A estrada ainda não tem trilha própria.

Escolha: as faixas não foram ouvidas por uma pessoa — foram escolhidas pela descrição do autor, pela medição (loudness, faixa dinâmica LRA)
e pelo espectrograma (`tools/music/ana.py`). Ficaram de fora as que tinham cara de sintetizador/chiptune ou MIDI cru: *Fighting is not an
option* (inspirada em Mega Man; espectrograma em grade de ondas quadradas), *Final Stand* (LRA 0,6: sem dinâmica nenhuma), *Night of the
Streets* (o autor avisa que a qualidade é ruim), *Prepare your swords* (exportada do MuseScore), *Shrine* e *Dark Shrine* (LMMS) e
*Within the abandoned castle* (ambiente quase mudo, −38 LUFS).

Processamento (`tools/music/build.py`): laço pelo período que a própria música repete (`find_loop.py` do pipeline, por croma) refinado
na batida por correlação da forma de onda (`loopfit.py`); emenda com crossfade de igual potência de 1,2 s (o começo do corpo funde o que
viria depois do fim com o que vem depois do início); faixas já feitas para laço com 40 ms de sobreposição na emenda; 0,5 s de folga dos dois
lados (cópia do fim antes, do começo depois) para o atraso do codificador MP3 nunca cair na emenda; loudness por cena (arena −14, campeão
−13,5, cidades −16,5 a −18, floresta −19 LUFS), limitador a −1 dBFS, MP3 estéreo 44,1 kHz 96 kb/s. Verificação (`seamcheck.py`, no MP3
já decodificado): periodicidade ±0,25 s em volta da emenda ≥ 0,985 em todos os laços e nenhum degrau na amostra da emenda (os picos de
energia que aparecem são ataques musicais: o pico de 1 ms na emenda não passa do que vem nos 10 ms seguintes). No navegador: decodificadas a
32 kHz (metade da memória), laço por `loopStart/loopEnd` exato na amostra, crossfade de 1,6 s entre cenas, posição retomada ao voltar.

| Arquivo | Cena | Faixa (arquivo original) | Autor | Página | Licença | Bytes originais | Bytes no jogo | Corte | Laço (s no arquivo) | LUFS antes → depois |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `title_legend.mp3` | título | A Legend Will Rise.mp3 | CodeManu | [a-legend-will-rise-orchestral](https://opengameart.org/content/a-legend-will-rise-orchestral) | CC0 | 2.785.768 | 846.412 | peça inteira que recomeça (silêncio aparado) | 0.5–69.95703 | -10.1 → -16.0 |
| `battle_cynic.mp3` | arena (rodízio) | battleThemeA.mp3 | cynicmusic | [battle-theme-a](https://opengameart.org/content/battle-theme-a) | CC0 | 3.289.143 | 644.224 | corpo 36.05–88.66 s, crossfade 1.2 s | 0.5–53.11227 | -9.8 → -14.0 |
| `battle_pursuit.mp3` | arena (rodízio) | determined_pursuit_loop.wav | Emma_MA | [determined-pursuit-epic-orchestra-loop](https://opengameart.org/content/determined-pursuit-epic-orchestra-loop) | CC0 | 19.052.830 | 1.308.466 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–108.46 | -12.8 → -14.0 |
| `battle_qazi.mp3` | arena (rodízio) | QaziJamJam.wav | Emma_MA | [qazijamjam-orchestral-battle-theme](https://opengameart.org/content/qazijamjam-orchestral-battle-theme) | CC0 | 41.298.176 | 844.845 | corpo 90.39–159.72 s, crossfade 1.2 s | 0.5–69.83331 | -12.6 → -14.0 |
| `boss_junkala.mp3` | campeão | Juhani Junkala - Epic Boss Battle [Seamlessly Looping].wav | SubspaceAudio | [boss-battle-music](https://opengameart.org/content/boss-battle-music) | CC0 | 21.773.152 | 1.493.413 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–123.88859 | -6.8 → -13.5 |
| `boss_heart_evil.mp3` | Coração corrompido | Evil Approach.wav | nene | [evil-approach](https://opengameart.org/content/evil-approach) | CC0 | 19.541.668 | 826.977 | peça inteira que recomeça (silêncio aparado) | 0.5–68.35048 | -15.4 → -14.0 |
| `street_nightmares.mp3` | vampiro na rua | Fall of Nightmares [orchestral]_mastered.wav | nene | [fall-of-nightmares-epic-orchestral](https://opengameart.org/content/fall-of-nightmares-epic-orchestral) | CC0 | 15.547.474 | 502.223 | corpo 24.70–65.49 s, crossfade 1.2 s | 0.5–41.29 | -15.5 → -14.5 |
| `crypt_dramatic.mp3` | cripta (Ritual de Sangue) | Heavy Concept A Bass Master.wav | cynicmusic | [dramatic-boss-encounter](https://opengameart.org/content/dramatic-boss-encounter) | CC0 | 7.045.424 | 485.295 | peça inteira que recomeça (silêncio aparado) | 0.5–39.87469 | -16.7 → -15.0 |
| `temple_endgame.mp3` | templo (Vigília) | ChoirChordsBassMaster.wav | cynicmusic | [epic-endgame-cinematic](https://opengameart.org/content/epic-endgame-cinematic) | CC0 | 32.182.224 | 1.107.218 | peça inteira que recomeça (silêncio aparado) | 0.5–91.70785 | -12.8 → -15.0 |
| `wild_swordfight.mp3` | luta na mata | Swordfight_0.ogg | Kistol | [swordfight](https://opengameart.org/content/swordfight) | CC0 | 1.663.599 | 691.558 | peça inteira que recomeça (silêncio aparado) | 0.5–57.07143 | -13.4 → -14.5 |
| `wild_war.mp3` | luta na mata | war theme ver 2_0.ogg | Spring Spring | [war-theme](https://opengameart.org/content/war-theme) | CC0 | 6.890.306 | 693.752 | corpo 203.20–259.95 s, crossfade 1.2 s | 0.5–57.25 | -11.3 → -14.5 |
| `porto_market.mp3` | Porto Helênico, dia | Loop_Market_Day_0.mp3 | RandomMind | [medieval-market-day](https://opengameart.org/content/medieval-market-day) | CC0 | 2.596.640 | 791.241 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–65.37429 | -8.1 → -17.0 |
| `porto_minstrel.mp3` | Porto Helênico, dia | Loop_Minstrel_Dance_0.wav | RandomMind | [medieval-minstrel-dance](https://opengameart.org/content/medieval-minstrel-dance) | CC0 | 19.865.506 | 688.110 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–56.76771 | -12.5 → -17.0 |
| `gorkhal_orcs.mp3` | Gorkhal, dia | orcs_victorious_2024.ogg | Bobjt | [orcs-victorious](https://opengameart.org/content/orcs-victorious) | CC0 | 2.785.181 | 737.011 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–60.8471 | -9.6 → -16.5 |
| `gorkhal_tribal.mp3` | Gorkhal, dia | Of Far Different Nature - Tribal (CC0).mp3 | Of Far Different Nature | [tribal](https://opengameart.org/content/tribal) | CC0 | 7.692.496 | 588.740 | corpo 142.20–190.20 s, crossfade 0.08 s | 0.5–48.5 | -12.8 → -17.0 |
| `sylvaneth_whisper.mp3` | Sylvaneth, dia | forest_whisper_theme.zip | CleytonKauffman | [forest-whisper-theme](https://opengameart.org/content/forest-whisper-theme) | CC0 | 14.110.876 | 999.698 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–82.74571 | -29.8 → -18.0 |
| `sylvaneth_forest.mp3` | Sylvaneth, dia | beautiful_forest_16bit_44.1khz_1.ogg | nene | [beautiful-forest-orchestra](https://opengameart.org/content/beautiful-forest-orchestra) | CC0 | 3.754.646 | 848.920 | peça inteira que recomeça (silêncio aparado) | 0.5–70.18587 | -15.0 → -18.0 |
| `kharzum_feast.mp3` | Kharzum, dia | Loop_Kings_Feast_0.wav | RandomMind | [medieval-kings-feast](https://opengameart.org/content/medieval-kings-feast) | CC0 | 14.244.516 | 981.204 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–81.20966 | -20.8 → -17.0 |
| `kharzum_shore.mp3` | Kharzum, dia | vikings_at_shore.wav | Eldritch Grim | [viking-tales](https://opengameart.org/content/viking-tales) | CC0 | 8.712.270 | 605.040 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–49.84884 | -17.7 → -17.0 |
| `night_bard.mp3` | cidades à noite | Loop_The_Bards_Tale.wav | RandomMind | [medieval-the-bards-tale](https://opengameart.org/content/medieval-the-bards-tale) | CC0 | 10.183.830 | 705.037 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–58.18986 | -12.0 → -18.0 |
| `night_inn.mp3` | cidades à noite | Loop_The_Old_Tower_Inn.wav | RandomMind | [medieval-the-old-tower-inn](https://opengameart.org/content/medieval-the-old-tower-inn) | CC0 | 8.811.712 | 611.623 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–50.41138 | -17.4 → -18.0 |
| `forest_peace.mp3` | Floresta, dia | Peaceful Forest.wav | Samza | [peaceful-forest](https://opengameart.org/content/peaceful-forest) | CC0 | 22.265.130 | 769.612 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–63.56937 | -27.8 → -19.0 |
| `forest_explore.mp3` | Floresta, dia | Exploration_0.mp3 | RandomMind | [medieval-exploration](https://opengameart.org/content/medieval-exploration) | CC0 | 9.446.112 | 955.186 | corpo 97.90–176.44 s, crossfade 1.2 s | 0.5–79.04 | -21.4 → -19.0 |
| `forest_dark.mp3` | Floresta, noite | GameMusic_ForestTheme_24_0.mp3 | cynicmusic | [dark-forest-theme](https://opengameart.org/content/dark-forest-theme) | CC0 | 1.942.315 | 1.129.161 | arquivo inteiro, feito para laço (40 ms de sobreposição na emenda) | 0.5–93.52186 | -15.5 → -19.0 |
| `sting_victory.mp3` | vinheta de vitória | victory_0.mp3 | RandomMind | [medieval-victory-theme](https://opengameart.org/content/medieval-victory-theme) | CC0 | 519.985 | 388.433 | uma vez | — | -10.7 → -14.0 |
| `sting_defeat.mp3` | vinheta de derrota | defeat_0.mp3 | RandomMind | [medieval-defeat-theme](https://opengameart.org/content/medieval-defeat-theme) | CC0 | 726.746 | 542.033 | uma vez | — | -9.6 → -15.0 |

Total no jogo: 21.015.293 bytes (cada cena baixa só as suas, 0,4–1,5 MB).

Trilha procedural de reserva (`src/core/music.js`): título, praça de dia/noite, floresta de dia (dórico, 74 bpm, lira esparsa e aulo) e de noite
(eólio, 54 bpm, taiko esparso), luta e campeão.
