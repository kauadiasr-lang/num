# AUDIO.md — registro dos sons

Todos os efeitos são **gravações reais** de bibliotecas gratuitas para uso comercial sem crédito obrigatório; cada evento do jogo usa 2 a 5 variações (sorteadas com leve variação de tom) e mais de uma biblioteca, para o jogo não soar igual a todos que usam uma só.

- **Mixkit** — Mixkit Sound Effects Free License (uso comercial, sem crédito).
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

**Total:** 25,389,487 → 2,829,921 bytes (88.9% menor).

## Sons reaproveitados (sem arquivo novo)
Eventos que usam sons já registrados acima, com outro tom/volume, porque o som novo seria o mesmo tipo de gravação:

| Evento | Som (tom) | Por quê |
|---|---|---|
| Semente Voraz brota | `trap_trigger` (1.25) + `heal` (0.8) | estalo de madeira + vida voltando |
| Coração da Floresta (raízes) | `trap_trigger` (0.8) | raiz saindo do chão |
| Pele de Musgo / Bênção da Floresta | `heal` (1.25 / 1.0) | cura leve |
| Emboscada / Véu | `dodge` (0.6) | sair da sombra |
| Roubar Sombra | `debuff` (1.3) | algo tirado do alvo |
| Corrompido perto (praça da mata) | `drum_deep`, `heartbeat` (legenda própria) | ameaça e o coração da mata |
| Colher seiva | `pickup` + `reveal_uncommon` | coleta com um brilho |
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

**Músicas:** não há arquivos de música; as trilhas são procedurais (`src/core/music.js`). A Floresta tem duas novas, `forest_day`
(dórico, 74 bpm, lira esparsa e aulo) e `forest_night` (eólio, 54 bpm, taiko esparso, mais reverberação).
