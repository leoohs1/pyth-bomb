// Imagens do modo Solo. Enquanto uma imagem não carregou (ou não existe ainda), o jogo
// continua desenhando o quadradinho de antes — dá pra ir trocando a arte aos poucos.

// Personagens jogáveis: imagem parada (de frente) + 2 passos de caminhada por direção.
// Tudo opcional: direção sem imagem usa a de frente (down); sem nenhuma, só o pulinho.
// noFlip: nunca espelhar a imagem (o Pirb tem o logo P da Pyth no capacete — espelhado
// ficaria ao contrário, e a regra da Pyth é não alterar a máscara).
const CHARACTERS = {
  pirb: {
    idle: '/solo/pirb.webp',
    walk: {
      down: ['/solo/pirb-walk1.webp', '/solo/pirb-walk2.webp'],
      right: ['/solo/pirb-right1.webp', '/solo/pirb-right2.webp'],
      left: ['/solo/pirb-left1.webp', '/solo/pirb-left2.webp'],
      up: ['/solo/pirb-up1.webp', '/solo/pirb-up2.webp'],
    },
    noFlip: true,
  },
  nysa: { idle: '/solo/nysa.webp', walk: { down: ['/solo/nysa-walk1.webp', '/solo/nysa-walk2.webp'] } },
  // Derrpu (xerife): só existe em pixel. Os 9 quadros (parado + 2 passos x 4 direções, a esquerda é a direita espelhada)
  // vêm de PIXEL_FILES; os caminhos pintados abaixo não existem (no estilo pintado cai no quadradinho provisório).
  derrpu: {
    idle: '/solo/derrpu.webp',
    walk: {
      down: ['/solo/derrpu-down1.webp', '/solo/derrpu-down2.webp'],
      right: ['/solo/derrpu-right1.webp', '/solo/derrpu-right2.webp'],
      left: ['/solo/derrpu-left1.webp', '/solo/derrpu-left2.webp'],
      up: ['/solo/derrpu-up1.webp', '/solo/derrpu-up2.webp'],
    },
    noFlip: true, // a esquerda tem arte própria (espelhada na hora de montar), então o jogo não gira a imagem
  },
  // Boryso (a estátua corredora): mesma ideia do Derrpu, só em pixel, esquerda = direita espelhada.
  boryso: {
    idle: '/solo/boryso.webp',
    walk: {
      down: ['/solo/boryso-down1.webp', '/solo/boryso-down2.webp'],
      right: ['/solo/boryso-right1.webp', '/solo/boryso-right2.webp'],
      left: ['/solo/boryso-left1.webp', '/solo/boryso-left2.webp'],
      up: ['/solo/boryso-up1.webp', '/solo/boryso-up2.webp'],
    },
    noFlip: true,
  },
  // Plancky (versão humana): só em pixel, esquerda = direita espelhada.
  plancky: {
    idle: '/solo/plancky.webp',
    walk: {
      down: ['/solo/plancky-down1.webp', '/solo/plancky-down2.webp'],
      right: ['/solo/plancky-right1.webp', '/solo/plancky-right2.webp'],
      left: ['/solo/plancky-left1.webp', '/solo/plancky-left2.webp'],
      up: ['/solo/plancky-up1.webp', '/solo/plancky-up2.webp'],
    },
    noFlip: true,
  },
  // Ricardinho (fotógrafo): só em pixel; a esquerda tem arte própria (o P do capacete não pode ficar ao contrário).
  ricardinho: {
    idle: '/solo/ricardinho.webp',
    walk: {
      down: ['/solo/ricardinho-down1.webp', '/solo/ricardinho-down2.webp'],
      right: ['/solo/ricardinho-right1.webp', '/solo/ricardinho-right2.webp'],
      left: ['/solo/ricardinho-left1.webp', '/solo/ricardinho-left2.webp'],
      up: ['/solo/ricardinho-up1.webp', '/solo/ricardinho-up2.webp'],
    },
    noFlip: true,
  },
  // Deepi (mensageiro de mármore, jaqueta Nehru): só em pixel; a esquerda tem arte própria (o monóculo muda de lado).
  deepi: {
    idle: '/solo/deepi.webp',
    walk: {
      down: ['/solo/deepi-down1.webp', '/solo/deepi-down2.webp'],
      right: ['/solo/deepi-right1.webp', '/solo/deepi-right2.webp'],
      left: ['/solo/deepi-left1.webp', '/solo/deepi-left2.webp'],
      up: ['/solo/deepi-up1.webp', '/solo/deepi-up2.webp'],
    },
    noFlip: true,
  },
  // Icey (chapéu preto com o P da Pyth): só em pixel; a esquerda tem arte própria (o P do chapéu não pode ficar ao contrário).
  icey: {
    idle: '/solo/icey.webp',
    walk: {
      down: ['/solo/icey-down1.webp', '/solo/icey-down2.webp'],
      right: ['/solo/icey-right1.webp', '/solo/icey-right2.webp'],
      left: ['/solo/icey-left1.webp', '/solo/icey-left2.webp'],
      up: ['/solo/icey-up1.webp', '/solo/icey-up2.webp'],
    },
    noFlip: true,
  },
  // Chopaa (homem do moletom de tubarão): só em pixel; a esquerda tem arte própria (a nadadeira e o bolso são assimétricos).
  chopaa: {
    idle: '/solo/chopaa.webp',
    walk: {
      down: ['/solo/chopaa-down1.webp', '/solo/chopaa-down2.webp'],
      right: ['/solo/chopaa-right1.webp', '/solo/chopaa-right2.webp'],
      left: ['/solo/chopaa-left1.webp', '/solo/chopaa-left2.webp'],
      up: ['/solo/chopaa-up1.webp', '/solo/chopaa-up2.webp'],
    },
    noFlip: true,
  },
  // Hinko (skatista, boné roxo de trás pra frente com o P): só em pixel; a esquerda tem arte própria (o P do boné não pode ficar ao contrário).
  hinko: {
    idle: '/solo/hinko.webp',
    walk: {
      down: ['/solo/hinko-down1.webp', '/solo/hinko-down2.webp'],
      right: ['/solo/hinko-right1.webp', '/solo/hinko-right2.webp'],
      left: ['/solo/hinko-left1.webp', '/solo/hinko-left2.webp'],
      up: ['/solo/hinko-up1.webp', '/solo/hinko-up2.webp'],
    },
    noFlip: true,
  },
  // YesName (visor com olhos de estrela, coroa com chifres, orbe rosa na mão): só em pixel; a esquerda tem arte própria (a orbe fica na mão de perto).
  yesname: {
    idle: '/solo/yesname.webp',
    walk: {
      down: ['/solo/yesname-down1.webp', '/solo/yesname-down2.webp'],
      right: ['/solo/yesname-right1.webp', '/solo/yesname-right2.webp'],
      left: ['/solo/yesname-left1.webp', '/solo/yesname-left2.webp'],
      up: ['/solo/yesname-up1.webp', '/solo/yesname-up2.webp'],
    },
    noFlip: true,
  },
  // 7 heróis novos de 12-07 (Agarwalwal, Merassalt, Adrianinho, Sky, Pontinhos, Yoki, Santan): só em pixel; a esquerda tem arte própria.
  agarwalwal: {
    idle: '/solo/agarwalwal.webp',
    walk: {
      down: ['/solo/agarwalwal-down1.webp', '/solo/agarwalwal-down2.webp'],
      right: ['/solo/agarwalwal-right1.webp', '/solo/agarwalwal-right2.webp'],
      left: ['/solo/agarwalwal-left1.webp', '/solo/agarwalwal-left2.webp'],
      up: ['/solo/agarwalwal-up1.webp', '/solo/agarwalwal-up2.webp'],
    },
    noFlip: true,
  },
  merassalt: {
    idle: '/solo/merassalt.webp',
    walk: {
      down: ['/solo/merassalt-down1.webp', '/solo/merassalt-down2.webp'],
      right: ['/solo/merassalt-right1.webp', '/solo/merassalt-right2.webp'],
      left: ['/solo/merassalt-left1.webp', '/solo/merassalt-left2.webp'],
      up: ['/solo/merassalt-up1.webp', '/solo/merassalt-up2.webp'],
    },
    noFlip: true,
  },
  adrianinho: {
    idle: '/solo/adrianinho.webp',
    walk: {
      down: ['/solo/adrianinho-down1.webp', '/solo/adrianinho-down2.webp'],
      right: ['/solo/adrianinho-right1.webp', '/solo/adrianinho-right2.webp'],
      left: ['/solo/adrianinho-left1.webp', '/solo/adrianinho-left2.webp'],
      up: ['/solo/adrianinho-up1.webp', '/solo/adrianinho-up2.webp'],
    },
    noFlip: true,
  },
  sky: {
    idle: '/solo/sky.webp',
    walk: {
      down: ['/solo/sky-down1.webp', '/solo/sky-down2.webp'],
      right: ['/solo/sky-right1.webp', '/solo/sky-right2.webp'],
      left: ['/solo/sky-left1.webp', '/solo/sky-left2.webp'],
      up: ['/solo/sky-up1.webp', '/solo/sky-up2.webp'],
    },
    noFlip: true,
  },
  pontinhos: {
    idle: '/solo/pontinhos.webp',
    walk: {
      down: ['/solo/pontinhos-down1.webp', '/solo/pontinhos-down2.webp'],
      right: ['/solo/pontinhos-right1.webp', '/solo/pontinhos-right2.webp'],
      left: ['/solo/pontinhos-left1.webp', '/solo/pontinhos-left2.webp'],
      up: ['/solo/pontinhos-up1.webp', '/solo/pontinhos-up2.webp'],
    },
    noFlip: true,
  },
  yoki: {
    idle: '/solo/yoki.webp',
    walk: {
      down: ['/solo/yoki-down1.webp', '/solo/yoki-down2.webp'],
      right: ['/solo/yoki-right1.webp', '/solo/yoki-right2.webp'],
      left: ['/solo/yoki-left1.webp', '/solo/yoki-left2.webp'],
      up: ['/solo/yoki-up1.webp', '/solo/yoki-up2.webp'],
    },
    noFlip: true,
  },
  santan: {
    idle: '/solo/santan.webp',
    walk: {
      down: ['/solo/santan-down1.webp', '/solo/santan-down2.webp'],
      right: ['/solo/santan-right1.webp', '/solo/santan-right2.webp'],
      left: ['/solo/santan-left1.webp', '/solo/santan-left2.webp'],
      up: ['/solo/santan-up1.webp', '/solo/santan-up2.webp'],
    },
    noFlip: true,
  },
}
// ---- ESTILO DA ARTE: 'pixel' (pixel art, o PADRÃO — decisão da Halls) ou 'painted' (pintado, o original).
// Troca pelo botão no topo da tela (fica guardado no navegador) ou por /solo?style=pixel.
// No estilo pixel, cada imagem que tiver versão em PIXEL_FILES aparece em pixel; o resto
// continua com a arte pintada. Arte pixel é desenhada no tamanho nativo:
// PX_TILE pixels da arte = 1 casinha.
export const PX_TILE = 48
const STYLE_KEY = 'solo-art-style'
export const STYLE = (() => {
  try {
    // Painted saiu do jogo (Halls, 10/12): sempre pixel. Só o link ?style=painted ainda mostra o antigo (pra comparar),
    // e não fica guardado. Quem tinha escolhido Painted antes volta pro pixel.
    if (new URLSearchParams(window.location.search).get('style') === 'painted') return 'painted'
    localStorage.removeItem(STYLE_KEY)
    return 'pixel'
  } catch { return 'pixel' }
})()

