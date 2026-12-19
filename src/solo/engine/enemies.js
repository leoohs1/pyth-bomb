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
// - Raptor: rápido e esperto, persegue quem chega perto (o perigo de verdade da selva). Quando te VÊ (mesma linha
//   ou coluna, sem nada no meio) para e dá um GRITO: os raptors por perto ficam em alerta e vêm todos atrás de você.
// - Trike (tricerátops): marcha em linha reta como o Blue Marine (1 explosão derruba). Quando te vê na mesma linha,
//   abaixa os chifres e bate o pé (aviso) e dispara numa INVESTIDA reta até bater: quebra a caixa em que bater e fica
//   TONTO uns segundos (a hora de botar a bomba).
// - Ovo: parado e inofensivo; depois de um tempo (mais rápido se você chega perto) treme e CHOCA um raptor.
//   Explodir o ovo antes resolve. Conta como inimigo (a porta só abre sem ovos). Com o CHUTE dá pra chutar o ovo:
//   ele sai rolando e, se bater num bicho, derruba o bicho (e o ovo quebra junto).
// MUNDO 3 (inferno):
// - Diabinho (imp): vaga meio sem rumo e, de tempos em tempos, SOME numa nuvem de fumaça e reaparece em outro canto.
// - Cão do inferno (hound): rápido, persegue quem chega perto e deixa um RASTRO DE BRASAS por onde passa (brasa queima
//   o jogador; some em 1,6 s).
// - Alma penada (ghost): lenta, mas ATRAVESSA as caixas e vem atrás de você de longe. Dentro de uma caixa o fogo não
//   pega nela... a não ser que a caixa exploda com ela dentro.
// Os FUDs continuam existindo: é o que o chefe (o Tubarão) solta na arena.
import { FLOOR, BLOCK, BURN_TIME, KICK_SPEED } from './constants.js'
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
  trike: { name: 'Trike', speed: 1.35, turnChance: 0, chase: 0 },
  egg: { name: 'Dino Egg', speed: 0, still: true, harmless: true, hatch: [16, 34], hatchNear: 3 },
  imp: { name: 'Imp', speed: 2.0, turnChance: 0.4, chase: 0.35, chaseRange: 6, poof: [4.5, 8] },
  hound: { name: 'Hellhound', speed: 2.3, turnChance: 0.3, chase: 0.8, chaseRange: 7, embers: true },
  taz: { name: 'Snow Devil', speed: 1.7, turnChance: 0.35, chase: 0.4, chaseRange: 6 }, // diabo-da-tasmânia da neve (fase 2 do mundo 3): ver TAZ
  ghost: { name: 'Lost Soul', speed: 0.95, turnChance: 0.3, chase: 0.85, chaseRange: 8, phase: true, calm: 7 }, // calm: só vaga nos primeiros 7 s da fase
}

// BRASAS que o cão do inferno deixa pelo caminho (segundos acesas) e a fumaça do diabinho (reaparecendo: inofensivo)
export const EMBER = { life: 1.6 }
// diabinho: depois do POOF ele fica um tempo ESCONDIDO e o chão marca onde vai reaparecer (warn s); nunca escolhe casa a
// menos de `safe` casas do jogador e, se na hora de sair o jogador estiver a menos de `near`, espera (até `wait` s) ou troca de casa
export const IMP = { appear: 0.45, warn: 1.3, safe: 5, near: 3, wait: 2.5 }
export const emberAt = (s, x, y) => !!s.embers?.some((m) => m.x === x && m.y === y && m.t > 0)

// o ovo choca: quanto tempo treme antes (aviso) e quanto mais rápido o relógio corre com o jogador perto
export const EGG = { wobble: 1.6, nearRate: 2.5 }

