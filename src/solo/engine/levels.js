// Lista das fases do modo Solo. Pra criar uma fase nova, é só acrescentar uma linha aqui.
// - enemies: quantos de cada tipo (tipos em enemies.js)
// - powerups: itens GARANTIDOS escondidos debaixo dos blocos ('bomb' +1 bomba, 'fire' +1 alcance, 'speed' mais
//   rápido, 'shield' aguenta 1 batida, 'kick' chuta bombas, 'detonator' explode na tecla E). Assim todo mundo chega
//   no chefe com uma força parecida (justo pra quem joga valendo prêmio).
// - bonus: mais alguns itens SORTEADOS da lista pool (repetir um item na lista = mais chance dele).
//   O sorteio é feito uma vez por fase; se morrer, a fase volta com os mesmos itens (menos os que você já pegou).
// - blockChance: quantos blocos quebráveis (0 a 1)
// - boss: fase de chefe numa arena aberta (a porta só aparece quando o chefe morre)
// - tagline: frase curta que aparece embaixo do nome da fase
// - arrival: frase da tela de fase concluída da fase ANTERIOR (a história de como se chega nesta)
// - tileset: cenário ('temple' = templo grego, o padrão; 'military' = quartel)
// - wallMix: os blocos fixos (contêineres azuis) misturam cores: uns azuis, uns amarelos, uns vermelhos
// - puddles: quantas poças d'água animadas no chão (só enfeite), espalhadas pelo mapa; puddleCracks: true = cada poça tem uma rachadura grande ao lado
// - puddleFrom: 'keg' = a poça fica no chão logo abaixo de um bloco de barril da parede e o fio escorre da torneira dele
// - puddleSet: arte das poças ('ale' = cerveja vazando de um barril, na taverna; sem isso, água do casco)
// - wallBorder: parede própria só da borda da arena (na taverna, tábuas de madeira: a decoração fica presa nela)
// - wall: blocos fixos próprios da fase ('hull' = casco de navio antigo: 4 desenhos misturados por posição)
// - decor: decoração da borda ('hull' = escotilhas, portas de canhão, lampiões e rachaduras com energia roxa)
// - music: música de fundo própria da fase (sem isso, toca /music/solo.mp3; null = sem música, só os efeitos)
// - door: porta de saída própria da fase ('hull' = escotilha no convés, descendo pro casco antigo; 'tavern' = alçapão do porão da taverna)
// - floor: chão próprio da fase ('deck' = convés de navio pirata, em sprites.js); sem isso, o chão do cenário
// - crateTone: cor dos caixotes quebráveis ('wood' = madeira num tom padrão; sem isso, a cor do cenário)
// - mood: clima por cima do cenário ('bear' = tom vermelho do Bear Market: chão/paredes avermelhados, fundo e luzes vermelhos;
//   'flood' = o navio afundando; 'tavern' = a taverna do porto, só troca o fundo no SoloGame.css)
//   'jungle' / 'volcano' / 'ruins' = mundo 2 (dinossauros)
// - vines (mundo 2): fração dos arbustos quebráveis que são CIPÓS e voltam a crescer uns segundos depois de explodidos
//   (só os que não escondem item nem a porta). O broto aparece antes, pra dar tempo de sair de cima.
// - tar (mundo 2): quantas poças de PICHE no chão (1 casa cada, nunca coladas); quem pisa anda bem mais devagar (jogador e bichos)
// - rocks (mundo 2): PEDRAS DE LAVA caindo do vulcão: a sombra aparece no chão (uma delas onde você está) e a pedra cai
//   um pouco depois; mata quem estiver embaixo. { first: segundos até a 1ª, every: [min, max] entre as levas, count }
const WORLD1 = [
  { name: 'The Rusty Anchor', tagline: 'The Blue Marines are raiding the port tavern', music: '/music/solo-tavern.mp3', tileset: 'military', mood: 'tavern', floor: 'tavern', wall: 'tavern', decor: 'tavern', door: 'tavern', puddles: 3, puddleSet: 'ale', puddleFrom: 'keg', crateTone: 'wood', enemies: { marine: 3, sarge: 2 }, powerups: ['bomb', 'fire', 'bomb', 'fire', 'speed'], bonus: { count: 2, pool: ['bomb', 'fire', 'speed', 'shield'] }, blockChance: 0.5 },
  { name: 'Bear Market', tagline: 'Below deck, the old hull is leaking', music: '/music/solo-hull.mp3', arrival: 'down the hatch, into the old hull', tileset: 'military', mood: 'bear', floor: 'deck', wall: 'hull', decor: 'hull', door: 'hull', puddles: 3, puddleCracks: true, crateTone: 'wood', enemies: { skeleton: 3, crab: 3 }, powerups: ['bomb', 'fire', 'kick'], bonus: { count: 3, pool: ['bomb', 'fire', 'speed', 'speed', 'shield'] }, blockChance: 0.55 },
  // fase 3 = o CHEFE (arena aberta, sem blocos). Por enquanto reaproveita o visual do porão da fase 2.
  { name: 'Shark Tank', tagline: 'CHOP the Loan Shark wants his money back', music: '/music/solo-boss.mp3', arrival: 'down the lowest hatch, into the flooded hold', tileset: 'military', mood: 'flood', floor: 'deck', wall: 'hull', decor: 'hull', door: 'hull', crateTone: 'wood', boss: 'shark', enemies: {}, powerups: ['bomb', 'bomb', 'fire', 'fire', 'speed'] }, // powerups = as melhorias escondidas nas caixas da arena
]

