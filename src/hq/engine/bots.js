// PYTH HQ — robôs de teste (só fora do Railway, igual aos bots do PVP). Andam pelo mapa com caminho
// em grade, fazem tarefas, consertam sabotagem; os robôs Marines caçam quem está sozinho.
import { GRID, W, H, STATIONS, ALERT, stationById } from './map.js'
import { C, slide, los, kill, report, openTask, closeTask, completeTask, holdFix, castVote, sabotage, nearestBody, aliveIds, tryMove } from './rules.js'
import { TASK_TYPES } from './map.js'

// caminho mais curto de casa em casa (BFS na grade)
export function path(x0, y0, x1, y1) {
  const sx = Math.floor(x0), sy = Math.floor(y0), tx = Math.floor(x1), ty = Math.floor(y1)
  if (sx === tx && sy === ty) return [{ x: x1, y: y1 }]
  const prev = new Int32Array(W * H).fill(-1)
  const q = [sy * W + sx]
  prev[sy * W + sx] = sy * W + sx
  const goal = ty * W + tx
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi]
    if (c === goal) break
    const cx = c % W, cy = (c - cx) / W
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || GRID[ny][nx]) continue
      const n = ny * W + nx
      if (prev[n] !== -1) continue
      prev[n] = c
      q.push(n)
    }
  }
  if (prev[goal] === -1) return null
  const out = [{ x: x1, y: y1 }]
  for (let c = prev[goal]; c !== sy * W + sx; c = prev[c]) out.push({ x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 })
  return out.reverse()
}

const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

function goTo(b, p, x, y) {
  if (!b.goal || Math.abs(b.goal.x - x) > 0.01 || Math.abs(b.goal.y - y) > 0.01) {
    b.goal = { x, y }
    b.path = path(p.x, p.y, x, y) || []
  }
}

// anda um passo pelo caminho. Volta true quando chegou.
function walk(g, b, p, dt) {
  if (p.open) { closeTask(g, p.id); b.task = null; b.wait = 0 }
  if (!b.path || !b.path.length) return true
  const n = b.path[0]
  const dx = n.x - p.x, dy = n.y - p.y
  const d = Math.hypot(dx, dy)
  const sp = (p.alive ? C.SPEED : C.GHOST_SPEED) * 0.92 * dt
  if (d <= sp) { b.path.shift() }
  const k = Math.min(1, sp / Math.max(d, 1e-6))
  const nx = p.x + dx * k, ny = p.y + dy * k
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
  if (!tryMove(g, p.id, nx, ny, dir, true)) {
    // empacou numa quina: escorrega e refaz o caminho
    const s = slide(p.x, p.y, dx * k, dy * k, !p.alive)
    if (!tryMove(g, p.id, s.x, s.y, dir, true)) b.path = path(p.x, p.y, b.goal.x, b.goal.y) || []
  }
  return !b.path.length
}

function seenBy(g, p, except) {
  // alguém vivo (que não é Marine nem a vítima) está vendo o p?
  for (const id of aliveIds(g)) {
    if (id === p.id || id === except) continue
    const o = g.players[id]
    if (o.role === 'marine') continue
    if (d2(o, p) <= C.VISION && los(o.x, o.y, p.x, p.y)) return true
  }
  return false
}

