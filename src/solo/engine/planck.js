// Chefe do MUNDO 2: PLANCK, o dinossauro filósofo (capacete roxo da Pyth, monóculo, toga grega e o orbe rosa do tempo).
// Mesmo tamanho do CHOP (caixa de 1,8 casa) e o mesmo jeito de andar atrás do jogador (contorna caixas e pilares).
// A luta, em fases (b.mode):
//   'intro'      o portal do tempo abre no meio do templo e o Planck sai dele (inofensivo e sem levar dano);
//   'walk'       anda atrás do jogador e, de tempos em tempos, ataca:
//     INVESTIDA  ('chargeWind' -> 'charge' -> 'stun'): para e treme (faixa vermelha no chão), dispara em linha reta,
//                quebra as caixas que bater e fica TONTO uns segundos (a hora de acertar). Furioso, o tranco do pisão
//                ainda derruba pedras do teto perto do jogador.
//     LASER DO MONÓCULO ('laserWind' -> 'laserFire'): o monóculo brilha e uma linha fina mostra o caminho; depois sai
//                um raio pela linha (ou coluna) do jogador, a partir do olho dele. Parede segura; caixa queima.
//   aos 60% da vida: 'shield' (medita dentro de uma bolha do orbe: invencível e inofensivo) e chama 3 RAPTORS. Quando os
//                raptors acabam (ou demora demais), volta FURIOSO: mais rápido, ataca mais e ganha o ORBE DO TEMPO:
//     ORBE DO TEMPO ('orbWind' e depois uma investida): ergue o orbe e PARA O TEMPO por uns segundos: os pavios das
//                bombas param, os bichos congelam e o jogador anda bem devagar. Só o Planck se mexe: ele investe
//                (com a faixa de aviso mais longa). Quando o tempo volta, as bombas voltam a contar.
// A cada dano que ele leva cai um item útil na arena (como no CHOP).
import { FLOOR, BLOCK, WALL, BURN_TIME } from './constants.js'
import { tileAt } from './level.js'
import { makeEnemy } from './enemies.js'
import { dropItem, tilesUnder, fits, nearestFloor, laneEnd, planPath, clearLine, followPath, bossTouchesTile } from './boss.js'
import { spawnRocks } from './hazards.js'

export const PLANCK = {
  name: 'PLANCK',
  hp: 10,
  half: 0.9,            // metade do tamanho (igual ao CHOP: as rotas e as colisões são as mesmas)
  speed: 1.1,
  angrySpeed: 1.45,
  invulnerable: 1.1,    // segundos piscando depois de levar dano
  introOpen: 1.1,       // o portal gira sozinho por esse tempo...
  introTime: 2.6,       // ...e aí o Planck sai; a luta começa no fim da entrada
  attackFirst: 2.8,     // 1º ataque, tantos segundos depois da entrada
  attackEvery: 5.2,
  attackEveryAngry: 4.0,
  windTime: 0.95,       // aviso da investida
  windTimeAngry: 0.75,
  timeWind: 1.15,       // aviso da investida com o tempo parado (o jogador está lento: aviso mais longo)
  dashSpeed: 9.5,
  dashSpeedAngry: 11.5,
  stunTime: 2.2,
  stunTimeAngry: 1.7,
  laserWarn: 1.0,       // o monóculo brilha e a linha de aviso aparece
  laserWarnAngry: 0.8,
  laserTime: 0.6,       // o raio de pé (mata)
  summonAt: 0.6,        // aos 60% da vida: bolha + raptors
  summonMin: 3,
  summonMax: 22,
  raptors: 3,
  timeFirst: 4,         // 1º orbe do tempo depois de voltar furioso...
  timeEvery: 11,        // ...e depois de tantos em tantos segundos
  orbWind: 1.3,         // erguendo o orbe (aviso)
  timeStop: 2.8,        // quanto tempo o tempo fica parado
  quakeRocks: 2,        // furioso: pedras que caem quando ele bate na parede
  detourTime: 1.5,
}

