// Chefe do MUNDO 3: SANTAN, o diabo do submundo vestido de Papai Noel (gorro, barba branca, chifres e um tridente).
// Mesmo tamanho do CHOP e do Planck (caixa de 1,8 casa) e o mesmo jeito de andar atrás do jogador.
// A luta, em fases (b.mode):
//   'intro'      a fornalha no meio da oficina se abre e o Santan sai dela (inofensivo e sem levar dano);
//   'walk'       anda atrás do jogador e, de tempos em tempos, ataca:
//     PRESENTES  ('giftWind'): ergue o saco e JOGA 3 presentes (4 furioso) em casas perto do jogador (um em cima dele).
//                Cada presente cai e vira uma BOMBA de verdade (pavio de 2 s, alcance 2): o fogo dela machuca
//                o jogador... e o próprio Santan. Atrair ele pros presentes é o truque (e dá pra chutar presente).
//     TRIDENTE   ('chargeWind' -> 'charge' -> 'stun'): aponta o tridente (faixa vermelha no chão), dispara em linha
//                reta, quebra as caixas que bater e fica TONTO uns segundos (a hora de acertar).
//   aos 50% da vida: 'shield' (fica num ANEL DE FOGO: invencível e inofensivo) e chama 3 DIABINHOS. Quando eles
//                acabam (ou demora demais), volta FURIOSO: mais rápido, ataca mais e faz CHOVER ENXOFRE (as pedras de
//                fogo do céu, com a sombra avisando antes, uma em cima do jogador) de tempos em tempos.
// A cada dano que ele leva cai um item útil na arena (como no CHOP).
import { FLOOR, BLOCK, BURN_TIME } from './constants.js'
import { tileAt } from './level.js'
import { makeEnemy } from './enemies.js'
import { dropItem, tilesUnder, fits, nearestFloor, laneEnd, planPath, clearLine, followPath, bossTouchesTile } from './boss.js'
import { spawnRocks } from './hazards.js'

export const SANTAN = {
  name: 'SANTAN',
  hp: 10,
  half: 0.9,
  speed: 1.15,
  angrySpeed: 1.5,
  invulnerable: 1.1,
  introOpen: 1.0,       // a fornalha brilha sozinha por esse tempo...
  introTime: 2.6,       // ...e aí o Santan sai; a luta começa no fim da entrada
  attackFirst: 2.4,
  attackEvery: 4.6,
  attackEveryAngry: 3.6,
  windTime: 0.95,       // aviso do tridente
  windTimeAngry: 0.75,
  dashSpeed: 9.5,
  dashSpeedAngry: 11.5,
  stunTime: 2.3,
  stunTimeAngry: 1.8,
  giftWind: 0.75,       // erguendo o saco (aviso)
  gifts: 3,
  giftsAngry: 4,
  giftFly: 0.8,         // tempo do presente no ar
  giftFuse: 2.0,        // pavio do presente depois que cai
  giftRange: 2,
  summonAt: 0.5,        // aos 50% da vida: anel de fogo + cães do inferno (antes eram diabinhos; Halls pediu cães, 10/12)
  summonMin: 3,
  summonMax: 22,
  hounds: 3,
  rainFirst: 3,         // furioso: 1ª chuva de enxofre...
  rainEvery: 8,         // ...e depois de tantos em tantos segundos
  rainCount: 3,
  detourTime: 1.5,
}

export function makeSantan(x, y) {
  return {
    kind: 'santan',
    x, y, hp: SANTAN.hp, alive: true, deathT: 0,
    hurtT: 0, walkT: 0, face: -1,
    mode: 'intro', t: 0, introT: 0,
    angry: false, summoned: false,
    attackT: SANTAN.attackFirst, rainT: null,
    dash: null, lane: null,
    stuckT: 0, pathT: 0, replanT: 0, path: null,
  }
}