// quem o jogador controla: o herói escolhido no botão do mapa (fica guardado no navegador); sem escolha, o Pirb.
// /solo?hero=derrpu também escolhe (e guarda) esse herói.
const HERO_KEY = 'solo-hero'
export const PLAYER = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get('hero')
    if (STYLE !== 'pixel') return 'pirb' // na arte pintada só o Pirb tem desenho
    if (q && CHARACTERS[q]) { localStorage.setItem(HERO_KEY, q); return q }
    const saved = localStorage.getItem(HERO_KEY)
    return saved && CHARACTERS[saved] ? saved : 'pirb'
  } catch { return 'pirb' }
})()
export function setHero(id) {
  try { localStorage.setItem(HERO_KEY, id) } catch { /* sem localStorage: não guarda */ }
}

// Inimigos com arte (uma imagem de frente; o jogo faz a marchinha e espelha pro lado).
// Tipo sem imagem aqui continua com o desenho provisório.
const ENEMY_ART = {
  marine: '/solo/marine.webp',
  sarge: '/solo/sarge.webp',
}

// Cenários: cada fase escolhe um em levels.js (tileset). Sem escolher, usa o templo grego.
// Uma peça pode ter variações (lista): o jogo sorteia uma por casa, sempre a mesma pro mesmo lugar.
const TILESETS = {
  temple: { floor: '/solo/floor.webp', wall: '/solo/wall.webp', block: '/solo/block.webp' },
  military: {
    floor: '/solo/military-floor.webp',
    wall: '/solo/military-wall.webp',
    block: ['/solo/military-crate.webp', '/solo/military-crate-2.webp', '/solo/military-crate-3.webp', '/solo/military-crate-4.webp'],
  },
  // MUNDOS 2 (Jurassic Run) e 3 (Inferno Run): só existem em pixel
  ...Object.fromEntries(['jungle', 'volcano', 'ruins', 'hell', 'frozen', 'workshop'].map((t) => [t, {
    floor: `/solo/pixel/floor-${t}.png`,
    wall: `/solo/pixel/wall-${t}.png`,
    block: [0, 1].map((i) => `/solo/pixel/crate-${t}-${i}.png`),
  }])),
}