// INVESTIDA do tricerátops: até quantas casas ele te vê, quanto tempo bate o pé antes, a velocidade (casas/s),
// quanto tempo fica tonto depois de bater e quanto espera até poder investir de novo
export const TRIKE = { sight: 6, wind: 0.65, speed: 6.5, stun: 1.8, cool: 2.5 }
// SNOW DEVIL (diabo-da-tasmânia, Frozen Pit): te vê na linha → gira no lugar (aviso), vira TORNADO e dispara;
// bateu em parede/caixa/bomba RICOCHETEIA uma vez pro outro lado (é gelo, não freia); na batida seguinte fica tonto.
export const TAZ = { sight: 6, wind: 0.5, speed: 7, stun: 1.3, cool: 2.2, bounces: 1 }
// GRITO do raptor: até quantas casas ele te vê, até onde o grito chama os outros, quanto tempo o bando fica em alerta
// (persegue de qualquer distância e um pouco mais rápido), quanto tempo para gritando e de quanto em quanto pode gritar
export const RAPTOR = { sight: 5, call: 7, alert: 5, scream: 0.55, every: 9, alertSpeed: 1.15 }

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
  const poofT = kind.poof ? kind.poof[0] + Math.random() * (kind.poof[1] - kind.poof[0]) : null
  return { poofT, hatchT, type, x, y, tx: x, ty: y, dir: null, alive: true, deathT: 0, walkT: Math.random() * 10, hp, hurtT: 0, angry: false, bombT: null } // bombT: segundos que faltam pra cabeça-bomba explodir (null = ainda não virou bomba)
}

function open(s, x, y, e = null) {
  const t = tileAt(s.level, x, y)
  // alma penada atravessa caixas (mas não paredes nem bombas)
  const ok = t === FLOOR || (t === BLOCK && e && ENEMY_TYPES[e.type]?.phase)
  return ok && !s.bombs.some((b) => b.x === x && b.y === y)
}

// direção de (x0,y0) até o jogador se ele está na mesma linha/coluna, a no máximo `range` casas e sem parede, caixa ou
// bomba no meio; senão null
function seePlayer(s, x0, y0, range) {
  const p = s.player
  if (!p.alive) return null
  const px = Math.round(p.x), py = Math.round(p.y)
  if (px !== x0 && py !== y0) return null
  const n = Math.abs(px - x0) + Math.abs(py - y0)
  if (n === 0 || n > range) return null
  const dx = Math.sign(px - x0), dy = Math.sign(py - y0)
  for (let i = 1; i < n; i++) if (!open(s, x0 + dx * i, y0 + dy * i)) return null
  return dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'
}