// MUNDO 2: a ERA DOS DINOSSAUROS. Depois do CHOP, o portal do fundo do porão leva os heróis pro passado.
// Por enquanto só abre pelo endereço /solo?world=2 (não entra na corrida do sorteio da semana).
// mundo 2 SEM música por enquanto (Halls, 09/12): `music: null` = só os efeitos. As faixas continuam em public/music
// (solo-jungle, solo-lava, solo-raptor-boss) pra voltar depois. Pixabay (uso livre, sem crédito): 'Caveman Jungle Rumble'
// (BouncyRunner; candidata nova: 'Jungle Tribe' de VasilYatsevich, em solo-hell/music-raw/dino1.mp3), '8-Bit Lava Song' (ArthurHale),
// 'Velociraptors Escape' (Luis_Humanoide); sem silêncio nas pontas e no volume das outras (~-25 LUFS)
const WORLD2 = [
  { name: 'Fern Gully', tagline: 'The portal spat you out in a prehistoric jungle', music: null, tileset: 'jungle', mood: 'jungle', vines: 0.45, enemies: { raptor: 2, trike: 3 }, powerups: ['bomb', 'fire', 'bomb', 'fire', 'speed'], bonus: { count: 2, pool: ['bomb', 'fire', 'speed', 'shield'] }, blockChance: 0.55 },
  { name: 'Ash Nest', tagline: 'The volcano is waking up. So are the eggs', music: null, arrival: 'up the slope, into the smoking nest', tileset: 'volcano', mood: 'volcano', tar: 9, rocks: { first: 6, every: [4.5, 7], count: 2 }, enemies: { egg: 4, raptor: 2, trike: 1 }, powerups: ['bomb', 'fire', 'kick'], bonus: { count: 3, pool: ['bomb', 'fire', 'speed', 'speed', 'shield'] }, blockChance: 0.5 },
  { name: 'Temple of Time', tagline: 'PLANCK guards the portal back home', music: null, arrival: 'through the old temple, to the time portal', tileset: 'ruins', mood: 'ruins', boss: 'planck', enemies: {}, powerups: ['bomb', 'bomb', 'fire', 'fire', 'speed'] },
]

// MUNDO 3: o INFERNO. O portal do Planck dá errado e joga os heróis no submundo (inspiração solta na Divina Comédia,
// que é domínio público: portão de enxofre, o fundo congelado). Chefe: SANTAN (o diabo com cara de Papai Noel).
// - vents (mundo 3): RESPIROS DE FOGO no chão: brilham e depois soltam uma labareda em cruz (a casa + as 4 vizinhas)
//   por um instante; mata o jogador (os demônios não ligam). { count, idle: [min, max] segundos entre as labaredas }
// - ice (mundo 3): manchas de GELO: no gelo você não para (se soltar a direção, continua deslizando até sair do gelo
//   ou bater) e anda um pouco mais rápido. Os bichos andam normal.
// Arte em pixel feita no ChatGPT (cenários hell/frozen/workshop, bichos, chefe, mapa). Músicas do Pixabay (uso livre): 'Down In Hell' (Emmraan; a Halls escolheu em 10/12 no lugar de 'Creepy Devil Dance')
// 'Frozen Nightmare' (TrenoX8), 'A Battle Worthy Of Christmas' (Potapapel); no volume das outras (~-25 LUFS).
const WORLD3 = [
  { name: 'Brimstone Gate', tagline: 'Wrong portal. Things are heating up', music: '/music/solo-hell.mp3', tileset: 'hell', vents: { count: 6, idle: [3.2, 5.5] }, enemies: { imp: 3, hound: 2 }, powerups: ['bomb', 'fire', 'bomb', 'fire', 'speed'], bonus: { count: 2, pool: ['bomb', 'fire', 'speed', 'shield'] }, blockChance: 0.55 },
  { name: 'Frozen Pit', tagline: 'The deepest ring of hell is ice cold', music: '/music/solo-frozen.mp3', arrival: 'down the burning stairs, into the frozen pit', tileset: 'frozen', ice: 6, enemies: { ghost: 3, taz: 3 }, powerups: ['bomb', 'fire', 'kick'], bonus: { count: 3, pool: ['bomb', 'fire', 'speed', 'speed', 'shield'] }, blockChance: 0.5 },
  { name: "Santan's Workshop", tagline: "SANTAN made a list. You're on it", music: '/music/solo-santan.mp3', arrival: 'past the frozen gate, into the burning workshop', tileset: 'workshop', boss: 'santan', enemies: {}, powerups: ['bomb', 'bomb', 'fire', 'fire', 'speed'] },
]