// Decoração das paredes da borda (quartel): ventilação, canos, placa e rachadura roxa
const DECOR = {
  vent: '/solo/deco-vent.webp',
  pipes: '/solo/deco-pipes.webp',
  sign: '/solo/deco-sign.webp',
  crack: '/solo/deco-crack.webp',
}

const me = CHARACTERS[PLAYER]
export const playerCanFlip = !me.noFlip
const FILES = {
  player: me.idle,
  ...Object.fromEntries(Object.entries(me.walk ?? {}).flatMap(([dir, [a, b]]) => [
    [`walk_${dir}_1`, a], [`walk_${dir}_2`, b],
  ])),
  ...Object.fromEntries(Object.entries(ENEMY_ART).map(([type, src]) => [`enemy_${type}`, src])),
  bomb: '/solo/bomb.webp', // a bomba do logo do Pyth Bomb
  // fichas de power-up, baú (vale pra todas as fases) e porta (só a do quartel, por enquanto)
  pu_bomb: '/solo/pu-bomb.webp',
  pu_fire: '/solo/pu-fire.webp',
  pu_speed: '/solo/pu-speed.webp',
  pu_kick: '/solo/pixel/pu-kick.png', // só existe em pixel (12/2026): vale pros dois estilos
  enemy_taz: '/solo/pixel/taz.png', taz_spin: '/solo/pixel/taz-spin.png', taz_dizzy: '/solo/pixel/taz-dizzy.png', // snow devil: só existe em pixel
  pu_shield: '/solo/pixel/pu-shield.png',
  pu_detonator: '/solo/pixel/pu-detonator.png',
  chest_closed: '/solo/chest-closed.webp',
  chest_open: '/solo/chest-open.webp',
  door_military_closed: '/solo/door-closed.webp',
  door_military_open: '/solo/door-open.webp',
  ...Object.fromEntries(Object.entries(TILESETS).flatMap(([set, t]) =>
    Object.entries(t).flatMap(([kind, src]) => (Array.isArray(src)
      ? src.map((one, i) => [`${kind}_${set}_${i}`, one])
      : [[`${kind}_${set}`, src]])))),
  ...Object.fromEntries(Object.entries(DECOR).map(([name, src]) => [`deco_${name}`, src])),
}