function chooseDir(s, e, random) {
  const base = e.bombT != null ? BOMBHEAD_KIND : ENEMY_TYPES[e.type]
  const kind = e.alertT > 0 ? { ...base, chase: 1, chaseRange: 99 } : base.calm && s.time < base.calm ? { ...base, chase: 0 } : base // raptor em alerta: vem atrás de qualquer lugar; alma penada: começa calma
  const options = Object.keys(DIRS).filter((d) => open(s, e.tx + DIRS[d].dx, e.ty + DIRS[d].dy, e))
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

// TRICERÁTOPS: bate o pé (wind), dispara (charge) e fica tonto (stun). Devolve true se cuidou do movimento.
function updateTrike(s, e, dt) {
  e.cool = Math.max(0, (e.cool ?? 0) - dt)
  if (e.mode === 'wind') {
    e.modeT -= dt
    if (e.modeT <= 0) { e.mode = 'charge'; s.events.push({ type: 'trikeCharge', x: e.x, y: e.y }) }
    return true
  }
  if (e.mode === 'stun') {
    e.modeT -= dt
    if (e.modeT <= 0) { e.mode = null; e.cool = TRIKE.cool }
    return true
  }
  if (e.mode === 'charge') {
    const d = DIRS[e.dir]
    let step = TRIKE.speed * dt * (onTar(s, e.x, e.y) ? TAR_SLOW + 0.15 : 1)
    if ((e.x !== e.tx || e.y !== e.ty) && !open(s, e.tx, e.ty)) { // bomba solta na frente no meio do caminho: volta pra casa de trás
      e.tx -= d.dx; e.ty -= d.dy
    }
    while (step > 0) {
      if (e.x === e.tx && e.y === e.ty) {
        const nx = e.tx + d.dx, ny = e.ty + d.dy
        if (open(s, nx, ny)) { e.tx = nx; e.ty = ny }
        else { // bateu: quebra a caixa (se for caixa) e fica tonto
          if (tileAt(s.level, nx, ny) === BLOCK && !s.burning.some((b) => b.x === nx && b.y === ny)) {
            s.burning.push({ x: nx, y: ny, t: BURN_TIME })
            s.events.push({ type: 'blockBroken', x: nx, y: ny })
          }
          e.mode = 'stun'; e.modeT = TRIKE.stun
          s.shake = Math.min(0.35, (s.shake ?? 0) + 0.25)
          s.events.push({ type: 'trikeCrash', x: e.x + d.dx * 0.5, y: e.y + d.dy * 0.5 })
          return true
        }
      }
      const dist = Math.abs(e.tx - e.x) + Math.abs(e.ty - e.y)
      if (dist <= step) { e.x = e.tx; e.y = e.ty; step -= dist }
      else { e.x += Math.sign(e.tx - e.x) * step; e.y += Math.sign(e.ty - e.y) * step; step = 0 }
    }
    return true
  }
  // andando normal: no centro de uma casa, se te vê na mesma linha, abaixa os chifres e bate o pé
  if (e.x === e.tx && e.y === e.ty && !e.cool) {
    const dir = seePlayer(s, e.tx, e.ty, TRIKE.sight)
    if (dir) {
      e.dir = dir; e.mode = 'wind'; e.modeT = TRIKE.wind
      s.events.push({ type: 'trikeStomp', x: e.x, y: e.y })
      return true
    }
  }
  return false
}

// SNOW DEVIL: gira (wind), tornado (charge, com ricochete) e tonto (stun). Devolve true se cuidou do movimento.
function updateTaz(s, e, dt) {
  e.cool = Math.max(0, (e.cool ?? 0) - dt)
  if (e.mode === 'wind') {
    e.modeT -= dt
    if (e.modeT <= 0) { e.mode = 'charge'; e.bounces = TAZ.bounces; s.events.push({ type: 'tazGo', x: e.x, y: e.y }) }
    return true
  }
  if (e.mode === 'stun') {
    e.modeT -= dt
    if (e.modeT <= 0) { e.mode = null; e.cool = TAZ.cool }
    return true
  }
  if (e.mode === 'charge') {
    let d = DIRS[e.dir]
    let step = TAZ.speed * dt
    if ((e.x !== e.tx || e.y !== e.ty) && !open(s, e.tx, e.ty)) { e.tx -= d.dx; e.ty -= d.dy } // bomba nova na frente: volta
    while (step > 0) {
      if (e.x === e.tx && e.y === e.ty) {
        const nx = e.tx + d.dx, ny = e.ty + d.dy
        if (open(s, nx, ny)) { e.tx = nx; e.ty = ny }
        else {
          s.events.push({ type: 'tazBump', x: e.x + d.dx * 0.5, y: e.y + d.dy * 0.5, last: !(e.bounces > 0) })
          if (e.bounces > 0 && open(s, e.tx - d.dx, e.ty - d.dy)) { // ricochete: volta girando pro outro lado
            e.bounces--; e.dir = OPPOSITE[e.dir]; d = DIRS[e.dir]
            continue
          }
          e.mode = 'stun'; e.modeT = TAZ.stun
          s.shake = Math.min(0.3, (s.shake ?? 0) + 0.15)
          return true
        }
      }
      const dist = Math.abs(e.tx - e.x) + Math.abs(e.ty - e.y)
      if (dist <= step) { e.x = e.tx; e.y = e.ty; step -= dist }
      else { e.x += Math.sign(e.tx - e.x) * step; e.y += Math.sign(e.ty - e.y) * step; step = 0 }
    }
    return true
  }
  if (e.x === e.tx && e.y === e.ty && !e.cool) {
    const dir = seePlayer(s, e.tx, e.ty, TAZ.sight)
    if (dir) {
      e.dir = dir; e.mode = 'wind'; e.modeT = TAZ.wind
      s.events.push({ type: 'tazWind', x: e.x, y: e.y })
      return true
    }
  }
  return false
}

// RAPTOR: te viu = para, grita e chama o bando. Devolve true enquanto está parado gritando.
function updateRaptor(s, e, dt) {
  e.alertT = Math.max(0, (e.alertT ?? 0) - dt)
  e.screamCd = Math.max(0, (e.screamCd ?? 0) - dt)
  if (e.screamT > 0) { e.screamT -= dt; return true }
  if (e.x !== e.tx || e.y !== e.ty || e.screamCd > 0 || e.alertT > 0) return false
  const dir = seePlayer(s, e.tx, e.ty, RAPTOR.sight)
  if (!dir) return false
  e.dir = dir
  e.screamT = RAPTOR.scream; e.screamCd = RAPTOR.every; e.alertT = RAPTOR.alert + RAPTOR.scream
  let called = 0
  for (const o of s.enemies) {
    if (o === e || !o.alive || o.type !== 'raptor' || Math.abs(o.x - e.x) + Math.abs(o.y - e.y) > RAPTOR.call) continue
    o.alertT = RAPTOR.alert; o.screamCd = Math.max(o.screamCd ?? 0, RAPTOR.alert) // quem foi chamado não grita junto
    called++
  }
  s.events.push({ type: 'raptorScream', x: e.x, y: e.y, called })
  return true
}

// OVO CHUTADO: rola casa a casa; bate num bicho = derruba o bicho e quebra; bate em parede/caixa/bomba/você = para
export function kickEgg(s, x, y, d) {
  const egg = s.enemies.find((e) => e.alive && e.type === 'egg' && !e.slide && e.x === x && e.y === y)
  if (!egg || !eggCanGo(s, egg, x + d.dx, y + d.dy)) return false
  egg.slide = { dx: d.dx, dy: d.dy, p: 0, bx: x, by: y }
  s.events.push({ type: 'kick', x, y })
  return true
}
function eggCanGo(s, egg, x, y) {
  if (!open(s, x, y)) return false
  if (s.enemies.some((o) => o !== egg && o.alive && o.type === 'egg' && Math.round(o.x) === x && Math.round(o.y) === y)) return false
  const p = s.player
  return !(p.alive && Math.round(p.x) === x && Math.round(p.y) === y)
}
function rollEgg(s, e, dt) {
  const sl = e.slide
  sl.p += KICK_SPEED * dt
  for (;;) {
    const cx = sl.bx + sl.dx * Math.min(sl.p, 1), cy = sl.by + sl.dy * Math.min(sl.p, 1)
    e.x = cx; e.y = cy
    const hit = s.enemies.find((o) => o !== e && o.alive && !(o.hidden > 0) && !ENEMY_TYPES[o.type].still && Math.abs(o.x - cx) < 0.7 && Math.abs(o.y - cy) < 0.7)
    if (hit) { // STRIKE: o bicho cai e o ovo quebra
      if (hit.bombT != null) hit.bombT = 0
      else { hit.hp = 0; hit.alive = false; hit.deathT = 0 }
      e.alive = false; e.deathT = 0; e.slide = null
      s.events.push({ type: 'enemyHit', x: hit.x, y: hit.y, killed: true }, { type: 'eggStrike', x: cx, y: cy })
      return
    }
    if (sl.p < 1) return
    sl.bx += sl.dx; sl.by += sl.dy; sl.p -= 1
    e.x = e.tx = sl.bx; e.y = e.ty = sl.by
    if (!eggCanGo(s, e, sl.bx + sl.dx, sl.by + sl.dy)) { e.slide = null; return } // bateu: para aqui
  }
}

// DIABINHO: some na fumaça e vai pra uma casa livre a 3-7 casas dele, longe do jogador. Fica escondido (inofensivo)
// enquanto o chão de lá avisa, e só então aparece (Halls, 19/12: na Brimstone Gate ele surgia do nada colado no herói)
function impSpot(s, e, random) {
  const p = s.player
  for (const [safe, far] of [[IMP.safe, 7], [IMP.safe, 11], [IMP.safe - 1, 11], [IMP.near, 11]]) {
    const spots = []
    for (let y = 1; y < s.level.rows - 1; y++) {
      for (let x = 1; x < s.level.cols - 1; x++) {
        const d = Math.abs(x - e.tx) + Math.abs(y - e.ty)
        if (d < 3 || d > far || !open(s, x, y)) continue
        if (p.alive && Math.abs(x - p.x) + Math.abs(y - p.y) < safe) continue
        if (s.flames.some((f) => f.x === x && f.y === y) || s.enemies.some((o) => o !== e && o.alive && Math.round(o.x) === x && Math.round(o.y) === y)) continue
        spots.push([x, y])
      }
    }
    if (spots.length) return spots[Math.floor(random() * spots.length)]
  }
  return null
}

function impPoof(s, e, random) {
  const spot = impSpot(s, e, random)
  if (!spot) return false
  s.events.push({ type: 'impPoof', x: e.x, y: e.y })
  e.x = e.tx = spot[0]; e.y = e.ty = spot[1]; e.dir = null
  e.hidden = IMP.warn; e.holdT = 0
  return true
}

// escondido: espera o aviso acabar; se o jogador chegou perto (ou botaram bomba ali), segura um pouco e depois troca de casa
function impHidden(s, e, dt, random) {
  e.hidden -= dt
  if (e.hidden > 0) return
  const p = s.player
  const near = p.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < IMP.near
  if (!near && open(s, e.x, e.y)) {
    e.hidden = 0
    e.appearT = IMP.appear
    s.events.push({ type: 'impPoof', x: e.x, y: e.y, arrive: true })
    return
  }
  e.holdT += dt
  if (e.holdT < IMP.wait && open(s, e.x, e.y)) { e.hidden = 0.05; return }
  const spot = impSpot(s, e, random)
  if (spot) { e.x = e.tx = spot[0]; e.y = e.ty = spot[1] }
  e.hidden = IMP.warn; e.holdT = 0
}

export function updateEnemy(s, e, dt, random = Math.random) {
  if (!e.alive) { e.deathT += dt; return }
  e.walkT += dt
  e.hurtT = Math.max(0, e.hurtT - dt)
  if (e.appearT > 0) e.appearT = Math.max(0, e.appearT - dt)
  if (ENEMY_TYPES[e.type].still) { // ovo: só o relógio de chocar (corre mais rápido com o jogador perto)
    if (e.slide && s.timeStop <= 0) { rollEgg(s, e, dt); if (!e.alive) return }
    const p = s.player
    const near = p.alive && Math.abs(p.x - e.x) + Math.abs(p.y - e.y) <= ENEMY_TYPES[e.type].hatchNear
    e.hatchT -= dt * (near ? EGG.nearRate : 1) * (s.timeStop > 0 ? 0 : 1)
    if (e.hatchT <= 0) { // chocou: vira um raptor ali mesmo (se estava rolando, para na casa mais perto)
      if (e.slide) { e.x = e.tx = Math.round(e.x); e.y = e.ty = Math.round(e.y); e.slide = null }
      e.type = 'raptor'; e.hp = 1; e.hatchT = null; e.hurtT = 0.6; e.dir = null
      s.events.push({ type: 'hatch', x: e.x, y: e.y })
    }
    return
  }
  if (s.timeStop > 0) return // o orbe do Planck parou o tempo: os bichos congelam
  if (e.bombT != null) e.bombT -= dt
  if (e.type === 'trike' && updateTrike(s, e, dt)) return
  if (e.type === 'raptor' && updateRaptor(s, e, dt)) return
  if (e.type === 'taz' && updateTaz(s, e, dt)) return
  if (e.hidden > 0) return impHidden(s, e, dt, random)
  if (e.poofT != null && e.bombT == null) {
    e.poofT -= dt
    if (e.poofT <= 0 && e.x === e.tx && e.y === e.ty) {
      const k = ENEMY_TYPES[e.type].poof
      e.poofT = k[0] + random() * (k[1] - k[0])
      if (impPoof(s, e, random)) return
    }
  }
  let step = (e.bombT != null ? BOMBHEAD_KIND : ENEMY_TYPES[e.type]).speed * (e.angry ? 1.4 : 1) * (e.alertT > 0 ? RAPTOR.alertSpeed : 1) * dt * (onTar(s, e.x, e.y) ? TAR_SLOW + 0.15 : 1)

  // chegou no centro de uma casa: escolhe pra onde ir
  if (e.x === e.tx && e.y === e.ty) {
    e.dir = chooseDir(s, e, random)
    if (!e.dir) return
    if (ENEMY_TYPES[e.type].embers) { // cão do inferno: a casa que ele deixa fica em brasa
      if (!s.embers) s.embers = []
      const old = s.embers.find((m) => m.x === e.tx && m.y === e.ty)
      if (old) old.t = EMBER.life
      else s.embers.push({ x: e.tx, y: e.ty, t: EMBER.life })
    }
    e.tx += DIRS[e.dir].dx
    e.ty += DIRS[e.dir].dy
  } else if (!open(s, e.tx, e.ty, e)) {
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