// QUAL MUNDO esta corrida joga: /solo?world=2 abre o mundo dos dinossauros, ?world=3 o inferno (teste); sem isso, o mundo 1.
// TRAVADOS no site: fora do localhost o ?world=2 / ?world=3 é ignorado e cai no mundo 1.
// Ordem de lançamento (Halls, 09/12): o INFERNO (mundo 3, chefe Santan, clima de Natal) sai primeiro, na semana de 14/12;
// os DINOS (mundo 2) ficam pra depois do Natal. Pra liberar um mundo, troque o WORLDx_OPEN dele pra true (só quando a Halls mandar).
const WORLD2_OPEN = false
const WORLD3_OPEN = true // liberado pra todos (Halls, 14/12: semana do Inferno + Odyssey, sorteio único)
// MUNDO 1 DESLIGADO nesta semana (Halls, 14/12): quem abre /solo cai direto no Inferno, pra ninguém recomeçar pela taverna.
// Volta sozinho em 21/12 (fim do sorteio da semana 2). No localhost ou com o link de teste, ?world=1 ainda abre a taverna.
const WORLD1_OFF = Date.now() < Date.parse('2026-12-21T00:00:00Z')
const DEV = import.meta.env?.DEV ?? true // fora do Vite (simulação em node) conta como teste
// LINK DE TESTE (Halls, 10/12): quem tiver ?test=<chave> joga os mundos travados no site, pra dar opinião antes do lançamento.
// Não é segredo de verdade (a chave vai no código do site), só não aparece em lugar nenhum. Pra cortar, troque a chave.
const TEST_KEY = 'pyth-tst-k7m2'
export const WORLD = (() => {
  let w = 1, tester = false
  try {
    const q = new URLSearchParams(window.location.search)
    w = Number(q.get('world'))
    tester = q.get('test') === TEST_KEY
  } catch { return 1 }
  if (w === 2 && (WORLD2_OPEN || DEV || tester)) return 2
  if (w === 3 && (WORLD3_OPEN || DEV || tester)) return 3
  if (WORLD1_OFF && !(w === 1 && (DEV || tester))) return 3
  return 1
})()
export const LEVELS = { 2: WORLD2, 3: WORLD3 }[WORLD] ?? WORLD1

// textos de cada mundo (mapa de início e tela de vitória)
export const WORLD_TEXT = {
  1: { title: 'Dungeon Run', intro: "Sail from the tavern to the shark's lair", win: 'You escaped the dungeon!', beaten: 'CHOP is beaten!' },
  2: { title: 'Jurassic Run', intro: 'Find the way back through the age of dinosaurs', win: 'You escaped the Jurassic!', beaten: 'PLANCK is beaten!' },
  3: { title: 'Inferno Run', intro: 'Wrong portal! Escape the underworld', win: 'You escaped the underworld!', beaten: 'SANTAN is beaten!' },
}[WORLD]

// Fases guardadas pra uma continuação (ou outro tema): ainda NÃO entram na corrida. Pra usar, é só acrescentar em LEVELS.
export const SPARE_LEVELS = [
  { name: 'Rug Row', tagline: 'Watch your step', enemies: { skeleton: 2, crab: 3, rug: 3 }, powerups: ['bomb', 'fire', 'detonator'], bonus: { count: 3, pool: ['bomb', 'fire', 'speed', 'shield', 'shield'] }, blockChance: 0.6 },
]