// versões pixel (mesmos nomes de FILES). Vai crescendo conforme as artes chegam.
const HERO_PIXEL = (name) => ({
  player: `/solo/pixel/${name}.png`,
  walk_down_1: `/solo/pixel/${name}-down1.png`,
  walk_down_2: `/solo/pixel/${name}-down2.png`,
  walk_right_1: `/solo/pixel/${name}-right1.png`,
  walk_right_2: `/solo/pixel/${name}-right2.png`,
  walk_left_1: `/solo/pixel/${name}-left1.png`,
  walk_left_2: `/solo/pixel/${name}-left2.png`,
  walk_up_1: `/solo/pixel/${name}-up1.png`,
  walk_up_2: `/solo/pixel/${name}-up2.png`,
})
const PIXEL_FILES = {
  ...HERO_PIXEL(PLAYER), // os 9 quadros do personagem escolhido (Pirb por padrão)
  bomb: '/solo/pixel/bomb.png',
  pu_bomb: '/solo/pixel/pu-bomb.png',
  pu_fire: '/solo/pixel/pu-fire.png',
  pu_speed: '/solo/pixel/pu-speed.png',
  pu_kick: '/solo/pixel/pu-kick.png', // botina chutando a bomba (ChatGPT, 09/12)
  pu_shield: '/solo/pixel/pu-shield.png', // escudo (ChatGPT, 09/12)
  pu_detonator: '/solo/pixel/pu-detonator.png', // controle com botão vermelho (ChatGPT, 09/12)
  door_hull_closed: '/solo/pixel/door-hull-closed.png', // escotilha da fase 2 (desce pro casco antigo)
  door_hull_open: '/solo/pixel/door-hull-open.png',
  door_tavern_closed: '/solo/pixel/door-tavern-closed.png', // alçapão da taverna (fase 1): desce pro porão dos contrabandistas e o navio
  door_tavern_open: '/solo/pixel/door-tavern-open.png',
  door_military_closed: '/solo/pixel/door-closed.png',
  door_military_open: '/solo/pixel/door-open.png',
  chest_closed: '/solo/pixel/chest-closed.png',
  chest_open: '/solo/pixel/chest-open.png',
  deco_vent: '/solo/pixel/deco-vent.png',
  deco_sign: '/solo/pixel/deco-sign.png',
  deco_crack: '/solo/pixel/deco-crack.png',
  deco_pipes: '/solo/pixel/deco-pipes.png',
  floor_military: '/solo/pixel/floor-military.png',
  wall_military: '/solo/pixel/wall-military.png',
  block_military_0: '/solo/pixel/crate-military.png',
  enemy_marine: '/solo/pixel/marine.png',
  enemy_sarge: '/solo/pixel/sarge.png',
  floor_deck_0: '/solo/pixel/floor-deck-0.png', // convés de navio pirata (fase 2): sem rachadura, rachadura pequena, rachadura grande
  floor_deck_1: '/solo/pixel/floor-deck-1.png',
  floor_deck_2: '/solo/pixel/floor-deck-2.png',
  floor_deck_3: '/solo/pixel/floor-deck-3.png', // 3 e 5: mais formatos de rachadura; 4: outro chão liso
  floor_deck_4: '/solo/pixel/floor-deck-4.png',
  floor_deck_5: '/solo/pixel/floor-deck-5.png',
  floor_tavern_0: '/solo/pixel/floor-tavern-0.png', // piso da taverna (fase 1): tábuas largas na VERTICAL, 3 por quadrado
  floor_tavern_1: '/solo/pixel/floor-tavern-1.png', // 1 a 4 = com detalhe (rachadura curta, rachadura longa, mancha de cerveja, serragem e marca de bota); 5 = liso
  floor_tavern_2: '/solo/pixel/floor-tavern-2.png',
  floor_tavern_3: '/solo/pixel/floor-tavern-3.png',
  floor_tavern_4: '/solo/pixel/floor-tavern-4.png',
  floor_tavern_5: '/solo/pixel/floor-tavern-5.png',
  // casco de navio antigo (fase 2): 4 blocos de parede (0 a 2 = caixotes de ferro e madeira; 3 = moldura lisa) e a decoração da borda
  wall_hull_0: '/solo/pixel/wall-hull-0.png',
  wall_hull_1: '/solo/pixel/wall-hull-1.png',
  wall_hull_2: '/solo/pixel/wall-hull-2.png',
  wall_hull_3: '/solo/pixel/wall-hull-3.png',
  // blocos de parede da taverna (fase 1): pilha de barris, barril com torneira, adega de vinhos, pilar de pedra
  // borda da arena na taverna: parede de tábuas (provisória, feita do piso) lisa ou com viga; a decoração fica presa nela
  wall_tavern_border_0: '/solo/pixel/wall-tavern-border-0.png',
  wall_tavern_border_1: '/solo/pixel/wall-tavern-border-1.png',
  wall_tavern_border_2: '/solo/pixel/wall-tavern-border-2.png',
  wall_tavern_border_3: '/solo/pixel/wall-tavern-border-3.png',
  wall_tavern_0: '/solo/pixel/wall-tavern-0.png',
  wall_tavern_1: '/solo/pixel/wall-tavern-1.png',
  wall_tavern_2: '/solo/pixel/wall-tavern-2.png',
  wall_tavern_3: '/solo/pixel/wall-tavern-3.png',
  deco_hull_porthole: '/solo/pixel/deco-hull-porthole.png',
  deco_hull_cannon: '/solo/pixel/deco-hull-cannon.png',
  deco_hull_lantern: '/solo/pixel/deco-hull-lantern.png',
  deco_hull_leak: '/solo/pixel/deco-hull-leak.png',
  // decoração da borda da taverna (fase 1): janela redonda, lampião, prateleira, cartaz, âncora e rede
  deco_tavern_window: '/solo/pixel/deco-tavern-window.png',
  deco_tavern_lantern: '/solo/pixel/deco-tavern-lantern.png',
  deco_tavern_shelf: '/solo/pixel/deco-tavern-shelf.png',
  deco_tavern_poster: '/solo/pixel/deco-tavern-poster.png',
  deco_tavern_anchor: '/solo/pixel/deco-tavern-anchor.png',
  deco_tavern_net: '/solo/pixel/deco-tavern-net.png',
  // vazamento animado da fase 2: 2 desenhos (a, b) de 3 quadros cada
  // poça de cerveja da taverna (fase 1): 2 desenhos (a, b) de 3 quadros cada, ~36x43
  leak_ale_a_1: '/solo/pixel/leak-ale-a-1.png',
  leak_ale_a_2: '/solo/pixel/leak-ale-a-2.png',
  leak_ale_a_3: '/solo/pixel/leak-ale-a-3.png',
  leak_ale_b_1: '/solo/pixel/leak-ale-b-1.png', // 2º desenho (tábua inclinada, 33x43)
  leak_ale_b_2: '/solo/pixel/leak-ale-b-2.png',
  leak_ale_b_3: '/solo/pixel/leak-ale-b-3.png',
  // a mesma cerveja SEM a tábua solta: só o fio (que sai da torneira de um barril da parede) e a poça
  leak_ale_tap_a_1: '/solo/pixel/leak-ale-tap-a-1.png',
  leak_ale_tap_a_2: '/solo/pixel/leak-ale-tap-a-2.png',
  leak_ale_tap_a_3: '/solo/pixel/leak-ale-tap-a-3.png',
  leak_ale_tap_b_1: '/solo/pixel/leak-ale-tap-b-1.png',
  leak_ale_tap_b_2: '/solo/pixel/leak-ale-tap-b-2.png',
  leak_ale_tap_b_3: '/solo/pixel/leak-ale-tap-b-3.png',
  leak_a_1: '/solo/pixel/leak-a-1.png',
  leak_a_2: '/solo/pixel/leak-a-2.png',
  leak_a_3: '/solo/pixel/leak-a-3.png',
  leak_b_1: '/solo/pixel/leak-b-1.png',
  leak_b_2: '/solo/pixel/leak-b-2.png',
  leak_b_3: '/solo/pixel/leak-b-3.png',
  // CHOP, o chefe tubarão (fase 3): 3 poses de 91x84 (normal, boca aberta, furioso)
  boss_shark_1: '/solo/pixel/boss-shark-1.png',
  boss_shark_2: '/solo/pixel/boss-shark-2.png',
  boss_shark_3: '/solo/pixel/boss-shark-3.png',
  // o buraco com redemoinho da arena do chefe: 3 quadros de 144x144 (3x3 casas)
  hole_1: '/solo/pixel/hole-1.png',
  hole_2: '/solo/pixel/hole-2.png',
  hole_3: '/solo/pixel/hole-3.png',
  // aviso dos jatos d'água (poça borbulhando que estoura as tábuas): 3 quadros de 52x44
  warn_1: '/solo/pixel/warn-1.png',
  warn_2: '/solo/pixel/warn-2.png',
  warn_3: '/solo/pixel/warn-3.png',
  // o jato d'água subindo (coluna com respingo e tábuas quebradas): 3 quadros de 48x95
  jet_1: '/solo/pixel/jet-1.png',
  jet_2: '/solo/pixel/jet-2.png',
  jet_3: '/solo/pixel/jet-3.png',
  enemy_skeleton: '/solo/pixel/skeleton.png',
  enemy_crab: '/solo/pixel/crab.png',
  // MUNDO 2: selva (folhagem / cipó), vulcão (pedregulho / ossada), ruínas (ânfora / entulho)
  ...Object.fromEntries(['jungle', 'volcano', 'ruins', 'hell', 'frozen', 'workshop'].flatMap((t) => [
    [`floor_${t}`, `/solo/pixel/floor-${t}.png`],
    [`wall_${t}`, `/solo/pixel/wall-${t}.png`],
    [`block_${t}_0`, `/solo/pixel/crate-${t}-0.png`],
    [`block_${t}_1`, `/solo/pixel/crate-${t}-1.png`],
  ])),
  enemy_raptor: '/solo/pixel/raptor.png',
  enemy_trike: '/solo/pixel/trike.png',
  enemy_egg: '/solo/pixel/egg.png',
  egg_crack: '/solo/pixel/egg-crack.png', // o ovo rachando (perto de chocar)
  // PLANCK (chefe do mundo 2), virado pra DIREITA: 1 normal, 2 laser do monóculo, 3 orbe do tempo pro alto
  boss_planck_1: '/solo/pixel/boss-planck-1.png',
  boss_planck_2: '/solo/pixel/boss-planck-2.png',
  boss_planck_3: '/solo/pixel/boss-planck-3.png',
  // MUNDO 3 (inferno): diabinho, cão do inferno, alma penada, o presente-bomba do Santan
  enemy_imp: '/solo/pixel/imp.png',
  enemy_hound: '/solo/pixel/hound.png',
  // SNOW DEVIL (Frozen Pit), virado pra DIREITA: andando, girando (tornado) e tonto
  enemy_taz: '/solo/pixel/taz.png',
  taz_spin: '/solo/pixel/taz-spin.png',
  taz_dizzy: '/solo/pixel/taz-dizzy.png',
  enemy_ghost: '/solo/pixel/ghost.png',
  gift_bomb: '/solo/pixel/gift-bomb.png',
  // SANTAN (chefe do mundo 3, a versão grande do herói Santan), virado pra DIREITA: 1 andando, 2 saco de presentes
  // erguido, 3 investida com o tridente
  boss_santan_1: '/solo/pixel/boss-santan-1.png',
  boss_santan_2: '/solo/pixel/boss-santan-2.png',
  boss_santan_3: '/solo/pixel/boss-santan-3.png',
}
// enquanto o Pirb pixel só tem a imagem parada, não usa os passos pintados
const PIXEL_DROPS = STYLE === 'pixel' && !PIXEL_FILES.walk_down_1
  ? Object.keys(FILES).filter((k) => k.startsWith('walk_'))
  : []