export function makePlanck(x, y) {
  return {
    kind: 'planck',
    x, y, hp: PLANCK.hp, alive: true, deathT: 0,
    hurtT: 0, walkT: 0, face: -1,
    mode: 'intro', t: 0, introT: 0,
    angry: false, summoned: false,
    attackT: PLANCK.attackFirst, timeT: null,
    dash: null, lane: null, laser: null,
    stuckT: 0, pathT: 0, replanT: 0, path: null, approach: false,
  }
}

// machuca quem encosta? (tonto, meditando na bolha e saindo do portal: não)
export const planckDangerous = (b) => ['walk', 'chargeWind', 'charge', 'laserWind', 'laserFire', 'orbWind'].includes(b.mode)
// leva dano? (na investida passa direto; na bolha e na entrada é invencível)
const canHurt = (b) => ['walk', 'chargeWind', 'stun', 'laserWind', 'laserFire', 'orbWind'].includes(b.mode)

// o raio do monóculo está de pé nessa casa? (mata o jogador)
export const laserAt = (s, x, y) => s.boss?.kind === 'planck' && s.boss.mode === 'laserFire' &&
  s.boss.laser.tiles.some(([tx, ty]) => tx === x && ty === y)

// ---- INVESTIDA (a mesma ideia do frenesi do CHOP)
function startCharge(s, b, wind) {
  const p = s.player
  const dx = p.x - b.x, dy = p.y - b.y
  b.dash = Math.abs(dx) >= Math.abs(dy) ? { dx: Math.sign(dx) || 1, dy: 0 } : { dx: 0, dy: Math.sign(dy) || 1 }
  const end = laneEnd(s, b, b.dash)
  b.lane = { x0: b.x, y0: b.y, x1: end.x, y1: end.y }
  if (b.dash.dx) b.face = b.dash.dx
  b.mode = 'chargeWind'; b.t = wind
  b.path = null; b.pathT = 0; b.stuckT = 0
  s.shake = Math.min(0.3, s.shake + 0.15)
  s.events.push({ type: 'frenzy', x: b.x, y: b.y })
}

function chargeStep(s, b, dt) {
  const total = (b.angry ? PLANCK.dashSpeedAngry : PLANCK.dashSpeed) * dt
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
  b.mode = 'stun'; b.t = b.angry ? PLANCK.stunTimeAngry : PLANCK.stunTime
  s.shake = Math.min(0.7, s.shake + 0.55)
  s.events.push({ type: 'bossCrash', x: b.x + b.dash.dx * 0.9, y: b.y + b.dash.dy * 0.9 })
  if (b.angry && s.player.alive) spawnRocks(s, PLANCK.quakeRocks) // o tranco derruba pedras do teto do templo
}

// ---- LASER DO MONÓCULO: sai do olho (a casa do meio dele), na direção do jogador, pela linha OU coluna em que o
// jogador está mais longe. Para na parede; a primeira caixa do caminho queima quando o raio sai.
function startLaser(s, b) {
  const p = s.player
  const dx = p.x - b.x, dy = p.y - b.y
  const horiz = Math.abs(dx) >= Math.abs(dy)
  const dir = horiz ? (Math.sign(dx) || 1) : (Math.sign(dy) || 1)
  const ex = Math.round(b.x), ey = Math.round(b.y)
  const tiles = []
  let crate = null
  for (let i = 1; i < 40; i++) {
    const x = horiz ? ex + dir * i : ex, y = horiz ? ey : ey + dir * i
    const t = tileAt(s.level, x, y)
    if (t === WALL) break
    tiles.push([x, y])
    if (t === BLOCK) { crate = [x, y]; break }
  }
  if (horiz) b.face = dir
  b.laser = { horiz, dir, ex, ey, tiles, crate }
  b.mode = 'laserWind'; b.t = b.angry ? PLANCK.laserWarnAngry : PLANCK.laserWarn
  s.events.push({ type: 'laserWarn', x: ex, y: ey })
}

