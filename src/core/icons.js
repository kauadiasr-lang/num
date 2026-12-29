/* Ícones SVG autorais — um só traço (1,7), cantos redondos, grade 24×24, herdam a cor do texto.
 * Substituem emoji (que muda de aparência em cada sistema) e dão ao jogo uma identidade visual única. */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const P = {
    sword: '<path d="M20.5 3.5h-4l-9 9 4 4 9-9z"/><path d="M5 13l6 6"/><path d="M8 16l-4 4"/><circle cx="3.6" cy="20.4" r="1"/>',
    dagger: '<path d="M19.5 4.5l-8.5 8.5-2.5-2.5L17 2z" transform="translate(1 1)"/><path d="M8 11l5 5"/><path d="M10.5 13.5L5 19"/><circle cx="4.2" cy="19.8" r="1"/>',
    axe: '<path d="M5 20L15 8"/><path d="M13 3.5c4.5-.5 7.5 2 7.5 6.5l-4.5 1.5-5-5z"/>',
    hammer: '<path d="M6 20l8-8"/><path d="M12 4.5l7.5 7.5-3 3-7.5-7.5z"/>',
    spear: '<path d="M4 20L17 7"/><path d="M17 7l-.5-4.5 5 5z"/><path d="M6.5 17.5l1.5 1.5"/>',
    staff: '<path d="M5 20L16 9"/><circle cx="17.5" cy="6.5" r="3"/><path d="M15.5 4.5l4 4"/>',
    wings: '<path d="M12 20c-1-4-1-8 0-12M12 9C9 4 5 3 2 3c0 4 1 7 4 9-1 0-2 0-3-.500.500 3 3 5 6 5M12 9c3-5 7-6 10-6 0 4-1 7-4 9 1 0 2 0 3-.500-.500 3-3 5-6 5"/>',
    chalice: '<path d="M6 3h12v4a6 6 0 0 1-12 0zM12 13v6M8 21c0-1.500 1.500-2 4-2s4 .500 4 2z"/><path d="M8.500 6.500h7"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l8-8"/>',
    fang: '<path d="M6 4h12"/><path d="M8 4c0 6 1.5 11 3 16 .5-5 .5-10 0-16"/><path d="M16 4c0 5-1 9-2.4 12-.4-4-.4-8 0-12"/>',
    bat: '<path d="M12 9c-1 0-1.6-1-1.6-2 .6.5 1 .5 1.6.5s1 0 1.6-.5c0 1-.6 2-1.6 2z"/><path d="M12 9c-3-3-6-3-9-1 1 1 1.5 3 1 4.5 1.5-1 3-.6 4 .8.4-1.6 2-2.6 4-1.3 2-1.3 3.6-.3 4 1.3 1-1.4 2.5-1.8 4-.8-.5-1.5 0-3.5 1-4.5-3-2-6-2-9 1z"/>',
    tree: '<path d="M12 21v-5"/><path d="M12 3l-6 8h3l-4 5h14l-4-5h3z"/>',
    seed: '<path d="M7 16.5c0-3 2.3-5 5-5s5 2 5 5-2.3 4-5 4-5-1-5-4z"/><path d="M12 11.5V6"/><path d="M12 8c-1.6-2-3.6-2.3-5-1.5 1 1.8 3 2.4 5 1.5zM12 7.4c1.4-2.2 3.4-2.8 5-2.2-.8 2-2.8 2.8-5 2.2z"/>',
    ghost: '<path d="M6 20.5V11a6 6 0 0 1 12 0v9.5l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6z"/><circle cx="10" cy="11" r=".9"/><circle cx="14" cy="11" r=".9"/>',
    vortex: '<path d="M12 12m-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0"/><path d="M12 6.5a5.500 5.500 0 0 1 5.500 5.500"/><path d="M17.500 12a5.500 5.500 0 0 1-5.500 5.500"/><path d="M12 17.500A5.500 5.500 0 0 1 6.500 12"/><path d="M6.500 12A5.500 5.500 0 0 1 12 6.500"/><path d="M12 2.500c5.200 0 9.500 4.300 9.500 9.500M2.500 12C2.500 6.800 6.800 2.500 12 2.500"/>',
    mirror: '<path d="M8 3h8a2 2 0 0 1 2 2v10a6 6 0 0 1-12 0V5a2 2 0 0 1 2-2z"/><path d="M10 7l-2 3M14 7l-4 6"/><path d="M9 21h6"/>',
    mute: '<path d="M4 5h16v10H10l-4.5 4v-4H4z"/><path d="M3.5 3.5l17 17"/>',
    mask: '<path d="M3 8c3-2 15-2 18 0 0 5-2.5 9-6 9-1.6 0-2.2-2-3-2s-1.4 2-3 2C5.5 17 3 13 3 8z"/><path d="M7.5 10.5c.8-.7 2.2-.7 3 0M13.5 10.5c.8-.7 2.2-.7 3 0"/>',
    wave: '<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M12 11c0-4 3-6 6-6-1 1.5-1 3 0 4"/>',
    shroom: '<path d="M3 12a9 7 0 0 1 18 0z"/><path d="M9.5 12v6a2.5 2.5 0 0 0 5 0v-6"/><circle cx="9" cy="8.5" r=".9"/><circle cx="14.5" cy="7.5" r=".9"/>',
    home: '<path d="M3.500 11.500L12 4l8.500 7.500"/><path d="M6 10v10h12V10"/><path d="M10 20v-5a2 2 0 0 1 4 0v5"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21a2 2 0 0 0 4 0"/><path d="M12 3v2"/>',
    paw: '<circle cx="7" cy="10" r="1.6"/><circle cx="10.5" cy="6.8" r="1.6"/><circle cx="14.5" cy="6.8" r="1.6"/><circle cx="18" cy="10" r="1.6"/><path d="M12.5 11c-3 0-5.5 3.4-5.5 5.6 0 1.7 1.4 2.4 3 2.4 1 0 1.7-.5 2.5-.5s1.5.5 2.5.5c1.6 0 3-.7 3-2.4 0-2.2-2.5-5.6-5.5-5.6z"/>',
    bow: '<path d="M6 3c11 3 11 15 0 18"/><path d="M6 3v18"/><path d="M6 12h14"/><path d="M17 9l3 3-3 3"/>',
    // arma secundária (#116): besta (coronha com o arco atravessado e o virote), chicote (cabo e a tira em S), tocha (pano em chama)
    xbow: '<path d="M4 20l11-11"/><path d="M8.5 6.5c4 0 9 5 9 9"/><path d="M8.5 6.5l9 9"/><path d="M15 9l3.5-3.5"/><path d="M16.5 4h2.5v2.5"/><path d="M7 15l2 2"/>',
    whip: '<path d="M4 20l4-4"/><path d="M8 16c3-3 1-6 4-8s6 1 8-3"/><path d="M20 5l1-1.5"/>',
    torch: '<path d="M10 21l2.5-9"/><path d="M10.5 12h4"/><path d="M12.5 3c2.5 2.5 3.5 4.5 1.5 7.5h-3C9.5 8 10.5 6 12.5 3z"/><path d="M12.6 7.5c.8 1 .8 2 .2 3"/>',
    fist: '<path d="M6 12.5V9.5a1.5 1.5 0 013 0V12"/><path d="M9 11.5v-3a1.5 1.5 0 013 0v3"/><path d="M12 11.5V8a1.5 1.5 0 013 0v3.5"/><path d="M15 11.5v-2a1.5 1.5 0 013 0v7a5 5 0 01-5 5h-2a5 5 0 01-5-5v-4"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6z"/><path d="M12 7v11"/>',
    helm: '<path d="M5 14a7 7 0 0114 0v6H5z"/><path d="M5 14h14"/><path d="M12 14v6"/>',
    armor: '<path d="M8 4L3 7l2 4 3-1v10h8V10l3 1 2-4-5-3-2 2h-4z"/>',
    charm: '<circle cx="12" cy="15.5" r="4.5"/><path d="M7.5 4l4.5 7 4.5-7"/><path d="M12 13v5"/>',
    // espaços novos do equipamento: luva, caneleira, bota, anel e as três armas de arremesso (dardo, funda, rede)
    glove: '<path d="M7 21v-6L5 11.5a1.4 1.4 0 012.400-1.400L9 12.500V5.500a1.300 1.300 0 012.600 0V11"/><path d="M11.600 10.500V4.300a1.300 1.300 0 012.600 0V11"/><path d="M14.200 11V5.500a1.300 1.300 0 012.600 0v8.500c0 3-1.600 5-4 5.500V21"/><path d="M7 17.500h7.500"/>',
    greaves: '<path d="M8 3h7l-.5 7 1.500 4-1 7H9.500L8.500 14 10 10z"/><path d="M9.300 7.500h5.500"/><path d="M10 14h5"/>',
    boot: '<path d="M8 3h6v9l5.500 3c1 .5 1.500 1.500 1.500 2.500V20H4v-4l3-2z"/><path d="M8 8h6"/><path d="M4 17.500h17"/>',
    ring: '<circle cx="12" cy="14.500" r="6"/><circle cx="12" cy="14.500" r="3.400"/><path d="M9.500 6.500L12 3l2.500 3.500L12 8.500z"/>',
    javelin: '<path d="M3 21L18 6"/><path d="M18 6l3.500-3.500M21.500 2.500l-1 4.500-3.500-3.500z"/><path d="M5.500 16l2.500 2.500M7.500 14l2.500 2.500"/>',
    sling: '<path d="M4 4c3 5 5 8 8 9"/><path d="M20 4c-3 5-5 8-8 9"/><circle cx="12" cy="16" r="3.200"/><path d="M4 4v3M20 4v3"/>',
    net: '<path d="M4 6c5-3 11-3 16 0v12c-5 3-11 3-16 0z"/><path d="M9 4.500v15.500M15 4.500v15.500"/><path d="M4 12c5 2 11 2 16 0"/><path d="M4 8.500c5 2 11 2 16 0M4 15.500c5 2 11 2 16 0"/>',
    potion: '<path d="M9 3h6"/><path d="M10 3v5l-4.5 8A4 4 0 009 22h6a4 4 0 003.5-6L14 8V3"/><path d="M7.5 15h9"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7.2l1.4 2.9 3.2.4-2.3 2.2.6 3.1-2.9-1.5-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z"/>',
    heart: '<path d="M12 20.5s-7.500-4.600-9.200-9.500A5 5 0 0112 7.800a5 5 0 019.200 3.200C19.500 15.900 12 20.500 12 20.500z"/>',
    mana: '<path d="M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 01-13 0C5.500 11 8 8 12 3z"/><path d="M9 15a3 3 0 003 3"/>',
    advance: '<path d="M4 12h15"/><path d="M13 6l6 6-6 6"/>',
    retreat: '<path d="M20 12H5"/><path d="M11 6l-6 6 6 6"/>',
    hold: '<circle cx="12" cy="12" r="4"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
    guard: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/><path d="M8.500 11.500l2.500 2.500 4.500-5"/>',
    bag: '<path d="M6 8h12l1 12.500H5z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
    bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    flame: '<path d="M12 2.500c.800 4.200 5.500 5.700 5.500 10.800a5.500 5.500 0 01-11 0c0-2.200 1-3.600 2.200-4.600.200 2 1 3 2 3.200-.600-3.500-.800-5.800 1.300-9.400z"/>',
    snow: '<path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9"/><path d="M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>',
    drop: '<path d="M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 01-13 0C5.500 11 8 8 12 3z"/>',
    stun: '<path d="M12 4l1.800 3.800 4.100.500-3 2.900.800 4.100L12 13.300 8.300 15.300l.800-4.100-3-2.900 4.100-.500z"/><path d="M4 19.500h16"/>',
    barrier: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M12 8v8M8.500 10l7 4M15.500 10l-7 4"/>',
    evade: '<path d="M3 9h10a3 3 0 10-3-3"/><path d="M3 14h14a3 3 0 11-3 3"/><path d="M3 19h7"/>',
    buff: '<path d="M6 13l6-6 6 6"/><path d="M6 19l6-6 6 6"/>',
    debuff: '<path d="M6 5l6 6 6-6"/><path d="M6 11l6 6 6-6"/>',
    trap: '<path d="M3 17l2.500-8 2.500 8 2.500-8 2.500 8 2.500-8 2.500 8 2.500-8L21 17"/><path d="M3 17h18"/><path d="M5 20.500h14"/>',
    skull: '<path d="M12 3a8 8 0 00-8 8c0 3 1.200 4.600 3 5.500V20h10v-3.500c1.800-.900 3-2.500 3-5.500a8 8 0 00-8-8z"/><circle cx="9" cy="11" r="1.600"/><circle cx="15" cy="11" r="1.600"/><path d="M12 14v2"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3"/><path d="M12 14v4M8 21h8M9 18h6"/>',
    scroll: '<path d="M6 4h11a2 2 0 012 2v13a2 2 0 01-2 2H8a2 2 0 01-2-2z"/><path d="M6 4a2 2 0 00-2 2v1.500h2"/><path d="M10 9h6M10 13h6"/>',
    map: '<path d="M3 6.500l6-2.500 6 2.500 6-2.500v13l-6 2.500-6-2.500-6 2.500z"/><path d="M9 4v13M15 6.500v13"/>',
    pin: '<path d="M12 21.500s-7-6-7-11.500a7 7 0 0114 0c0 5.500-7 11.500-7 11.500z"/><circle cx="12" cy="10" r="2.500"/>',
    bed: '<path d="M3 19V6"/><path d="M3 14h18v5"/><path d="M3 14v-3a2 2 0 012-2h4.500a3.500 3.500 0 013.500 3.500V14"/>',
    anvil: '<path d="M4 8.500h13a3 3 0 01-3 4.500h-1l1 3H8l1-3H8A4 4 0 014 9z"/><path d="M6.500 19.500h11"/>',
    mug: '<path d="M5 7h10v11a2 2 0 01-2 2H7a2 2 0 01-2-2z"/><path d="M15 9h2a2 2 0 010 5h-2"/><path d="M8 3.500c0 1 1 1 1 2M12 3.500c0 1 1 1 1 2"/>',
    book: '<path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h10"/>',
    gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.500l5 5 9-10.500"/>',
    lock: '<path d="M7 11V8a5 5 0 0110 0v3"/><path d="M5 11h14v10H5z"/>',
    key: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21M17.5 12v3.5M20.5 12v2.5"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    chevronL: '<path d="M15 5l-7 7 7 7"/>',
    flag: '<path d="M5 21V4"/><path d="M5 5h12l-3 4 3 4H5"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    star: '<path d="M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800z"/>',
    // os 10 itens das subregiões (src/game/regiontools.js)
    scale: '<path d="M12 4v15.500M8 20h8"/><path d="M5 7h14"/><path d="M5 7l-3 6.500a3 3 0 006 0zM19 7l-3 6.500a3 3 0 006 0z"/><circle cx="12" cy="4" r="1"/>',
    pistol: '<path d="M21.500 8H8l-1 1.500"/><path d="M21.500 11.200H11l-.800 1.600"/><path d="M21.500 8v3.200"/><path d="M7 9.500L3.500 19.500h4l2.500-7"/><path d="M10.200 12.800c0 2 1.300 2.400 2.600 2.400"/><path d="M9 8l-.600-2.400h1.800"/>',
    calendar: '<rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10.500h16M8.500 3.500v4M15.500 3.500v4"/><path d="M14.500 13a3 3 0 103 3.600 2.400 2.400 0 01-3-3.600z"/>',
    shroud: '<path d="M8 3.500c-2.500 4-3.500 10-2.500 17h13c1-7 0-13-2.500-17z"/><path d="M9.500 3.500c.500 2 4.500 2 5 0"/><path d="M9.500 9.500c1.500 1 3.500 1 5 0M9 14.500c2 1 4 1 6 0"/>',
    icebox: '<path d="M4 9h16v11H4z"/><path d="M3 5.500h18V9H3z"/><path d="M12 11.500v6.500M9.200 13.100l5.600 3.300M14.800 13.100l-5.600 3.300"/>',
    hourglass: '<path d="M6 3h12M6 21h12"/><path d="M7 3c0 6 5 6 5 9s-5 3-5 9M17 3c0 6-5 6-5 9s5 3 5 9"/>',
    crown: '<path d="M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5z"/>',
    gate: '<path d="M4 21V10a8 8 0 0116 0v11"/><path d="M9 21v-7h6v7"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2 2M16.700 16.700l2 2M5.300 18.700l2-2M16.700 7.300l2-2"/>',
    moon: '<path d="M20 14.500A8 8 0 019.500 4a8 8 0 1010.500 10.500z"/>',
    cloud: '<path d="M7 18a4.500 4.500 0 01-.500-9A6 6 0 0118 10.500 3.800 3.800 0 0117.500 18z"/>',
    rain: '<path d="M7 14a4.500 4.500 0 01-.500-9A6 6 0 0118 6.500 3.800 3.800 0 0117.500 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
    storm: '<path d="M7 13a4.500 4.500 0 01-.500-9A6 6 0 0118 5.500 3.800 3.800 0 0117.500 13z"/><path d="M12.500 13l-2.500 4h3l-2 4"/>',
    music: '<path d="M9 18V5l10-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
    speaker: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>',
    keyboard: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><path d="M6 10h.5M9.500 10h.5M13 10h.5M16.500 10h.5M7 14h10"/>',
    hand: '<path d="M8 13V6.500a1.500 1.500 0 013 0V12M11 11V5a1.500 1.500 0 013 0v6M14 11V6.500a1.500 1.500 0 013 0V15a6 6 0 01-6 6h-1a6 6 0 01-4.500-2L4 15.500a1.500 1.500 0 012.300-1.900L8 15"/>',
    refresh: '<path d="M20 11a8 8 0 10-2.300 5.700"/><path d="M20 4v7h-7"/>',
    arrowUp: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.300 15.300L21 21"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500"/><circle cx="12" cy="7.800" r=".6"/>',
    swap: '<path d="M4 8h14l-3-3"/><path d="M20 16H6l3 3"/>',
    sleep: '<path d="M4 6h5l-5 6h5"/><path d="M12 12h4.500l-4.500 5.500h4.500"/><path d="M17 4h3l-3 3.500h3"/>',
    sparkle: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M18.500 16l.800 2.200L21.500 19l-2.200.800-.800 2.200-.800-2.200L15.500 19l2.200-.800z"/>',
  };
  const Icons = {
    names: Object.keys(P),
    /** Retorna o markup de um ícone. `cls` é opcional. */
    svg(name, size = 20, cls = '') {
      const body = P[name] || P.info;
      return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
    },
    has: n => !!P[n],
    /** Ícone de um ITEM: as armas mostram o próprio desenho (o mesmo que o lutador segura, de src/render/weapons.js), para a
     *  loja e o inventário dizerem de longe "gládio de madeira" ou "machado de dois gumes" em vez do mesmo risco de espada para as
     *  cinco espadas; as poções e frascos mostram o vidro pintado (src/render/potions.js). O resto segue com o ícone de linha. */
    item(it, size = 20, cls = '') {
      if (!it) return Icons.svg('bag', size, cls);
      const W = AoB.Render && AoB.Render.Weapons, F = AoB.Render && AoB.Render.Potions;   // uma imagem só por item (64 px × tela), o CSS encaixa na caixa
      const pot = F && it.slot === 'consumable' ? F.url(it.id, 64) : null;
      const url = W && it.slot === 'weapon' && W.iconURL ? W.iconURL(it.id, 64) : pot;
      return url ? `<img class="ico ico--art ${pot ? 'ico--pot' : ''} ${cls}" src="${url}" width="${size}" height="${size}" alt="" aria-hidden="true" draggable="false">` : Icons.svg(it.icon || 'bag', size, cls);
    },
  };
  AoB.Icons = Icons;
})(typeof window !== 'undefined' ? window : globalThis);