// machuca quem encosta? (tonto, no anel de fogo e saindo da fornalha: não)
export const santanDangerous = (b) => ['walk', 'chargeWind', 'charge', 'giftWind'].includes(b.mode)
// leva dano? (na investida passa direto; no anel e na entrada é invencível)
const canHurt = (b) => ['walk', 'chargeWind', 'stun', 'giftWind'].includes(b.mode)

// ---- TRIDENTE (a mesma investida do Planck)
function startCharge(s, b) {
  const p = s.player
  const dx = p.x - b.x, dy = p.y - b.y
  b.dash = Math.abs(dx) >= Math.abs(dy) ? { dx: Math.sign(dx) || 1, dy: 0 } : { dx: 0, dy: Math.sign(dy) || 1 }
  const end = laneEnd(s, b, b.dash)
  b.lane = { x0: b.x, y0: b.y, x1: end.x, y1: end.y }
  if (b.dash.dx) b.face = b.dash.dx
  b.mode = 'chargeWind'; b.t = b.angry ? SANTAN.windTimeAngry : SANTAN.windTime
  b.path = null; b.pathT = 0; b.stuckT = 0
  s.shake = Math.min(0.3, s.shake + 0.15)
  s.events.push({ type: 'frenzy', x: b.x, y: b.y })
}

function chargeStep(s, b, dt) {
  const total = (b.angry ? SANTAN.dashSpeedAngry : SANTAN.dashSpeed) * dt
  let moved = 0, crashed = false
  while (moved < total) {
    const d = Math.min(0.05, total - moved)
    const nx = b.x + b.dash.dx * d, ny = b.y + b.dash.dy * d
    if (!fits(s, nx, ny)) { crashed = true; break }
    b.x = nx; b.y = ny; moved += d
  }
  if (!crashed) return
  for (const [tx, ty] of tilesUnder(b.x + b.dash.dx * 0.7, b.y + b.dash.dy * 0.7)) {
    if (tileAt(s.level, tx, ty) === BLOCK && !s.burning.some((q) => q.x === tx && q.y === ty)) {
      s.burning.push({ x: tx, y: ty, t: BURN_TIME })
      s.events.push({ type: 'blockBroken', x: tx, y: ty })
    }
  }
  b.mode = 'stun'; b.t = b.angry ? SANTAN.stunTimeAngry : SANTAN.stunTime
  s.shake = Math.min(0.7, s.shake + 0.55)
  s.events.push({ type: 'bossCrash', x: b.x + b.dash.dx * 0.9, y: b.y + b.dash.dy * 0.9 })
}

// ---- PRESENTES: escolhe as casas (uma em cima do jogador, as outras a 2-4 casas dele, afastadas entre si)
function throwGifts(s, b, random) {
  const p = s.player
  const px = Math.round(p.x), py = Math.round(p.y)
  const free = (x, y) => tileAt(s.level, x, y) === FLOOR && !s.bombs.some((q) => q.x === x && q.y === y) &&
    !s.gifts.some((g) => g.x === x && g.y === y)
  const picks = []
  if (p.alive && free(px, py)) picks.push([px, py])
  const near = []
  for (let y = 1; y < s.level.rows - 1; y++) {
    for (let x = 1; x < s.level.cols - 1; x++) {
      const d = Math.abs(x - px) + Math.abs(y - py)
      if (d >= 2 && d <= 4 && free(x, y)) near.push([x, y])
    }
  }
  const n = b.angry ? SANTAN.giftsAngry : SANTAN.gifts
  for (let guard = 0; picks.length < n && near.length && guard < 80; guard++) {
    const c = near.splice(Math.floor(random() * near.length), 1)[0]
    if (picks.every(([x, y]) => Math.abs(x - c[0]) + Math.abs(y - c[1]) >= 2)) picks.push(c)
  }
  picks.forEach(([x, y], i) => {
    s.gifts.push({ x0: b.x + 0.5, y0: b.y - 0.4, x, y, t: -i * 0.12, dur: SANTAN.giftFly, seed: random() })
  })
  s.events.push({ type: 'giftThrow', x: b.x, y: b.y })
}