// ---- BOLHA + RAPTORS: os raptors nascem nos cantos da arena, longe do jogador
function summonRaptors(s, b, random) {
  const p = s.player
  const spots = []
  for (let y = 1; y < s.level.rows - 1; y++) {
    for (let x = 1; x < s.level.cols - 1; x++) {
      if (tileAt(s.level, x, y) !== FLOOR || s.bombs.some((q) => q.x === x && q.y === y)) continue
      if (Math.abs(x - p.x) + Math.abs(y - p.y) < 6 || (Math.abs(x - b.x) < 2 && Math.abs(y - b.y) < 2)) continue
      spots.push([x, y])
    }
  }
  for (let i = 0; i < PLANCK.raptors && spots.length; i++) {
    const [x, y] = spots.splice(Math.floor(random() * spots.length), 1)[0]
    s.enemies.push(makeEnemy('raptor', x, y))
  }
  s.events.push({ type: 'collectors', x: b.x, y: b.y })
}

// escolhe o próximo ataque
function attack(s, b, random) {
  const p = s.player
  if (b.angry && b.timeT != null && b.timeT <= 0) {
    b.mode = 'orbWind'; b.t = PLANCK.orbWind
    s.note = 'PLANCK raises the orb of time...'; s.noteUntil = s.time + 2.5
    s.events.push({ type: 'orbWind', x: b.x, y: b.y })
    return
  }
  const lined = Math.min(Math.abs(p.x - b.x), Math.abs(p.y - b.y)) < 1.1 // o jogador está quase na mesma linha/coluna
  const far = Math.hypot(p.x - b.x, p.y - b.y) > 2.5
  if (random() < (lined ? 0.7 : 0.35) || !far) startLaser(s, b)
  else startCharge(s, b, b.angry ? PLANCK.windTimeAngry : PLANCK.windTime)
}

