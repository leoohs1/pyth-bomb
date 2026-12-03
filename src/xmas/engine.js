// GIFT RUSH (jogo de Natal do Pyth Bomb, dezembro de 2026) — regras do jogo, sem desenho.
// O PIRB voa num trenó por cima de uma cidade nevada PEGANDO os presentes que flutuam no ar
// e desviando de prédios, casas, pássaros, nuvens de tempestade e fogos de artifício.
// Infinito: a cada trecho voado vem uma "noite" nova (mais rápido, mais obstáculos). Acabam os corações, acaba o jogo.
//
// Mundo em "casas" (unidades): x cresce pra direita, y pra baixo. O chão fica em GROUND.
// O trenó fica sempre na mesma posição (SLEIGH_X casas depois de g.dist); quem anda é o mundo (g.dist).

import { ART } from './artData.js'

export const GROUND = 11
export const VIEW_H = 11.6           // altura do mundo que aparece (casas)
export const SLEIGH_X = 2.4          // distância de g.dist até o trenó
export const SLEIGH = { w: 2.3, h: 1.0, minY: 0.5 } // caixa do trenó (y = topo da caixa)
export const NIGHT_LEN = 150         // casas voadas por noite
export const MAX_LIVES = 3
const FLY = 7.5                      // velocidade de subir/descer
const MAX_Y = GROUND - SLEIGH.h - 0.05

export const RULES_V = 2            // mude quando as regras mudarem: o servidor recusa partidas de páginas antigas
export const speedOf = (night) => Math.min(13, 5 + (night - 1) * 0.65)
export const TURBO_SPEED = 1.6       // turbo: voa 60% mais rápido, atravessa tudo e cada casa vale 3 pontos
export const CLOSE_GAP = 0.45        // passar a menos disso de um obstáculo sem encostar = "Close call!"
export const CLOSE_PTS = 25
export const PYTH_PTS = 250          // presente dourado da Pyth (raro, sempre num lugar arriscado)

// ---- conta igual em qualquer celular: o servidor refaz a partida pra conferir a pontuação do ranking.
// Math.sin e Math.hypot podem dar resultados um tiquinho diferentes no Safari e no Chrome; estas usam só
// + - * / e floor, que são iguais em todo lugar.
const TAU = Math.PI * 2
export function dsin(x) {
  let r = x - Math.floor(x / TAU) * TAU           // 0..2π
  if (r > Math.PI) r -= TAU                       // -π..π
  if (r > Math.PI / 2) r = Math.PI - r            // -π/2..π/2 (mesmo seno)
  else if (r < -Math.PI / 2) r = -Math.PI - r
  const r2 = r * r
  return r * (1 - r2 / 6 * (1 - r2 / 20 * (1 - r2 / 42 * (1 - r2 / 72 * (1 - r2 / 110)))))
}
const dist2 = (dx, dy) => Math.sqrt(dx * dx + dy * dy)

// ---- semana do evento: começa segunda 00:00 UTC. Todo mundo voa a MESMA cidade a semana toda.
export function weekOf(ms = Date.now()) {
  const d = new Date(ms)
  const day = (d.getUTCDay() + 6) % 7 // segunda = 0
  const mon = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)
  return new Date(mon).toISOString().slice(0, 10)
}
export const weekEnd = (week) => Date.parse(week + 'T00:00:00Z') + 7 * 86400000
export function weekSeed(week) {
  let h = 2166136261
  for (const ch of 'gift-rush:' + week) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
  return h || 1
}

// ---- comandos de cada passo num número só (é isso que vai pro servidor conferir)
// bit 0 = sobe, bit 1 = desce, resto = altura do dedo (centésimos de casa + 1; 0 = sem dedo)
export function encodeInput(i) {
  const t = i.targetY != null && Number.isFinite(i.targetY) ? Math.max(0, Math.min(2000, Math.round(i.targetY * 100))) + 1 : 0
  return (i.up ? 1 : 0) | (i.down ? 2 : 0) | (t << 2)
}
export function decodeInput(c) {
  const t = c >> 2
  return { up: !!(c & 1), down: !!(c & 2), targetY: t ? (t - 1) / 100 : null }
}