export function botStep(g, id, dt) {
  const p = g.players[id]
  if (!p || !p.bot || p.gone) return
  const b = p._bot || (p._bot = { goal: null, path: [], wait: 0, task: null, sus: null, think: 0, voteAt: 0 })

  if (g.phase === 'meeting') {
    const m = g.meeting
    if (m.stage === 'vote' && p.alive && m.votes[id] === undefined) {
      if (!b.voteAt) b.voteAt = g.t + 1 + g.rng() * 6
      if (g.t >= b.voteAt) {
        let t = 'skip'
        if (b.sus && g.players[b.sus]?.alive) t = b.sus
        else if (g.rng() < 0.35) { const opts = aliveIds(g).filter((o) => o !== id); t = opts[Math.floor(g.rng() * opts.length)] || 'skip' }
        castVote(g, id, t)
        b.voteAt = 0
      }
    }
    b.goal = null; b.path = []; b.task = null; b.wait = 0
    return
  }
  if (g.phase !== 'play' || p.vent) return

  // quem está vivo e vê um corpo, reporta (Marine às vezes também, pra disfarçar)
  if (p.alive) {
    const body = nearestBody(g, p, C.VISION)
    if (body && (p.role === 'crew' || g.rng() < 0.002)) {
      if (d2(p, body) <= C.REPORT_RANGE - 0.2) { report(g, id); return }
      goTo(b, p, body.x, body.y); walk(g, b, p, dt); return
    }
  }

  // sabotagem: o herói vivo mais perto de cada painel vai consertar
  if (g.sab && p.alive && p.role === 'crew') {
    for (const pn of g.sab.panels) {
      const mine = aliveIds(g).map((o) => g.players[o]).filter((o) => o.role === 'crew' && o.bot)
        .sort((a, c) => d2(a, pn) - d2(c, pn))
      const helpers = g.sab.kind === 'stale' ? 1 : 1
      if (mine.slice(0, helpers).some((o) => o.id === id) && (!pn.holder || pn.holder === id)) {
        if (d2(p, pn) <= C.USE_RANGE - 0.25) { holdFix(g, id, pn.id, true); return }
        goTo(b, p, pn.x, pn.y); walk(g, b, p, dt); return
      }
    }
  }

  if (p.role === 'marine' && p.alive) {
    // vítima: herói vivo ao alcance que ninguém mais está vendo
    if (p.killCd <= 0) {
      for (const oid of aliveIds(g)) {
        const o = g.players[oid]
        if (o.role === 'marine' || o.vent) continue
        if (d2(p, o) <= C.KILL_RANGE - 0.1 && !seenBy(g, p, oid)) {
          if (kill(g, id, oid)) {
            // quem viu de longe fica desconfiado
            for (const w of aliveIds(g)) { const wp = g.players[w]; if (wp.bot && wp.role === 'crew' && d2(wp, p) <= C.VISION && los(wp.x, wp.y, p.x, p.y)) wp._bot && (wp._bot.sus = id) }
            b.task = null; b.goal = null
            return
          }
        }
      }
    }
    if (!g.sab && g.sabCd <= 0 && g.rng() < dt * 0.04) { sabotage(g, id, g.rng() < 0.6 ? 'lights' : 'stale'); return }
    // caça: segue o herói sozinho mais perto quando a recarga está quase pronta
    if (p.killCd < 4) {
      let best = null, bd = 12
      for (const oid of aliveIds(g)) { const o = g.players[oid]; if (o.role !== 'marine' && !o.vent && d2(p, o) < bd) { best = o; bd = d2(p, o) } }
      if (best) { goTo(b, p, best.x, best.y); walk(g, b, p, dt); b.goal = null; return }
    }
  }

  // tarefas (Marine finge as dele, herói faz de verdade; fantasma herói continua ajudando)
  if (b.wait > 0) {
    b.wait -= dt
    if (b.wait <= 0 && b.task) { completeTask(g, id, b.task); b.task = null; b.goal = null }
    return
  }
  const todo = p.tasks.filter((k) => !k.done && (stationById(k.st).type !== 'deliver' || p.carry || p.role === 'marine'))
  if (p.role === 'marine') { if (!b.fake || g.rng() < dt * 0.05) b.fake = STATIONS[Math.floor(g.rng() * STATIONS.length)].id }
  const next = p.role === 'marine' ? stationById(b.fake) : (todo.length ? stationById(todo.sort((a, c) => d2(p, stationById(a.st)) - d2(p, stationById(c.st)))[0].st) : null)
  if (!next) { goTo(b, p, ALERT.x + 2, ALERT.y + 2); walk(g, b, p, dt); return }
  if (d2(p, next) <= C.USE_RANGE - 0.2) {
    if (p.role === 'marine') { b.fake = null; b.wait = 1 + g.rng() * 2; return }
    if (openTask(g, id, next.id)) { b.task = next.id; b.wait = TASK_TYPES[next.type].min + 0.3 + g.rng() * 1.5 }
    return
  }
  goTo(b, p, next.x, next.y)
  walk(g, b, p, dt)
}
