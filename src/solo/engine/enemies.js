// Inimigos do modo Solo (humor cripto). Andam de casa em casa; bombas e blocos os bloqueiam.
// - Blue Marine: marcha em linha reta, como soldado em patrulha; só vira quando bate em algo.
// - Chain Sarge: o sargento. Lento, persegue quem chega perto e aguenta 2 explosões
//   (depois da primeira pisca e fica bravo: anda mais rápido).
// - FUD: lento, vaga sem rumo.
// - Bear: persegue o jogador quando ele está por perto.
// - Rug Pull: rápido e imprevisível.
// - Marinheiro Esqueleto (afogado): lento, vaga sem rumo (o FUD da fase 2). Ao ser derrotado a CABEÇA VIRA UMA BOMBA:
//   ele segue em pé (sem cabeça) perseguindo o jogador por BOMBHEAD.time segundos e então explode como uma bomba
//   (também explode na hora se encostar no jogador ou se levar fogo de novo).
// - Caranguejo Pirata: anda de LADO como caranguejo de verdade (prefere andar pra esquerda/direita e
//   nunca vira de costas) e persegue o jogador quando ele está por perto (o Bear da fase 2).
// MUNDO 2 (dinossauros):
// - Raptor: rápido e esperto, persegue quem chega perto (o perigo de verdade da selva).
// - Trike (tricerátops): marcha em linha reta como o Blue Marine, mas é tanque: aguenta 2 explosões e depois fica bravo.
// - Ovo: parado e inofensivo; depois de um tempo (mais rápido se você chega perto) treme e CHOCA um raptor.
//   Explodir o ovo antes resolve. Conta como inimigo (a porta só abre sem ovos).
// Os FUDs continuam existindo: é o que o chefe (o Tubarão) solta na arena.
import { FLOOR } from './constants.js'
import { tileAt } from './level.js'

// cabeça-bomba do esqueleto: quanto tempo persegue, o alcance da explosão (em casas) e como anda
export const BOMBHEAD = { time: 5, range: 2 }
const BOMBHEAD_KIND = { speed: 2.4, turnChance: 0, chase: 1, chaseRange: 99 }

export const ENEMY_TYPES = {
  skeleton: { name: 'Drowned Sailor', speed: 1.5, turnChance: 0.3, chase: 0, bombhead: true },
  crab: { name: 'Pirate Crab', speed: 1.9, turnChance: 0.3, chase: 0.75, sideways: 0.9 },
  marine: { name: 'Blue Marine', speed: 1.8, turnChance: 0, chase: 0 },
  sarge: { name: 'Chain Sarge', speed: 1.3, turnChance: 0.3, chase: 0.8, chaseRange: 5, hp: 2 },
  fud: { name: 'FUD', speed: 1.5, turnChance: 0.3, chase: 0 },
  bear: { name: 'Bear', speed: 1.9, turnChance: 0.3, chase: 0.75 },
  rug: { name: 'Rug Pull', speed: 2.7, turnChance: 0.5, chase: 0 },
  raptor: { name: 'Raptor', speed: 2.45, turnChance: 0.35, chase: 0.7, chaseRange: 6 },
  trike: { name: 'Trike', speed: 1.35, turnChance: 0, chase: 0, hp: 2 },
  egg: { name: 'Dino Egg', speed: 0, still: true, harmless: true, hatch: [16, 34], hatchNear: 3 },
}

// o ovo choca: quanto tempo treme antes (aviso) e quanto mais rápido o relógio corre com o jogador perto
export const EGG = { wobble: 1.6, nearRate: 2.5 }

// PICHE (fase 2 do mundo 2): quanto da velocidade sobra pisando nele
export const TAR_SLOW = 0.5
export const onTar = (s, x, y) => !!s.tar && s.tar.has(Math.round(x) + ',' + Math.round(y))

const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
}
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' }

export function makeEnemy(type, x, y) {
  const kind = ENEMY_TYPES[type]
  const hp = kind.hp ?? 1
  const hatchT = kind.hatch ? kind.hatch[0] + Math.random() * (kind.hatch[1] - kind.hatch[0]) : null
  return { hatchT, type, x, y, tx: x, ty: y, dir: null, alive: true, deathT: 0, walkT: Math.random() * 10, hp, hurtT: 0, angry: false, bombT: null } // bombT: segundos que faltam pra cabeça-bomba explodir (null = ainda não virou bomba)
}