// refaz uma partida inteira a partir da semente + comandos gravados (o servidor usa pra conferir)
export function replay(seed, inp, steps, dt) {
  const g = createGame(seed)
  let k = 0, next = inp.length ? inp[0] : Infinity, code = 0
  for (let n = 0; n < steps; n++) {
    while (n === next) { code = inp[k + 1]; k += 2; next = k < inp.length ? next + inp[k] : Infinity }
    step(g, decodeInput(code), dt)
    if (g.status === 'over') return { g, steps: n + 1 }
  }
  return { g, steps }
}
export const multOf = (chain) => Math.min(5, 1 + Math.floor(chain / 5)) // a cada 5 presentes seguidos, +1 no multiplicador

// sorteio com semente (dá pra repetir uma partida nos testes)
export function rng(seed = Date.now()) {
  let s = (seed >>> 0) || 1
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
}

export function createGame(seed) {
  return {
    rand: rng(seed), t: 0, dist: 0, night: 1, speed: speedOf(1),
    score: 0, gifts: 0, golden: 0, pyth: 0, close: 0, chain: 0, bestChain: 0,
    lives: MAX_LIVES, star: 0, magnet: 0, turbo: 0, shield: false, // segundos restantes de cada poder (escudo = 1 batida)
    status: 'play', statusT: 0,
    sleigh: { y: 3.5, vy: 0, inv: 0, cheer: 0, hurt: 0 },
    ground: [], presents: [], obstacles: [], pickups: [], fx: [],
    nextGround: 14, nextPattern: 10, nextObs: 24, nextPick: 40, nextPyth: 90,
    events: [],
  }
}

const sx = (g) => g.dist + SLEIGH_X // x do trenó no mundo (lado esquerdo da caixa)

// ---- chão da cidade: casas, prédios, árvores de Natal e bonecos de neve (desenhos de public/xmas/art)
// cada um tem largura/altura e o "perfil do topo" (artData.js): é nele que o trenó bate
const TOWERS = ['tower-1', 'tower-2', 'tower-3']
const HOUSES = ['house-1', 'house-2', 'house-3']
const DECOS = ['tree-1', 'tree-2', 'snowman']
function place(g, art, x, s, type) {
  const a = ART[art]
  const it = { type, art, x, s, w: a.w * s, h: a.h * s, top: GROUND - a.h * s }
  g.ground.push(it)
  return it
}
function spawnGround(g) {
  const ahead = g.dist + 40
  while (g.nextGround < ahead) {
    const r = g.rand
    const x = g.nextGround
    const pBuilding = Math.min(0.55, 0.3 + 0.06 * (g.night - 1))
    if (r() < pBuilding) {
      // prédio: quanto mais noite, mais alto pode ser (os mais altos aparecem mais e crescem um pouco)
      const tall = Math.min(2, Math.floor(r() * (1.6 + 0.35 * g.night)))
      const s = 1 + r() * 0.15 + Math.min(0.45, 0.07 * (g.night - 1))
      const it = place(g, TOWERS[tall], x, s, 'building')
      g.nextGround = x + it.w + 1.2 + r() * 2.4
    } else {
      const it = place(g, HOUSES[Math.floor(r() * 3)], x, 1 + r() * 0.15, 'house')
      let gap = 0.6 + r() * 1.6
      if (r() < 0.4) {
        const d = place(g, DECOS[Math.floor(r() * 3)], 0, 1, 'deco')
        d.x = x + it.w + gap / 2 + 0.2
        gap += d.w + 0.4
      }
      g.nextGround = x + it.w + gap
    }
  }
}

// topo de um item do chão na faixa [x0, x1] (o mais alto dos pontos do perfil que caem ali)
export function topIn(it, x0, x1) {
  const prof = ART[it.art].prof, n = prof.length
  const i0 = Math.max(0, Math.floor(((x0 - it.x) / it.w) * n)), i1 = Math.min(n - 1, Math.floor(((x1 - it.x) / it.w) * n))
  let m = Infinity
  for (let i = i0; i <= i1; i++) m = Math.min(m, prof[i])
  return m === Infinity ? GROUND : it.top + m * it.s
}

// o ponto mais alto do chão numa faixa de x — onde os presentes não podem ficar
function skyline(g, x0, x1) {
  let top = GROUND
  for (const it of g.ground) {
    if (it.x > x1 || it.x + it.w < x0) continue
    top = Math.min(top, topIn(it, x0, x1))
  }
  return top
}

