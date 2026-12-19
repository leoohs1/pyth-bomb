// Perigos do cenário do MUNDO 2 (dinossauros), usados pelas fases e pelo chefe Planck:
// - PEDRAS DE LAVA: a sombra aparece no chão (cresce e escurece) e a pedra cai um pouco depois; mata o jogador que
//   estiver na casa na hora do impacto. Uma das pedras de cada leva cai onde o jogador está (obriga a se mexer).
// - CIPÓS: arbustos que voltam a crescer uns segundos depois de explodidos (o broto aparece antes).
import { FLOOR, BLOCK } from './constants.js'
import { tileAt, setTile } from './level.js'

export const ROCK = { warn: 1.35, hit: 0.22, dust: 0.55 } // aviso, janela do impacto (mata), poeira depois
export const VINE = { regrow: 11, sprout: 1.6 }            // segundos até voltar a crescer; o broto aparece nos últimos `sprout`

// solta `count` pedras perto do jogador (uma em cima dele), em casas de chão livres, afastadas umas das outras
export function spawnRocks(s, count, random = Math.random) {
  const p = s.player
  const px = Math.round(p.x), py = Math.round(p.y)
  const free = (x, y) => tileAt(s.level, x, y) === FLOOR && !s.rocks.some((r) => r.x === x && r.y === y)
  const picks = []
  if (p.alive && free(px, py)) picks.push([px, py])
  const near = []
  for (let y = 1; y < s.level.rows - 1; y++) {
    for (let x = 1; x < s.level.cols - 1; x++) {
      const d = Math.abs(x - px) + Math.abs(y - py)
      if (d >= 2 && d <= 5 && free(x, y)) near.push([x, y])
    }
  }
  for (let guard = 0; picks.length < count && near.length && guard < 60; guard++) {
    const c = near.splice(Math.floor(random() * near.length), 1)[0]
    if (picks.every(([x, y]) => Math.abs(x - c[0]) + Math.abs(y - c[1]) >= 2)) picks.push(c)
  }
  for (const [x, y] of picks) {
    s.rocks.push({ x, y, t: 0, state: 'warn', seed: random() })
    s.events.push({ type: 'rockWarn', x, y })
  }
}

export function updateRocks(s, dt, random = Math.random) {
  for (const r of s.rocks) {
    r.t += dt
    if (r.state === 'warn' && r.t >= ROCK.warn) {
      r.state = 'hit'; r.t = 0
      s.shake = Math.min(0.35, s.shake + 0.18)
      s.events.push({ type: 'rockHit', x: r.x, y: r.y })
    }
  }
  s.rocks = s.rocks.filter((r) => r.state === 'warn' || r.t < ROCK.dust)
  // a fase com vulcão solta uma leva de tempos em tempos (levels.js `rocks`)
  const cfg = s.rockCfg
  if (cfg && s.rockT != null && s.status === 'playing') {
    s.rockT -= dt
    if (s.rockT <= 0) {
      if (s.player.alive) spawnRocks(s, cfg.count, random)
      s.rockT = cfg.every[0] + random() * (cfg.every[1] - cfg.every[0])
    }
  }
}

// a pedra está caindo nessa casa agora? (mata)
export const rockAt = (s, x, y) => !!s.rocks?.some((r) => r.state === 'hit' && r.t < ROCK.hit && r.x === x && r.y === y)

// um bloco queimou: se era cipó, marca pra voltar a crescer
export function vineBurned(s, x, y) {
  if (s.vines?.has(x + ',' + y)) s.regrow.push({ x, y, t: VINE.regrow })
}

// os cipós voltam a crescer (se a casa estiver livre; senão tenta de novo daqui a pouco)
export function updateVines(s, dt) {
  if (!s.regrow?.length) return
  for (const g of s.regrow) {
    g.t -= dt
    if (g.t > 0) continue
    const p = s.player
    const busy = (p.alive && Math.abs(p.x - g.x) < 0.95 && Math.abs(p.y - g.y) < 0.95) ||
      s.enemies.some((e) => e.alive && !(e.hidden > 0) && Math.abs(e.x - g.x) < 0.95 && Math.abs(e.y - g.y) < 0.95) ||
      s.bombs.some((b) => b.x === g.x && b.y === g.y) ||
      s.flames.some((f) => f.x === g.x && f.y === g.y) ||
      s.powerups.some((q) => q.revealed && !q.taken && q.x === g.x && q.y === g.y) ||
      (s.chest && s.chest.x === g.x && s.chest.y === g.y) ||
      (s.door.x === g.x && s.door.y === g.y)
    if (busy || tileAt(s.level, g.x, g.y) !== FLOOR) { g.t = 0.8; g.waiting = true; continue }
    setTile(s.level, g.x, g.y, BLOCK)
    g.done = true
    s.events.push({ type: 'vineGrow', x: g.x, y: g.y })
  }
  s.regrow = s.regrow.filter((g) => !g.done)
}

// ---- MUNDO 3 (inferno)
// RESPIROS DE FOGO: cada um espera um tempo (idle), BRILHA (warn) e solta uma labareda em cruz (a casa + as 4 vizinhas
// que não são parede nem caixa) por `burst` segundos. Mata o jogador; os demônios são à prova de fogo.
export const VENT = { warn: 1.05, burst: 0.65 }

export function makeVents(cells, cfg, random = Math.random) {
  return cells.map(([x, y]) => ({ x, y, state: 'idle', t: 1.5 + random() * (cfg.idle[1] - 0.5), tiles: [] }))
}

export function updateVents(s, dt, random = Math.random) {
  if (!s.vents?.length) return
  const [lo, hi] = s.ventCfg?.idle ?? [3.5, 5.5]
  for (const v of s.vents) {
    v.t -= dt
    if (v.t > 0) continue
    if (v.state === 'idle') {
      v.state = 'warn'; v.t = VENT.warn
      s.events.push({ type: 'ventWarn', x: v.x, y: v.y })
    } else if (v.state === 'warn') {
      v.state = 'burst'; v.t = VENT.burst
      v.tiles = [[v.x, v.y], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [v.x + dx, v.y + dy])
        .filter(([x, y]) => tileAt(s.level, x, y) === FLOOR)]
      s.shake = Math.min(0.25, s.shake + 0.08)
      s.events.push({ type: 'ventBurst', x: v.x, y: v.y })
    } else {
      v.state = 'idle'; v.t = lo + random() * (hi - lo); v.tiles = []
    }
  }
}

// a labareda de um respiro está nessa casa agora? (mata)
export const ventAt = (s, x, y) => !!s.vents?.some((v) => v.state === 'burst' && v.tiles.some(([tx, ty]) => tx === x && ty === y))

// GELO: manchas (cada uma uma casa e mais 2 a 4 vizinhas); quem está numa casa de gelo
export const ICE = { speed: 1.25 }
export const onIce = (s, x, y) => !!s.ice?.has(Math.round(x) + ',' + Math.round(y))