function walkToPlayer(s, b, dt) {
  const p = s.player
  const dx = p.x - b.x, dy = p.y - b.y
  if (Math.abs(dx) > 0.25) b.face = Math.sign(dx)
  const len = Math.hypot(dx, dy)
  if (len < 0.05) return
  const step = (b.angry ? PLANCK.angrySpeed : PLANCK.speed) * dt
  if (b.pathT > 0) { // contornando caixas e pilares pelo caminho mais curto
    b.pathT -= dt
    b.replanT -= dt
    if (b.replanT <= 0 || !b.path?.length) {
      const plan = planPath(s, b)
      b.path = plan.path
      b.replanT = 0.3
      if (plan.reached && (!plan.path.length || clearLine(s, b, p))) { b.pathT = 0; b.path = null; return }
      if (!plan.reached) b.attackT = Math.min(b.attackT, 0.6) // não alcança o jogador: ataca logo (investida quebra caixas, laser queima)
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
  if (b.stuckT >= 0.25) { b.pathT = PLANCK.detourTime; b.replanT = 0; b.stuckT = 0 }
}

export function updatePlanck(s, dt, random = Math.random) {
  const b = s.boss
  if (!b.alive) { b.deathT += dt; return }
  b.hurtT = Math.max(0, b.hurtT - dt)
  b.walkT += dt

  if (b.mode === 'intro') {
    b.introT += dt
    if (!b.introShown && b.introT >= PLANCK.introOpen) {
      b.introShown = true
      s.shake = Math.min(0.5, s.shake + 0.4)
      s.events.push({ type: 'bossIntro', x: b.x, y: b.y, text: 'PLANCK', color: '#ff7ae0' })
      s.note = 'PLANCK, keeper of time, blocks the portal home'
      s.noteUntil = s.time + 3.5
    }
    if (b.introT >= PLANCK.introTime) {
      b.mode = 'walk'
      if (s.supplies) { s.note = 'You found a shield, a bomb and more fire! Break the crates for more'; s.noteUntil = s.time + 4.5 }
    }
    return
  }

  // levou explosão?
  if (canHurt(b) && b.hurtT === 0 && s.flames.some((f) => !f.visual && bossTouchesTile(b, f.x, f.y))) {
    b.hp--
    b.hurtT = PLANCK.invulnerable
    s.shake = Math.min(0.35, s.shake + 0.25)
    s.events.push({ type: 'enemyHit', x: b.x, y: b.y, killed: b.hp <= 0, boss: true })
    if (b.hp <= 0) {
      b.alive = false
      s.timeStop = 0
      for (const e of s.enemies) e.alive = false
      const [dx, dy] = nearestFloor(s, Math.round(b.x), Math.round(b.y))
      s.door = { x: dx, y: dy, revealed: true }
      return
    }
    dropItem(s, random)
    if (!b.summoned && b.hp <= PLANCK.hp * PLANCK.summonAt) { // 60%: bolha do orbe + raptors
      b.summoned = true
      b.mode = 'shield'; b.t = 0
      b.laser = null
      s.timeStop = 0
      summonRaptors(s, b, random)
      s.note = 'PLANCK hides in a time bubble and calls the raptors!'
      s.noteUntil = s.time + 3.5
    }
    return
  }

  if (b.mode === 'shield') {
    b.t += dt
    if ((b.t >= PLANCK.summonMin && !s.enemies.some((e) => e.alive)) || b.t >= PLANCK.summonMax) {
      b.mode = 'walk'; b.angry = true; b.hurtT = 0.5
      b.timeT = PLANCK.timeFirst; b.attackT = 2
      s.shake = Math.min(0.5, s.shake + 0.4)
      s.events.push({ type: 'bossIntro', x: b.x, y: b.y, text: 'PLANCK IS FURIOUS!', color: '#ff6b6b' })
    }
    return
  }

  if (b.timeT != null && b.mode === 'walk') b.timeT -= dt

  if (b.mode === 'chargeWind') { b.t -= dt; if (b.t <= 0) b.mode = 'charge'; return }
  if (b.mode === 'charge') { chargeStep(s, b, dt); return }
  if (b.mode === 'stun') {
    b.t -= dt
    if (b.t <= 0) { b.mode = 'walk'; b.attackT = b.angry ? PLANCK.attackEveryAngry : PLANCK.attackEvery }
    return
  }
  if (b.mode === 'laserWind') {
    b.t -= dt
    if (b.t <= 0) {
      b.mode = 'laserFire'; b.t = PLANCK.laserTime
      s.shake = Math.min(0.3, s.shake + 0.15)
      s.events.push({ type: 'laserFire', x: b.laser.ex, y: b.laser.ey })
      const c = b.laser.crate
      if (c && tileAt(s.level, c[0], c[1]) === BLOCK && !s.burning.some((q) => q.x === c[0] && q.y === c[1])) {
        s.burning.push({ x: c[0], y: c[1], t: BURN_TIME })
        s.events.push({ type: 'blockBroken', x: c[0], y: c[1] })
      }
    }
    return
  }
  if (b.mode === 'laserFire') {
    b.t -= dt
    if (b.t <= 0) { b.mode = 'walk'; b.laser = null; b.attackT = b.angry ? PLANCK.attackEveryAngry : PLANCK.attackEvery }
    return
  }
  if (b.mode === 'orbWind') {
    b.t -= dt
    if (b.t <= 0) {
      s.timeStop = PLANCK.timeStop
      b.timeT = PLANCK.timeEvery
      s.shake = Math.min(0.5, s.shake + 0.35)
      s.events.push({ type: 'timeStop', x: b.x, y: b.y })
      s.note = 'TIME STOP! Your bombs are frozen. Get out of his way!'
      s.noteUntil = s.time + PLANCK.timeStop
      if (s.player.alive) startCharge(s, b, PLANCK.timeWind)
      else b.mode = 'walk'
    }
    return
  }

  // andando
  if (!s.player.alive) return
  b.attackT -= dt
  if (b.attackT <= 0) { attack(s, b, random); return }
  walkToPlayer(s, b, dt)
}