function open(s, x, y) {
  return tileAt(s.level, x, y) === FLOOR && !s.bombs.some((b) => b.x === x && b.y === y)
}

function chooseDir(s, e, random) {
  const kind = e.bombT != null ? BOMBHEAD_KIND : ENEMY_TYPES[e.type]
  const options = Object.keys(DIRS).filter((d) => open(s, e.tx + DIRS[d].dx, e.ty + DIRS[d].dy))
  if (!options.length) return null
  // evita dar meia-volta, a não ser em beco sem saída
  const forward = options.filter((d) => d !== OPPOSITE[e.dir])
  const pool = forward.length ? forward : options

  const p = s.player
  const range = kind.chaseRange ?? 7
  if (kind.chase && p.alive && Math.abs(p.x - e.tx) + Math.abs(p.y - e.ty) <= range && random() < kind.chase) {
    const dist = (d) => Math.abs(p.x - (e.tx + DIRS[d].dx)) + Math.abs(p.y - (e.ty + DIRS[d].dy))
    // empate: quem anda de lado prefere esquerda/direita
    const horizontal = (d) => (kind.sideways && DIRS[d].dy === 0 ? 1 : 0)
    return options.reduce((best, d) => (dist(d) < dist(best) || (dist(d) === dist(best) && horizontal(d) > horizontal(best)) ? d : best))
  }
  // caranguejo: quando pode, escolhe um caminho de lado (esquerda/direita) na maior parte das vezes;
  // se estava indo pra cima/baixo, dá só um passo e já volta pro lado
  const sideOptions = kind.sideways ? pool.filter((d) => DIRS[d].dy === 0) : []
  const wasVertical = kind.sideways && e.dir && DIRS[e.dir].dy !== 0
  if (e.dir && pool.includes(e.dir) && random() > kind.turnChance && !(wasVertical && sideOptions.length)) return e.dir
  if (sideOptions.length && random() < kind.sideways) return sideOptions[Math.floor(random() * sideOptions.length)]
  return pool[Math.floor(random() * pool.length)]
}

export function updateEnemy(s, e, dt, random = Math.random) {
  if (!e.alive) { e.deathT += dt; return }
  e.walkT += dt
  e.hurtT = Math.max(0, e.hurtT - dt)
  if (ENEMY_TYPES[e.type].still) { // ovo: só o relógio de chocar (corre mais rápido com o jogador perto)
    const p = s.player
    const near = p.alive && Math.abs(p.x - e.x) + Math.abs(p.y - e.y) <= ENEMY_TYPES[e.type].hatchNear
    e.hatchT -= dt * (near ? EGG.nearRate : 1) * (s.timeStop > 0 ? 0 : 1)
    if (e.hatchT <= 0) { // chocou: vira um raptor ali mesmo
      e.type = 'raptor'; e.hp = 1; e.hatchT = null; e.hurtT = 0.6; e.dir = null
      s.events.push({ type: 'hatch', x: e.x, y: e.y })
    }
    return
  }
  if (s.timeStop > 0) return // o orbe do Planck parou o tempo: os bichos congelam
  if (e.bombT != null) e.bombT -= dt
  let step = (e.bombT != null ? BOMBHEAD_KIND : ENEMY_TYPES[e.type]).speed * (e.angry ? 1.4 : 1) * dt * (onTar(s, e.x, e.y) ? TAR_SLOW + 0.15 : 1)

  // chegou no centro de uma casa: escolhe pra onde ir
  if (e.x === e.tx && e.y === e.ty) {
    e.dir = chooseDir(s, e, random)
    if (!e.dir) return
    e.tx += DIRS[e.dir].dx
    e.ty += DIRS[e.dir].dy
  } else if (!open(s, e.tx, e.ty)) {
    // soltaram uma bomba na frente: dá meia-volta
    e.tx -= DIRS[e.dir].dx
    e.ty -= DIRS[e.dir].dy
    e.dir = OPPOSITE[e.dir]
  }

  const dx = e.tx - e.x, dy = e.ty - e.y
  const dist = Math.abs(dx) + Math.abs(dy)
  if (dist <= step) { e.x = e.tx; e.y = e.ty; step -= dist }
  else { e.x += Math.sign(dx) * step; e.y += Math.sign(dy) * step }
}