// peça com variações (caixotes): se já tem a versão pixel da primeira, as outras variações
// pintadas saem (o jogo repete a pixel até chegarem as outras)
const VARIANT_DROPS = STYLE === 'pixel'
  ? Object.keys(PIXEL_FILES).filter((k) => k.endsWith('_0')).flatMap((k) => {
    const base = k.slice(0, -1)
    return Object.keys(FILES).filter((f) => f.startsWith(base) && f !== k && !PIXEL_FILES[f])
  })
  : []
if (STYLE === 'pixel') {
  for (const k of [...PIXEL_DROPS, ...VARIANT_DROPS]) delete FILES[k]
  Object.assign(FILES, PIXEL_FILES)
}
const pixelImgs = new WeakSet()
// essa imagem é pixel art? (desenhar sem suavizar e no tamanho nativo)
export const isPixel = (img) => !!img && pixelImgs.has(img)

const images = {}

export function loadSprites() {
  for (const [name, src] of Object.entries(FILES)) {
    if (images[name]) continue
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    if (STYLE === 'pixel' && PIXEL_FILES[name] === src) pixelImgs.add(img)
    images[name] = img
  }
}

// devolve a imagem pronta pra desenhar, ou null
export function sprite(name) {
  const img = images[name]
  return img && img.complete && img.naturalWidth > 0 ? img : null
}