// presentes no ar: quando caem viram bomba (se a casa ainda estiver livre)
function updateGifts(s, dt) {
  if (!s.gifts?.length) return
  for (const g of s.gifts) {
    g.t += dt
    if (g.t < g.dur) continue
    g.done = true
    if (tileAt(s.level, g.x, g.y) !== FLOOR || s.bombs.some((q) => q.x === g.x && q.y === g.y)) continue
    const p = s.player
    const under = p.alive && Math.abs(p.x - g.x) < 1 && Math.abs(p.y - g.y) < 1
    s.bombs.push({ x: g.x, y: g.y, timer: SANTAN.giftFuse, fuse: SANTAN.giftFuse, range: SANTAN.giftRange, passable: under, remote: false, gift: true, seed: g.seed })
    s.events.push({ type: 'giftLand', x: g.x, y: g.y })
  }
  s.gifts = s.gifts.filter((g) => !g.done)
}

// ---- ANEL DE FOGO + CÃES DO INFERNO: nascem longe do jogador (pelo menos 6 casas), saindo de uma nuvem de fumaça
function summonHounds(s, b, random) {
  const p = s.player
  const spots = []
  for (let y = 1; y < s.level.rows - 1; y++) {
    for (let x = 1; x < s.level.cols - 1; x++) {
      if (tileAt(s.level, x, y) !== FLOOR || s.bombs.some((q) => q.x === x && q.y === y)) continue
      if (Math.abs(x - p.x) + Math.abs(y - p.y) < 6 || (Math.abs(x - b.x) < 2 && Math.abs(y - b.y) < 2)) continue
      spots.push([x, y])
    }
  }
  for (let i = 0; i < SANTAN.hounds && spots.length; i++) {
    const [x, y] = spots.splice(Math.floor(random() * spots.length), 1)[0]
    s.enemies.push(makeEnemy('hound', x, y))
    s.events.push({ type: 'impPoof', x, y, arrive: true })
  }
  s.events.push({ type: 'collectors', x: b.x, y: b.y })
}

function attack(s, b, random) {
  const p = s.player
  const lined = Math.min(Math.abs(p.x - b.x), Math.abs(p.y - b.y)) < 1.1
  const far = Math.hypot(p.x - b.x, p.y - b.y) > 2.5
  if (far && random() < (lined ? 0.6 : 0.35)) return startCharge(s, b)
  b.mode = 'giftWind'; b.t = SANTAN.giftWind
  s.events.push({ type: 'giftWind', x: b.x, y: b.y })
}

function walkToPlayer(s, b, dt) {
  const p = s.player
  const dx = p.x - b.x, dy = p.y - b.y
  if (Math.abs(dx) > 0.25) b.face = Math.sign(dx)
  const len = Math.hypot(dx, dy)
  if (len < 0.05) return
  const step = (b.angry ? SANTAN.angrySpeed : SANTAN.speed) * dt
  if (b.pathT > 0) { // contornando caixas e bombas pelo caminho mais curto
    b.pathT -= dt
    b.replanT -= dt
    if (b.replanT <= 0 || !b.path?.length) {
      const plan = planPath(s, b)
      b.path = plan.path
      b.replanT = 0.3
      if (plan.reached && (!plan.path.length || clearLine(s, b, p))) { b.pathT = 0; b.path = null; return }
      if (!plan.reached) b.attackT = Math.min(b.attackT, 0.6) // não alcança: ataca logo (presentes voam por cima)
    }
    followPath(b, step)
    return
  }
  const ox = b.x, oy = b.y
  const nx = b.x + (dx / len) * step
  if (fits(s, nx, b.y)) b.x = nx
  const ny = b.y + (dy / len) * step
  if (fits(s, b.x, ny)) b.y = ny
  if (Math.hypot(b.x - ox, b.y - oy) >= step * 0.5) { b.stuckT = 0; return }
  b.stuckT += dt
  if (b.stuckT >= 0.25) { b.pathT = SANTAN.detourTime; b.replanT = 0; b.stuckT = 0 }
}