// ---- presentes no ar, em desenhos: fileira, arco por cima dos prédios, onda, mergulho no vão
function spawnPresents(g) {
  if (g.dist + 30 < g.nextPattern) return
  const r = g.rand
  const x0 = g.nextPattern
  const kinds = ['line', 'arc', 'wave', 'dive', 'line']
  const kind = kinds[Math.floor(r() * kinds.length)]
  const n = kind === 'arc' ? 7 : kind === 'wave' ? 8 : kind === 'dive' ? 6 : 5
  const step = 0.9
  const baseY = 1.4 + r() * 4.2
  const pts = []
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    let y = baseY
    if (kind === 'arc') y = baseY + 1.6 - dsin(k * Math.PI) * 2.2
    if (kind === 'wave') y = baseY + dsin(k * Math.PI * 2) * 1.4
    if (kind === 'dive') y = baseY + dsin(k * Math.PI) * 3.2
    pts.push({ x: x0 + i * step, y })
  }
  // nunca dentro de uma casa/prédio: sobe o que estiver baixo demais
  for (const p of pts) p.y = Math.max(1.0, Math.min(p.y, skyline(g, p.x - 0.5, p.x + 0.5) - 0.75))
  const goldIdx = r() < 0.35 ? Math.floor(r() * n) : -1 // às vezes um presente dourado (vale mais)
  pts.forEach((p, i) => g.presents.push({ x: p.x, y: p.y, gold: i === goldIdx, color: Math.floor(r() * 4), ph: r() * 6, taken: false, takenT: 0, missed: false }))
  g.nextPattern = x0 + n * step + 3 + r() * 5
}

// ---- obstáculos no ar: pássaros (desde a noite 1), nuvens de tempestade (2+), fogos subindo (3+)
function spawnHazards(g) {
  if (g.dist + 28 < g.nextObs) return
  const r = g.rand
  const x = g.nextObs
  const kinds = ['bird', 'bird']
  if (g.night >= 2) kinds.push('cloud', 'bird')
  if (g.night >= 3) kinds.push('rocket')
  const kind = kinds[Math.floor(r() * kinds.length)]
  const roof = skyline(g, x - 1, x + 3)
  if (kind === 'bird') g.obstacles.push({ kind, x, y: 0.8 + r() * Math.max(1, roof - 2.2), w: 0.8, h: 0.5, ph: r() * 6, vx: -1 - r() * 1.4 })
  if (kind === 'cloud') g.obstacles.push({ kind, x, y: 0.3 + r() * 2.6, w: 2.6, h: 1.0, ph: r() * 6, vx: 0 }) // nuvens no alto: lá em cima não é seguro
  if (kind === 'rocket') g.obstacles.push({ kind, x: x + 2, y: GROUND, w: 0.35, h: 0.8, vy: -(6.5 + r() * 2), boomY: 1.2 + r() * 3, vx: 0, boom: false })
  const gap = Math.max(4, 13 - g.night * 1.5) + r() * 6
  g.nextObs = x + gap
}

// ---- itens: bengala doce (+1 coração), estrela dourada (pontos em dobro), ímã (puxa os presentes)
function spawnPickups(g) {
  if (g.dist + 26 < g.nextPick) return
  const r = g.rand
  const x = g.nextPick
  const roll = r()
  const k2 = r()
  const kind = g.lives < MAX_LIVES && roll < 0.3 ? 'cane' : k2 < 0.25 ? 'magnet' : k2 < 0.5 ? 'star' : k2 < 0.75 ? 'shield' : 'turbo'
  const y = Math.max(1.2, Math.min(1.5 + r() * 4, skyline(g, x - 0.6, x + 0.6) - 1))
  g.pickups.push({ kind, x, y, ph: r() * 6, taken: false, takenT: 0 })
  g.nextPick = x + 28 + r() * 22
}

// ---- presente dourado da Pyth: raro e sempre arriscado (rente ao telhado mais alto do trecho, ou entre nuvens)
function spawnPyth(g) {
  if (g.dist + 30 < g.nextPyth) return
  const r = g.rand
  const x = g.nextPyth
  const roof = skyline(g, x - 0.4, x + 0.4)
  const y = roof < GROUND - 0.5 ? roof - 0.75 : 0.9 + r() * 0.6 // em cima do prédio, ou lá no alto
  g.presents.push({ x, y: Math.max(0.9, y), gold: false, pyth: true, color: 0, ph: r() * 6, taken: false, takenT: 0, missed: false })
  g.nextPyth = x + 110 + r() * 90
}

function overlap(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by }
function fx(g, text, x, y, kind = 'good') { g.fx.push({ text, x, y, t: 0, kind }) }