// os 2 passos de caminhada de uma direção ('up' | 'down' | 'left' | 'right'), ou null
export function walkFrames(dir) {
  const a = sprite(`walk_${dir}_1`), b = sprite(`walk_${dir}_2`)
  return a && b ? [a, b] : null
}

// peça do cenário ('floor' | 'wall' | 'block') do conjunto da fase; cai no templo se faltar.
// variant escolhe entre as variações da peça (se ela tiver).
export function tileSprite(set, kind, variant = 0) {
  const list = TILESETS[set]?.[kind]
  if (Array.isArray(list)) return sprite(`${kind}_${set}_${variant % list.length}`) ?? sprite(`${kind}_${set}_0`)
  return sprite(`${kind}_${set}`) ?? sprite(`${kind}_temple`)
}

export const decoSprite = (name) => sprite(`deco_${name}`)

// os 3 quadros do aviso do jato d'água (ou null se ainda não carregou / estilo pintado)
export const warnFrames = () => {
  const list = [1, 2, 3].map((i) => sprite(`warn_${i}`))
  return list.every(Boolean) ? list : null
}
// os 3 quadros do jato d'água subindo (ou null se ainda não carregou / estilo pintado: aí o render desenha um jato provisório em código)
export const jetFrames = () => {
  const list = [1, 2, 3].map((i) => sprite(`jet_${i}`))
  return list.every(Boolean) ? list : null
}

// os 3 quadros do buraco do chefe (ou null se ainda não carregou / estilo pintado)
export const holeFrames = () => {
  const list = [1, 2, 3].map((i) => sprite(`hole_${i}`))
  return list.every(Boolean) ? list : null
}

// as 3 poses do chefe [normal, boca aberta, furioso] (ou null se ainda não carregou / estilo pintado)
export const bossFrames = () => {
  const list = [1, 2, 3].map((i) => sprite(`boss_shark_${i}`))
  return list.every(Boolean) ? list : null
}

// as 3 poses do Planck [normal, laser, orbe] (ou null se ainda não carregou / estilo pintado)
export const planckFrames = () => {
  const list = [1, 2, 3].map((i) => sprite(`boss_planck_${i}`))
  return list.every(Boolean) ? list : null
}

// as 3 poses do Santan [andando, presentes, investida] (ou null se ainda não carregou / estilo pintado)
export const santanFrames = () => {
  const list = [1, 2, 3].map((i) => sprite(`boss_santan_${i}`))
  return list.every(Boolean) ? list : null
}

// os 3 quadros do vazamento 'a' ou 'b' (ou null se ainda não carregou / estilo pintado)
export const leakFrames = (kind) => {
  const list = [1, 2, 3].map((i) => sprite(`leak_${kind}_${i}`))
  return list.every(Boolean) ? list : null
}

// blocos de parede alternativos da fase (levels.js `wall`, ex.: 'hull'): lista de imagens ou null se ainda não carregou (ou estilo pintado)
export const wallVariants = (name) => {
  const list = [0, 1, 2, 3].map((i) => sprite(`wall_${name}_${i}`))
  return list.every(Boolean) ? list : null
}