export function updateSantan(s, dt, random = Math.random) {
  const b = s.boss
  updateGifts(s, dt)
  if (!b.alive) { b.deathT += dt; return }
  b.hurtT = Math.max(0, b.hurtT - dt)
  b.walkT += dt

  if (b.mode === 'intro') {
    b.introT += dt
    if (!b.introShown && b.introT >= SANTAN.introOpen) {
      b.introShown = true
      s.shake = Math.min(0.5, s.shake + 0.4)
      s.events.push({ type: 'bossIntro', x: b.x, y: b.y, text: 'SANTAN', color: '#ff5a4a' })
      s.note = "SANTAN checked his list twice. You're on it"
      s.noteUntil = s.time + 3.5
    }
    if (b.introT >= SANTAN.introTime) {
      b.mode = 'walk'
      if (s.supplies) { s.note = 'You found a shield, a bomb and more fire! Break the crates for more'; s.noteUntil = s.time + 4.5 }
    }
    return
  }

  // levou explosão? (inclusive dos próprios presentes)
  if (canHurt(b) && b.hurtT === 0 && s.flames.some((f) => !f.visual && bossTouchesTile(b, f.x, f.y))) {
    b.hp--
    b.hurtT = SANTAN.invulnerable
    s.shake = Math.min(0.35, s.shake + 0.25)
    s.events.push({ type: 'enemyHit', x: b.x, y: b.y, killed: b.hp <= 0, boss: true })
    if (b.hp <= 0) {
      b.alive = false
      s.gifts = []
      for (const e of s.enemies) e.alive = false
      const [dx, dy] = nearestFloor(s, Math.round(b.x), Math.round(b.y))
      s.door = { x: dx, y: dy, revealed: true }
      return
    }
    dropItem(s, random)
    if (!b.summoned && b.hp <= SANTAN.hp * SANTAN.summonAt) { // 50%: anel de fogo + cães
      b.summoned = true
      b.mode = 'shield'; b.t = 0
      summonHounds(s, b, random)
      s.note = 'SANTAN hides in a ring of fire and calls his hellhounds!'
      s.noteUntil = s.time + 3.5
    }
    return
  }

  if (b.mode === 'shield') {
    b.t += dt
    if ((b.t >= SANTAN.summonMin && !s.enemies.some((e) => e.alive)) || b.t >= SANTAN.summonMax) {
      b.mode = 'walk'; b.angry = true; b.hurtT = 0.5
      b.rainT = SANTAN.rainFirst; b.attackT = 2
      s.shake = Math.min(0.5, s.shake + 0.4)
      s.events.push({ type: 'bossIntro', x: b.x, y: b.y, text: 'SANTAN IS FURIOUS!', color: '#ff6b6b' })
    }
    return
  }

  // furioso: chuva de enxofre de tempos em tempos (cai enquanto ele faz qualquer outra coisa)
  if (b.rainT != null && s.player.alive) {
    b.rainT -= dt
    if (b.rainT <= 0) {
      b.rainT = SANTAN.rainEvery
      spawnRocks(s, SANTAN.rainCount, random)
      s.note = 'Brimstone rain! Watch the shadows'; s.noteUntil = s.time + 2
    }
  }

  if (b.mode === 'chargeWind') { b.t -= dt; if (b.t <= 0) b.mode = 'charge'; return }
  if (b.mode === 'charge') { chargeStep(s, b, dt); return }
  if (b.mode === 'stun') {
    b.t -= dt
    if (b.t <= 0) { b.mode = 'walk'; b.attackT = b.angry ? SANTAN.attackEveryAngry : SANTAN.attackEvery }
    return
  }
  if (b.mode === 'giftWind') {
    b.t -= dt
    if (b.t <= 0) {
      if (s.player.alive) throwGifts(s, b, random)
      b.mode = 'walk'; b.attackT = b.angry ? SANTAN.attackEveryAngry : SANTAN.attackEvery
    }
    return
  }

  // andando
  if (!s.player.alive) return
  b.attackT -= dt
  if (b.attackT <= 0) { attack(s, b, random); return }
  walkToPlayer(s, b, dt)
}