function hurt(g) {
  const s = g.sleigh
  if (s.inv > 0 || g.status !== 'play' || g.turbo > 0) return
  if (g.shield) { // o escudo segura uma batida
    g.shield = false; s.inv = 1.2
    g.events.push('shieldbreak')
    fx(g, 'Shield!', sx(g) + 1, s.y - 0.4, 'perfect')
    return
  }
  g.lives -= 1; g.chain = 0
  s.inv = 1.6; s.hurt = 0.6
  g.events.push('hit')
  fx(g, 'Ouch!', sx(g) + 1, s.y - 0.4, 'bad')
  if (g.lives <= 0) { g.status = 'over'; g.statusT = 0; g.events.push('gameover') }
}

export function step(g, input, dt) {
  g.events.length = 0
  g.t += dt
  if (g.status === 'over') { g.statusT += dt; stepFx(g, dt); return }
  const s = g.sleigh
  const before = g.dist
  g.dist += g.speed * (g.turbo > 0 ? TURBO_SPEED : 1) * dt
  g.score += (Math.floor(g.dist) - Math.floor(before)) * (g.turbo > 0 ? 3 : 1) // 1 ponto por casa voada (3 no turbo)
  const night = 1 + Math.floor(g.dist / NIGHT_LEN)
  if (night !== g.night) { g.night = night; g.speed = speedOf(night); g.events.push('night') }
  spawnGround(g); spawnPresents(g); spawnHazards(g); spawnPickups(g); spawnPyth(g)

  // voo: ↑ sobe, ↓ desce, solto = desce bem devagar
  // dedo na tela (targetY): vai até a altura do dedo; senão, ↑ / ↓
  const want = input.targetY != null
    ? Math.max(-FLY, Math.min(FLY, (input.targetY - SLEIGH.h / 2 - s.y) * 7))
    : (input.down ? FLY : 0) - (input.up ? FLY : 0) + (!input.up && !input.down ? 0.6 : 0)
  s.vy += (want - s.vy) * Math.min(1, dt * 10)
  s.y += s.vy * dt
  if (s.y < SLEIGH.minY) { s.y = SLEIGH.minY; s.vy = 0 }
  if (s.y > MAX_Y) { s.y = MAX_Y; s.vy = 0 } // desliza na neve do chão
  s.inv = Math.max(0, s.inv - dt); s.cheer = Math.max(0, s.cheer - dt); s.hurt = Math.max(0, s.hurt - dt)
  g.star = Math.max(0, g.star - dt); g.magnet = Math.max(0, g.magnet - dt)
  if (g.turbo > 0) { g.turbo = Math.max(0, g.turbo - dt); if (g.turbo === 0) { s.inv = Math.max(s.inv, 0.8); g.events.push('turbo_end') } }

  // trenó batendo em casas, prédios e obstáculos (caixa um pouco menor que o desenho: perdoa raspadinhas)
  const bx = sx(g) + 0.2, bw = SLEIGH.w - 0.4, by = s.y + 0.18, bh = SLEIGH.h - 0.28
  for (const it of g.ground) {
    if (it.x > bx + bw || it.x + it.w < bx) { closeCheck(g, it, bx); continue }
    const gap = topIn(it, bx, bx + bw) + 0.05 - (by + bh)
    if (gap < 0) { it.hit = true; hurt(g); if (!(g.turbo > 0)) s.vy = -7 }
    else if (it.type !== 'deco') it.near = Math.min(it.near ?? 9, gap)
  }
  for (const o of g.obstacles) {
    o.x += o.vx * dt
    if (o.kind === 'bird') o.y += dsin(g.t * 3 + o.ph) * dt * 0.9
    if (o.kind === 'rocket' && !o.boom) {
      o.y += o.vy * dt
      if (o.y <= o.boomY) { o.boom = true; o.boomT = 0; g.events.push('firework') }
    }
    if (o.kind === 'rocket' && o.boom) { o.boomT += dt; continue } // a explosão é só enfeite
    if (overlap(bx, by, bw, bh, o.x, o.y, o.w, o.h)) { o.hit = true; hurt(g) }
    else if (o.x < bx + bw + 0.3 && o.x + o.w > bx - 0.3) o.near = Math.min(o.near ?? 9, Math.max(o.y - (by + bh), by - (o.y + o.h)))
    closeCheck(g, o, bx)
  }

  // presentes: o ímã puxa os que estão perto; encostou, pegou
  const cx = sx(g) + SLEIGH.w / 2, cy = s.y + SLEIGH.h / 2
  for (const p of g.presents) {
    if (p.taken) { p.takenT += dt; continue }
    if (g.magnet > 0) {
      const dx = cx - p.x, dy = cy - p.y, d = dist2(dx, dy)
      if (d < 4.5 && d > 0.01) { const pull = Math.min(d, (g.speed + 8) * dt); p.x += (dx / d) * pull; p.y += (dy / d) * pull }
    }
    const py = p.y + dsin(g.t * 3 + p.ph) * 0.12
    if (overlap(bx - 0.1, by - 0.25, bw + 0.5, bh + 0.5, p.x - 0.3, py - 0.3, 0.6, 0.6)) {
      p.taken = true
      g.gifts += 1; g.chain += 1; g.bestChain = Math.max(g.bestChain, g.chain)
      if (p.gold) g.golden += 1
      const mult = multOf(g.chain)
      if (p.pyth) g.pyth += 1
      let pts = (p.pyth ? PYTH_PTS : p.gold ? 50 : 10) * mult
      if (g.star > 0) pts *= 2
      g.score += pts
      s.cheer = 0.35
      fx(g, p.pyth ? `PYTH GIFT! +${pts}` : p.gold ? `GOLD! +${pts}` : `+${pts}`, p.x, py - 0.4, p.gold || p.pyth ? 'perfect' : 'good')
      g.events.push(p.pyth || p.gold ? 'gold' : 'gift')
      if (g.chain > 0 && g.chain % 5 === 0 && mult > 1) { fx(g, `x${mult}`, sx(g) + 1.2, s.y - 0.9, 'perfect'); g.events.push('combo') }
    } else if (!p.missed && p.x < bx - 0.6 && p.pyth) {
      p.missed = true // perder o presente da Pyth não zera a sequência
    } else if (!p.missed && p.x < bx - 0.6) {
      // deixou um presente pra trás: a sequência zera (não perde coração)
      p.missed = true
      if (g.chain >= 3) fx(g, 'Combo lost', sx(g) + 1, s.y - 0.5, 'meh')
      g.chain = 0
    }
  }
  for (const p of g.pickups) {
    if (p.taken) { p.takenT += dt; continue }
    const py = p.y + dsin(g.t * 2.5 + p.ph) * 0.25
    if (overlap(bx, by, bw, bh, p.x - 0.45, py - 0.45, 0.9, 0.9)) {
      p.taken = true
      if (p.kind === 'cane') { g.lives = Math.min(MAX_LIVES, g.lives + 1); fx(g, '+1 heart', p.x, py - 0.5); g.events.push('heart') }
      if (p.kind === 'star') { g.star = 8; fx(g, 'Double points!', p.x, py - 0.5); g.events.push('star') }
      if (p.kind === 'magnet') { g.magnet = 8; fx(g, 'Gift magnet!', p.x, py - 0.5); g.events.push('magnet') }
      if (p.kind === 'shield') { g.shield = true; fx(g, 'Shield on!', p.x, py - 0.5); g.events.push('shield') }
      if (p.kind === 'turbo') { g.turbo = 3; fx(g, 'TURBO!', p.x, py - 0.5, 'perfect'); g.events.push('turbo') }
    }
  }

  // limpa o que já saiu da tela
  const gone = g.dist - 6
  g.ground = g.ground.filter((it) => it.x + it.w > gone)
  g.presents = g.presents.filter((p) => p.x > gone && !(p.taken && p.takenT > 0.4))
  g.obstacles = g.obstacles.filter((o) => o.x + o.w > gone && !(o.kind === 'rocket' && o.boom && o.boomT > 1.4))
  g.pickups = g.pickups.filter((p) => p.x > gone && !(p.taken && p.takenT > 0.5))
  stepFx(g, dt)
}

// passou de um obstáculo/telhado raspando sem encostar: bônus (vale o multiplicador da sequência)
function closeCheck(g, o, bx) {
  if (o.done || o.x + o.w >= bx) return
  o.done = true
  if (o.hit || o.near == null || o.near > CLOSE_GAP || g.turbo > 0 || g.status !== 'play') return
  const pts = CLOSE_PTS * multOf(g.chain)
  g.score += pts; g.close += 1
  fx(g, `Close call! +${pts}`, sx(g) + 1.2, g.sleigh.y - 0.7, 'perfect')
  g.events.push('close')
}

function stepFx(g, dt) {
  for (const f of g.fx) f.t += dt
  g.fx = g.fx.filter((f) => f.t < 1.1)
}