// chão alternativo da fase (levels.js `floor`, ex.: 'deck'). Cada quadrado é MONTADO: as 3 tábuas (faixas de 16
// linhas, cada uma começando na sua fresta) vêm de desenhos diferentes, espelhadas e "dadas a volta" de lado
// de jeitos diferentes, então quase não tem 2 quadrados iguais. Faixas SEM rachadura por posição da tábua
// (0 = de cima, 1 = do meio, 2 = de baixo); os desenhos com rachadura entram inteiros (e espelhados) só em
// uma parte pequena dos quadrados. Devolve a imagem (cacheada) ou null se ainda não carregou / estilo pintado.
const FLOOR_SETS = {
  deck: {
    strips: [[0, 1, 2, 3, 4], [0, 4, 5], [0, 1, 3, 4]], // desenhos que têm essa tábua lisa
    cracked: [1, 2, 3, 5], // desenhos com rachadura
    shifts: [0, 12, 24, 36],
  },
  // taverna: tábuas na VERTICAL (3 faixas de 16 colunas); o deslocamento e o espelhamento são de cima pra baixo
  tavern: {
    vertical: true,
    strips: [[0, 5], [0, 5], [0, 5]], // tábuas lisas (a 0 tem emendas, a 5 não), embaralhadas por faixa
    cracked: [1, 2, 3, 4], // quadrados com detalhe, só em uma parte pequena do mapa
    shifts: [0, 12, 24, 36],
  },
}
const floorCache = new Map()
const floorByPos = new Map()
const mixBits = (x, y, k) => Math.imul(Math.imul(x + 101 * k, 73856093) ^ Math.imul(y + 37 * k, 19349663), 83492791) >>> 0
export function floorTile(name, x, y, crackedShare) {
  const def = FLOOR_SETS[name]
  const img = (i) => sprite(`floor_${name}_${i}`)
  if (!def || typeof document === 'undefined') return null
  const pk = name + crackedShare
  let byPos = floorByPos.get(pk)
  if (!byPos) floorByPos.set(pk, byPos = new Map())
  const hit = byPos.get(y * 64 + x)
  if (hit) return hit
  const all = new Set([...def.strips.flat(), ...def.cracked])
  for (const i of all) if (!img(i)) return null
  const h0 = mixBits(x, y, 1)
  let parts // [desenho, espelhar, deslocar] de cada uma das 3 tábuas
  if (def.cracked.length && h0 % 1000 < crackedShare * 1000) {
    const i = def.cracked[(h0 >>> 10) % def.cracked.length]
    const flip = (h0 >>> 20) & 1
    parts = [[i, flip, 0], [i, flip, 0], [i, flip, 0]]
  } else {
    parts = def.strips.map((list, s) => {
      const h = mixBits(x, y, 2 + s)
      return [list[h % list.length], (h >>> 8) & 1, def.shifts[(h >>> 12) % def.shifts.length]]
    })
  }
  const key = `${name}|${parts.join('|')}`
  let c = floorCache.get(key)
  if (c) { byPos.set(y * 64 + x, c); return c }
  c = document.createElement('canvas')
  c.width = PX_TILE
  c.height = PX_TILE
  const g = c.getContext('2d')
  g.imageSmoothingEnabled = false
  parts.forEach(([i, flip, shift], s) => {
    const src = img(i)
    g.save()
    g.beginPath()
    if (def.vertical) g.rect(s * 16, 0, 16, PX_TILE) // só a faixa desta tábua (em pé)
    else g.rect(0, s * 16, PX_TILE, 16) // só a faixa desta tábua
    g.clip()
    if (def.vertical) {
      if (flip) { g.translate(0, PX_TILE); g.scale(1, -1) }
      g.drawImage(src, 0, -shift)
      if (shift) g.drawImage(src, 0, PX_TILE - shift) // o que sai por cima volta por baixo
    } else {
      if (flip) { g.translate(PX_TILE, 0); g.scale(-1, 1) }
      g.drawImage(src, -shift, 0)
      if (shift) g.drawImage(src, PX_TILE - shift, 0) // o que sai de um lado volta pelo outro
    }
    g.restore()
  })
  c.naturalWidth = PX_TILE
  c.naturalHeight = PX_TILE
  pixelImgs.add(c)
  floorCache.set(key, c)
  byPos.set(y * 64 + x, c)
  return c
}

// Cópia do desenho com o AZUL trocado por outra cor (delta = quantos graus girar a cor: +135 vira vermelho,
// +188 vira amarelo). Só mexe no que é azul de verdade: a estrela branca, as listras amarelas e os contornos
// escuros ficam como estão. light clareia (+) ou escurece (-) o resultado; sat multiplica a cor viva
// (0.7 = 30% menos viva, cara de desgastado). Fica guardada pra não refazer.
const hueCache = new WeakMap()
export function hueShifted(img, delta, light = 0, sat = 1) {
  if (!img || typeof document === 'undefined') return img
  const key = `${delta}|${light}|${sat}`
  let byKey = hueCache.get(img)
  if (!byKey) hueCache.set(img, byKey = new Map())
  if (byKey.has(key)) return byKey.get(key)
  const w = img.naturalWidth, h = img.naturalHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0)
  const data = g.getImageData(0, 0, w, h)
  const px = data.data
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue
    const r = px[i] / 255, gr = px[i + 1] / 255, b = px[i + 2] / 255
    const max = Math.max(r, gr, b), min = Math.min(r, gr, b), d = max - min
    const l = (max + min) / 2
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
    let hue = 0
    if (d) hue = 60 * (max === r ? ((gr - b) / d + 6) % 6 : max === gr ? (b - r) / d + 2 : (r - gr) / d + 4)
    if (s < 0.25 || hue < 180 || hue > 270) continue // só o azul
    const nh = (hue + delta) % 360, nl = Math.max(0, Math.min(1, l + light)), ns = Math.min(1, s * sat)
    const ch = (1 - Math.abs(2 * nl - 1)) * ns, x = ch * (1 - Math.abs(((nh / 60) % 2) - 1)), m = nl - ch / 2
    const [r2, g2, b2] = nh < 60 ? [ch, x, 0] : nh < 120 ? [x, ch, 0] : nh < 180 ? [0, ch, x] : nh < 240 ? [0, x, ch] : nh < 300 ? [x, 0, ch] : [ch, 0, x]
    px[i] = Math.round((r2 + m) * 255)
    px[i + 1] = Math.round((g2 + m) * 255)
    px[i + 2] = Math.round((b2 + m) * 255)
  }
  g.putImageData(data, 0, 0)
  c.naturalWidth = w
  c.naturalHeight = h
  if (pixelImgs.has(img)) pixelImgs.add(c)
  byKey.set(key, c)
  return c
}

// ---- ANDAR em pixel (sem girar nem esticar a imagem, que é o que fazia parecer papel): o desenho do
// inimigo é cortado em partes e cada parte pula de pixel em pixel, quadro a quadro, como num sprite de
// verdade. src = [x, y, largura, altura] em pixels da arte. off[quadro] = [passo, dy]: dy sobe/desce a
// parte (negativo = sobe) e passo é o quanto ela vai pra frente, na direção em que o inimigo anda.
// fps = quadros por segundo; idle = quadro usado quando está parado.
export const RIGS = {
  // esqueleto 31x47: tronco/cabeça de um lado; as duas pernas (do joelho pra baixo) levantam uma de cada vez
  skeleton: {
    fps: 8, idle: 1,
    parts: [
      { src: [0, 0, 31, 39], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 39, 16, 8], off: [[1, -2], [0, 0], [0, 0], [0, 0]] },
      { src: [16, 39, 15, 8], off: [[0, 0], [0, 0], [1, -2], [0, 0]] },
    ],
  },
  // caranguejo 44x32: casco e garras balançam rápido; as pernas andam em dois grupos (esquerda+direita, depois o meio)
  crab: {
    fps: 13, idle: 1,
    parts: [
      { src: [0, 0, 44, 28], off: [[0, 1], [0, 0], [0, 1], [0, 0]] },
      { src: [0, 28, 14, 4], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [14, 28, 16, 4], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
      { src: [30, 28, 14, 4], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
    ],
  },
  // ---- (Halls, 10/12: os outros bichos pulavam e balançavam a imagem inteira, parecendo papel) ----
  // QUATRO PATAS, de lado (side: a arte olha pra direita e espelha pro lado em que anda): as patas andam em
  // diagonal — traseira de trás + dianteira da frente juntas, depois as outras duas; o corpo desce 1 pixel no meio do passo
  // snow devil 51x30 (patas: traseiras x0-27, dianteiras x27-51)
  taz: {
    fps: 10, idle: 1, side: true,
    parts: [
      { src: [0, 0, 51, 22], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 22, 18, 8], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [18, 22, 9, 8], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
      { src: [27, 22, 10, 8], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [37, 22, 14, 8], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
    ],
  },
  // cão do inferno 44x30 (trota rápido)
  hound: {
    fps: 13, idle: 1, side: true,
    parts: [
      { src: [0, 0, 44, 21], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 21, 9, 9], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [9, 21, 11, 9], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
      { src: [20, 21, 10, 9], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [30, 21, 14, 9], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
    ],
  },
  // tricerátops 47x33 (pesado: passo lento e curto)
  trike: {
    fps: 7, idle: 1, side: true,
    parts: [
      { src: [0, 0, 47, 27], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 27, 13, 6], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [13, 27, 9, 6], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
      { src: [22, 27, 9, 6], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [31, 27, 16, 6], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
    ],
  },
  // raptor 52x29, de lado, em DUAS pernas: a de trás e a da frente (com o bracinho) levantam uma de cada vez
  raptor: {
    fps: 11, idle: 1, side: true,
    parts: [
      { src: [0, 0, 52, 19], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 19, 22, 10], off: [[1, -2], [0, 0], [0, 0], [0, 0]] },
      { src: [22, 19, 30, 10], off: [[0, 0], [0, 0], [1, -2], [0, 0]] },
    ],
  },
  // DE FRENTE, em duas pernas (como o esqueleto): perna esquerda e direita levantam uma de cada vez
  // diabinho 32x32
  imp: {
    fps: 10, idle: 1,
    parts: [
      { src: [0, 0, 32, 26], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 26, 15, 6], off: [[1, -2], [0, 0], [0, 0], [0, 0]] },
      { src: [15, 26, 17, 6], off: [[0, 0], [0, 0], [1, -2], [0, 0]] },
    ],
  },
  // Blue Marine 31x46
  marine: {
    fps: 8, idle: 1,
    parts: [
      { src: [0, 0, 31, 38], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 38, 15, 8], off: [[1, -2], [0, 0], [0, 0], [0, 0]] },
      { src: [15, 38, 16, 8], off: [[0, 0], [0, 0], [1, -2], [0, 0]] },
    ],
  },
  // Chain Sarge 42x47 (pesado: passo lento)
  sarge: {
    fps: 6, idle: 1,
    parts: [
      { src: [0, 0, 42, 37], off: [[0, 0], [0, 1], [0, 0], [0, 1]] },
      { src: [0, 37, 21, 10], off: [[1, -1], [0, 0], [0, 0], [0, 0]] },
      { src: [21, 37, 21, 10], off: [[0, 0], [0, 0], [1, -1], [0, 0]] },
    ],
  },
  // alma penada 32x36: FLUTUA (nada de passo): o corpo sobe e desce devagar e a cauda de fumaça ondula
  ghost: {
    fps: 3, idle: 0, float: true,
    parts: [
      { src: [0, 0, 32, 28], off: [[0, 0], [0, -1], [0, -2], [0, -1]] },
      { src: [0, 28, 32, 8], off: [[0, 0], [1, -1], [0, -2], [-1, -1]] },
    ],
  },
}

// Cópia do desenho com o tom trocado (mesma forma e mesmo brilho; só a cor muda): color = 'rgb(...)',
// alpha de 0 a 1 = o quanto a cor nova manda. Pixel art continua pixel art. Fica guardada pra não refazer a cada quadro.
// mode: 'color' (troca a cor, mantém o claro/escuro) ou 'screen' (clareia).
const tintCache = new WeakMap()
export function tinted(img, color, alpha = 1, mode = 'color') {
  if (!img || typeof document === 'undefined') return img
  const key = `${color}|${alpha}|${mode}`
  let byKey = tintCache.get(img)
  if (!byKey) tintCache.set(img, byKey = new Map())
  if (byKey.has(key)) return byKey.get(key)
  const w = img.naturalWidth, h = img.naturalHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0)
  g.globalCompositeOperation = mode
  g.globalAlpha = alpha
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'destination-in' // devolve o recorte original (a cor não vaza pra fora do desenho)
  g.drawImage(img, 0, 0)
  c.naturalWidth = w // o resto do jogo mede as imagens por naturalWidth/Height
  c.naturalHeight = h
  if (pixelImgs.has(img)) pixelImgs.add(c)
  byKey.set(key, c)
  return c
}
