// PYTH HQ — regras do jogo (dedução social). Puro: sem tela, sem rede. O servidor (server/hq.js) chama
// estas funções; o navegador usa só as constantes, o mapa e canStand/slide pra prever o próprio movimento.
//
// Heróis da Pyth trabalham na central entregando dados (tarefas). Entre eles, 1–2 Marines Vermelhos
// disfarçados "desconectam" heróis (viram fantasmas offline), sabotam a central e andam pelos dutos de cabos.
// Corpo achado ou botão de alerta → reunião, conversa e votação. Heróis vencem com a barra de dados cheia
// ou expulsando todos os Marines; Marines vencem quando empatam em número ou quando a sabotagem crítica estoura.

import { STATIONS, TASK_TYPES, FIX, VENTS, ventById, ventLinks, ALERT, spawnPoint, stationById, isWall, W, H } from './map.js'

export const C = {
  MAX_PLAYERS: 10,
  MIN_PLAYERS: 4,
  SPEED: 4.2,          // casas por segundo
  GHOST_SPEED: 5.0,
  R: 0.3,              // raio do boneco (colisão)
  KILL_RANGE: 1.4,
  KILL_CD: 25,
  FIRST_KILL_CD: 15,
  USE_RANGE: 1.25,
  REPORT_RANGE: 2.4,
  BUTTON_RANGE: 1.7,
  VISION: 6.5,
  VISION_DARK: 2.0,    // heróis durante o apagão
  VISION_MARINE: 8,
  DISCUSS: 30,         // segundos de conversa antes de liberar o voto
  VOTE: 30,
  EJECT: 7,
  BUTTONS: 1,          // botões de alerta por jogador
  BUTTON_CD: 15,
  TASK_UNITS: 4,       // tarefas por jogador (a caixa de dados conta como 1, mas são 2 passos)
  SAB_CD: 30,
  FIRST_SAB_CD: 15,
  STALE: 40,           // segundos pra consertar o "preço velho" antes dos Marines vencerem
  LIGHTS_HOLD: 1.5,
  STALE_HOLD: 0.4,
  OFFLINE_GRACE: 30,   // quem cai da internet no meio do jogo tem 30 s pra voltar
}

export const marinesFor = (n) => (n >= 7 ? 2 : 1)

// ---------- movimento (igual no navegador e no servidor) ----------

export function canStand(x, y, r = C.R) {
  return !isWall(x - r, y - r) && !isWall(x + r, y - r) && !isWall(x - r, y + r) && !isWall(x + r, y + r)
}

// anda deslizando nas paredes (um eixo de cada vez). Fantasmas atravessam paredes, mas não saem do mapa.
export function slide(x, y, dx, dy, ghost = false) {
  if (ghost) return { x: Math.max(0.5, Math.min(W - 0.5, x + dx)), y: Math.max(0.5, Math.min(H - 0.5, y + dy)) }
  let nx = x + dx, ny = y
  if (!canStand(nx, ny)) nx = x
  ny = y + dy
  if (!canStand(nx, ny)) ny = y
  return { x: nx, y: ny }
}

function pathClear(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0)
  const n = Math.max(1, Math.ceil(d / 0.15))
  for (let i = 1; i <= n; i++) {
    const k = i / n
    if (!canStand(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, C.R - 0.06)) return false
  }
  return true
}

// linha de visão: nenhuma parede entre os dois pontos
export function los(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0)
  const n = Math.ceil(d / 0.25)
  for (let i = 1; i < n; i++) {
    const k = i / n
    if (isWall(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) return false
  }
  return true
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// ---------- sala ----------

export function createGame(code, rng = Math.random) {
  return {
    code, rng,
    phase: 'lobby',         // lobby | play | meeting | eject | over
    t: 0,
    host: null,
    players: {},            // id -> jogador
    order: [],              // ordem de entrada
    bodies: [],             // { id, x, y }
    sab: null,              // { kind, left, panels: [{ id, x, y, holder, held }] }
    sabCd: 0,
    buttonCd: 0,
    meeting: null,          // { by, body, stage, until, votes: {} }
    eject: null,            // { id, marine, votes, until, tie, skipped }
    winner: null,
    reason: null,
    pendingWin: null,
    taskTotal: 0,
    taskDone: 0,
    events: [],             // o servidor esvazia a cada passo e manda pra quem deve saber
    round: 0,
  }
}

const emit = (g, e) => { g.events.push(e) }

export function addPlayer(g, id, name, hero, bot = false) {
  if (g.players[id]) {
    const p = g.players[id]
    if (p.gone) return { ok: false, err: 'Game already started' }   // saiu no meio: só volta na próxima partida
    p.offAt = 0; p.name = name || p.name
    return { ok: true, back: true }
  }
  if (g.phase !== 'lobby') return { ok: false, err: 'Game already started' }
  if (g.order.length >= C.MAX_PLAYERS) return { ok: false, err: 'Room is full' }
  g.players[id] = {
    id, name: String(name || 'Player').slice(0, 16), hero: hero || 'pirb', bot,
    x: ALERT.x, y: ALERT.y, dir: 'down', mv: false,
    role: 'crew', alive: true, known: false, gone: false, offAt: 0,
    tasks: [], open: null, carry: false,
    killCd: 0, vent: null, ventAt: 0, buttons: C.BUTTONS,
    bud: 0, mt: 0, vote: null, tp: 0,   // tp: sobe toda vez que o servidor mexe no boneco (o navegador pula pra posição dele)
  }
  g.order.push(id)
  if (!g.host) g.host = id
  return { ok: true }
}

// troca de herói no lobby: cada herói só pode ter um dono (senão ninguém sabe quem é quem)
export function setHero(g, id, hero) {
  const p = g.players[id]
  if (!p || g.phase !== 'lobby') return false
  if (Object.values(g.players).some((o) => o.id !== id && o.hero === hero)) return false
  p.hero = hero
  return true
}

export function removePlayer(g, id) {
  const p = g.players[id]
  if (!p) return
  if (g.phase === 'lobby' || g.phase === 'over') {
    delete g.players[id]
    g.order = g.order.filter((o) => o !== id)
  } else {
    // no meio do jogo: vira fantasma sem corpo (ninguém acha) e sai de vez
    if (p.alive) { p.alive = false; p.known = true }
    p.gone = true
    p.open = null; p.vent = null
    for (const pn of g.sab?.panels || []) if (pn.holder === id) { pn.holder = null; pn.held = 0 }
    checkWin(g)
  }
  if (g.host === id) g.host = g.order.find((o) => g.players[o] && !g.players[o].gone && !g.players[o].bot) || g.order.find((o) => g.players[o] && !g.players[o].gone) || null
}

const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

function dealTasks(rng) {
  // "unidades": cada estação comum é uma; a caixa de dados (pegar + entregar) é uma unidade de 2 passos
  const units = STATIONS.filter((s) => s.type !== 'fetch' && s.type !== 'deliver').map((s) => [s.id])
  const fetch = STATIONS.find((s) => s.type === 'fetch'), deliver = STATIONS.find((s) => s.type === 'deliver')
  units.push([fetch.id, deliver.id])
  // nada de duas tarefas do mesmo tipo na mesma mão
  const seen = new Set(), out = []
  for (const u of shuffle(units, rng)) {
    const ty = stationById(u[0]).type
    if (seen.has(ty)) continue
    seen.add(ty); out.push(...u)
    if (seen.size >= C.TASK_UNITS) break
  }
  return out.map((st) => ({ st, done: false }))
}

export function canStart(g) {
  const n = g.order.length
  return g.phase === 'lobby' && n >= C.MIN_PLAYERS
}

export function startGame(g, opts = {}) {
  const ids = g.order.filter((id) => g.players[id])
  if (!opts.force && ids.length < C.MIN_PLAYERS) return false
  const rng = g.rng
  const marines = new Set(shuffle([...ids], rng).slice(0, marinesFor(ids.length)))
  g.taskTotal = 0; g.taskDone = 0
  ids.forEach((id, i) => {
    const p = g.players[id]
    const sp = spawnPoint(i, ids.length)
    Object.assign(p, {
      x: sp.x, y: sp.y, dir: 'down', mv: false,
      role: marines.has(id) ? 'marine' : 'crew', alive: true, known: false, gone: false,
      tasks: dealTasks(rng), open: null, carry: false,
      killCd: C.FIRST_KILL_CD, vent: null, buttons: C.BUTTONS, bud: 0, mt: g.t, vote: null,
    })
    p.tp++
    if (p.role === 'crew') g.taskTotal += p.tasks.length
  })
  g.phase = 'play'
  g.bodies = []; g.sab = null; g.sabCd = C.FIRST_SAB_CD; g.buttonCd = C.BUTTON_CD
  g.meeting = null; g.eject = null; g.winner = null; g.reason = null; g.pendingWin = null
  g.round++
  emit(g, { k: 'start' })
  return true
}

export function backToLobby(g) {
  if (g.phase !== 'over') return false
  for (const id of [...g.order]) if (g.players[id]?.gone) { delete g.players[id]; g.order = g.order.filter((o) => o !== id) }
  for (const p of Object.values(g.players)) Object.assign(p, { role: 'crew', alive: true, known: false, tasks: [], open: null, carry: false, vent: null, vote: null, x: ALERT.x, y: ALERT.y })
  g.phase = 'lobby'; g.bodies = []; g.sab = null; g.meeting = null; g.eject = null; g.winner = null; g.reason = null
  return true
}

// ---------- ações durante o jogo ----------

const playing = (g, p) => g.phase === 'play' && p && !p.gone

// o navegador manda a própria posição (~20x por segundo); o servidor confere velocidade e paredes
export function tryMove(g, id, x, y, dir, mv) {
  const p = g.players[id]
  if (!playing(g, p) || p.vent || p.open || !Number.isFinite(x) || !Number.isFinite(y)) { if (p) p.tp++; return false }
  const sp = p.alive ? C.SPEED : C.GHOST_SPEED
  p.bud = Math.min(sp * 0.6, p.bud + sp * 1.3 * Math.max(0, g.t - p.mt))
  p.mt = g.t
  const d = Math.hypot(x - p.x, y - p.y)
  if (d > p.bud + 0.12 || (p.alive ? !pathClear(p.x, p.y, x, y) : (x < 0 || y < 0 || x > W || y > H))) { p.tp++; return false }
  p.bud -= d
  p.x = x; p.y = y
  if (dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right') p.dir = dir
  p.mv = !!mv
  return true
}

// o Marine "desconecta" um herói: ele vira fantasma e fica o corpo offline no chão
export function kill(g, id, targetId) {
  const p = g.players[id], v = g.players[targetId]
  if (!playing(g, p) || !p.alive || p.role !== 'marine' || p.vent || p.killCd > 0) return false
  if (!v || !v.alive || v.gone || v.role === 'marine' || v.vent) return false
  if (dist(p, v) > C.KILL_RANGE) return false
  v.alive = false; v.open = null
  for (const pn of g.sab?.panels || []) if (pn.holder === v.id) { pn.holder = null; pn.held = 0 }
  g.bodies.push({ id: v.id, x: v.x, y: v.y })
  p.x = v.x; p.y = v.y; p.tp++   // o Marine pula em cima (como num bote)
  p.killCd = C.KILL_CD
  emit(g, { k: 'kill', by: id, victim: v.id, x: v.x, y: v.y })
  checkWin(g)
  return true
}

export function nearestBody(g, p, range = C.REPORT_RANGE) {
  let best = null, bd = range
  for (const b of g.bodies) { const d = dist(p, b); if (d <= bd && los(p.x, p.y, b.x, b.y)) { best = b; bd = d } }
  return best
}

export function report(g, id) {
  const p = g.players[id]
  if (!playing(g, p) || !p.alive || p.vent) return false
  const b = nearestBody(g, p)
  if (!b) return false
  startMeeting(g, id, b.id)
  return true
}

export function pressButton(g, id) {
  const p = g.players[id]
  if (!playing(g, p) || !p.alive || p.vent || p.buttons <= 0 || g.buttonCd > 0) return false
  if (g.sab?.kind === 'stale') return false   // na emergência não dá pra chamar reunião
  if (dist(p, ALERT) > C.BUTTON_RANGE) return false
  p.buttons--
  startMeeting(g, id, null)
  return true
}

// tarefas: abrir (perto da estação) e terminar (depois do tempo mínimo)
export function openTask(g, id, st) {
  const p = g.players[id]
  if (!playing(g, p) || p.vent) return false
  const t = p.tasks.find((k) => k.st === st && !k.done)
  const s = stationById(st)
  if (!t || !s || dist(p, s) > C.USE_RANGE) return false
  if (s.type === 'deliver' && !p.carry) return false
  p.open = { st, at: g.t }
  p.mv = false
  return true
}

export function closeTask(g, id) {
  const p = g.players[id]
  if (p) p.open = null
}

export function completeTask(g, id, st) {
  const p = g.players[id]
  if (!playing(g, p) || !p.open || p.open.st !== st) return false
  const s = stationById(st)
  const t = p.tasks.find((k) => k.st === st && !k.done)
  const openedAt = p.open.at
  p.open = null
  if (!t || !s || dist(p, s) > C.USE_RANGE + 0.3) return false
  if (g.t - openedAt < TASK_TYPES[s.type].min - 0.2) return false   // rápido demais: não vale
  if (p.role === 'marine') return true                               // Marine só finge
  t.done = true
  if (s.type === 'fetch') p.carry = true
  if (s.type === 'deliver') p.carry = false
  g.taskDone++
  emit(g, { k: 'task', id, st })
  checkWin(g)
  return true
}

// sabotagem (só Marines vivos, uma por vez, com recarga compartilhada)
export function sabotage(g, id, kind) {
  const p = g.players[id]
  if (!playing(g, p) || !p.alive || p.role !== 'marine' || g.sab || g.sabCd > 0) return false
  if (!FIX[kind]) return false
  g.sab = { kind, left: kind === 'stale' ? C.STALE : 0, panels: FIX[kind].map((f) => ({ ...f, holder: null, held: 0 })) }
  emit(g, { k: 'sab', kind })
  return true
}

// segurar o painel de conserto (on=true) / soltar (on=false)
export function holdFix(g, id, panelId, on) {
  const p = g.players[id]
  if (!playing(g, p) || !g.sab) return false
  const pn = g.sab.panels.find((x) => x.id === panelId)
  if (!pn) return false
  if (!on) { if (pn.holder === id) { pn.holder = null; pn.held = 0 } return true }
  if (!p.alive || p.vent || dist(p, pn) > C.USE_RANGE) return false
  if (pn.holder && pn.holder !== id) return false
  pn.holder = id
  return true
}

// dutos: entrar, pular pra um duto ligado, sair
export function vent(g, id, op, to) {
  const p = g.players[id]
  if (!playing(g, p) || !p.alive || p.role !== 'marine') return false
  if (g.t - p.ventAt < 0.5) return false
  if (op === 'in') {
    if (p.vent || p.open) return false
    const v = VENTS.find((o) => dist(p, o) <= C.USE_RANGE)
    if (!v) return false
    p.vent = v.id; p.x = v.x; p.y = v.y; p.mv = false
  } else if (op === 'to') {
    if (!p.vent || !ventLinks(p.vent).includes(to)) return false
    const v = ventById(to)
    p.vent = v.id; p.x = v.x; p.y = v.y
  } else if (op === 'out') {
    if (!p.vent) return false
    p.vent = null
    p.bud = 0; p.mt = g.t
  } else return false
  p.ventAt = g.t
  p.tp++
  emit(g, { k: 'vent', id, op })
  return true
}

// ---------- reunião e votação ----------

function startMeeting(g, by, bodyId) {
  g.phase = 'meeting'
  g.meeting = { by, body: bodyId, stage: 'discuss', until: g.t + C.DISCUSS, votes: {} }
  const ids = g.order.filter((id) => g.players[id])
  ids.forEach((id, i) => {
    const p = g.players[id]
    if (!p.alive) p.known = true          // na reunião todo mundo descobre quem já foi desconectado
    const sp = spawnPoint(i, ids.length)
    p.x = sp.x; p.y = sp.y; p.open = null; p.vent = null; p.mv = false; p.vote = null; p.tp++
  })
  g.bodies = []
  g.sab = null
  emit(g, { k: 'meeting', by, body: bodyId })
}

export function castVote(g, id, target) {
  const p = g.players[id]
  if (g.phase !== 'meeting' || g.meeting.stage !== 'vote' || !p || !p.alive || p.gone) return false
  if (g.meeting.votes[id] !== undefined) return false
  if (target !== 'skip') { const t = g.players[target]; if (!t || !t.alive || t.gone) return false }
  g.meeting.votes[id] = target
  emit(g, { k: 'voted', id })
  if (aliveIds(g).every((a) => g.meeting.votes[a] !== undefined)) endVote(g)
  return true
}

export const aliveIds = (g) => g.order.filter((id) => g.players[id] && g.players[id].alive && !g.players[id].gone)

function endVote(g) {
  const votes = { ...g.meeting.votes }
  const count = {}
  for (const id of aliveIds(g)) { const v = votes[id] ?? 'skip'; count[v] = (count[v] || 0) + 1 }
  let top = null, topN = 0, tie = false
  for (const [k, n] of Object.entries(count)) { if (n > topN) { top = k; topN = n; tie = false } else if (n === topN) tie = true }
  let out = null
  if (!tie && top && top !== 'skip') out = top
  const p = out ? g.players[out] : null
  if (p) { p.alive = false; p.known = true }
  g.phase = 'eject'
  g.eject = { id: out, marine: p ? p.role === 'marine' : false, votes, tie, skipped: !out && !tie, until: g.t + C.EJECT, left: marinesLeft(g) }
  g.meeting = null
  emit(g, { k: 'eject', id: out, marine: g.eject.marine })
  checkWin(g)
}

const marinesLeft = (g) => aliveIds(g).filter((id) => g.players[id].role === 'marine').length

function resumePlay(g) {
  const ids = g.order.filter((id) => g.players[id])
  for (const id of ids) {
    const p = g.players[id]
    p.bud = 0; p.mt = g.t
    if (p.role === 'marine') p.killCd = C.KILL_CD
  }
  g.phase = 'play'
  g.eject = null
  g.buttonCd = C.BUTTON_CD
  g.sabCd = Math.max(g.sabCd, 10)
  emit(g, { k: 'resume' })
}

// ---------- fim de jogo ----------

export function checkWin(g) {
  if (g.phase === 'over' || g.phase === 'lobby') return null
  const alive = aliveIds(g)
  const m = alive.filter((id) => g.players[id].role === 'marine').length
  const c = alive.length - m
  let w = null
  if (g.taskTotal > 0 && g.taskDone >= g.taskTotal) w = ['crew', 'data']
  else if (m === 0) w = ['crew', 'ejected']
  else if (m >= c) w = ['marine', 'outnumber']
  if (!w) return null
  // durante a tela de expulsão, espera ela acabar pra mostrar o resultado
  if (g.phase === 'eject') { g.pendingWin = w; return w }
  finish(g, w[0], w[1])
  return w
}

function finish(g, winner, reason) {
  g.phase = 'over'
  g.winner = winner
  g.reason = reason
  g.sab = null
  g.meeting = null
  emit(g, { k: 'over', winner, reason })
}

// ---------- passo do relógio (o servidor chama 60x por segundo, ou menos) ----------

export function step(g, dt) {
  g.t += dt
  // quem caiu da internet e não voltou a tempo sai do jogo
  for (const p of Object.values(g.players)) {
    if (p.offAt && !p.gone && g.phase !== 'lobby' && g.phase !== 'over' && g.t - p.offAt > C.OFFLINE_GRACE) removePlayer(g, p.id)
  }
  if (g.phase === 'play') {
    for (const p of Object.values(g.players)) if (p.role === 'marine' && p.alive && p.killCd > 0) p.killCd = Math.max(0, p.killCd - dt)
    if (g.buttonCd > 0) g.buttonCd = Math.max(0, g.buttonCd - dt)
    if (!g.sab && g.sabCd > 0) g.sabCd = Math.max(0, g.sabCd - dt)
    if (g.sab) {
      const s = g.sab
      for (const pn of s.panels) {
        const h = pn.holder && g.players[pn.holder]
        if (!h || !h.alive || h.gone || h.vent || dist(h, pn) > C.USE_RANGE + 0.3) { pn.holder = null; pn.held = 0 } else pn.held += dt
      }
      const need = s.kind === 'lights' ? C.LIGHTS_HOLD : C.STALE_HOLD
      if (s.panels.every((pn) => pn.held >= need)) {
        emit(g, { k: 'fixed', kind: s.kind })
        g.sab = null
        g.sabCd = C.SAB_CD
      } else if (s.kind === 'stale') {
        s.left -= dt
        if (s.left <= 0) finish(g, 'marine', 'stale')
      }
    }
  } else if (g.phase === 'meeting') {
    const m = g.meeting
    if (g.t >= m.until) {
      if (m.stage === 'discuss') { m.stage = 'vote'; m.until = g.t + C.VOTE; emit(g, { k: 'vote_open' }) } else endVote(g)
    }
  } else if (g.phase === 'eject') {
    if (g.t >= g.eject.until) {
      if (g.pendingWin) { const [w, r] = g.pendingWin; g.pendingWin = null; finish(g, w, r) } else resumePlay(g)
    }
  }
}

// ---------- o que cada jogador pode ver (o servidor manda só isso, pra ninguém trapacear) ----------

export function visionOf(g, p) {
  if (!p.alive) return 99
  if (p.role === 'marine') return C.VISION_MARINE
  return g.sab?.kind === 'lights' ? C.VISION_DARK : C.VISION
}

function sees(g, me, o) {
  if (o.id === me.id) return true
  if (o.gone) return false
  if (!me.alive) return true                    // fantasma vê tudo e todos
  if (!o.alive) return false                    // vivo não vê fantasma
  if (o.vent) return false
  const r = visionOf(g, me)
  return dist(me, o) <= r && los(me.x, me.y, o.x, o.y)
}

// lista pública da sala (lobby, reunião, fim). Papéis só aparecem no fim.
export function roster(g) {
  return g.order.filter((id) => g.players[id]).map((id) => {
    const p = g.players[id]
    const r = { id, name: p.name, hero: p.hero, bot: p.bot || undefined, host: g.host === id || undefined, dead: (p.known && !p.alive) || undefined, gone: p.gone || undefined, off: p.offAt ? true : undefined }
    if (g.phase === 'over') r.role = p.role
    return r
  })
}

const r2 = (v) => Math.round(v * 100) / 100

export function viewFor(g, id) {
  const me = g.players[id]
  if (!me) return null
  const v = { ph: g.phase, bar: g.taskTotal ? r2(g.taskDone / g.taskTotal) : 0 }
  v.me = {
    x: r2(me.x), y: r2(me.y), tp: me.tp, alive: me.alive, role: me.role,
    tasks: me.tasks.map((k) => [k.st, k.done ? 1 : 0]), carry: me.carry || undefined,
    open: me.open?.st, vent: me.vent || undefined, buttons: me.buttons,
  }
  if (me.role === 'marine') {
    v.me.killCd = Math.ceil(me.killCd)
    v.me.sabCd = Math.ceil(g.sabCd)
    v.me.mates = g.order.filter((o) => o !== id && g.players[o]?.role === 'marine')
    if (me.vent) v.me.links = ventLinks(me.vent)
  }
  v.buttonCd = Math.ceil(g.buttonCd)
  if (g.phase === 'play') {
    v.ps = []
    for (const oid of g.order) {
      const o = g.players[oid]
      if (!o || oid === id || !sees(g, me, o)) continue
      v.ps.push([oid, r2(o.x), r2(o.y), o.dir[0], o.mv ? 1 : 0, o.alive ? 0 : 1])
    }
    const r = visionOf(g, me)
    v.bd = g.bodies.filter((b) => !me.alive || (dist(me, b) <= r && los(me.x, me.y, b.x, b.y))).map((b) => [b.id, r2(b.x), r2(b.y)])
    if (g.sab) v.sab = { k: g.sab.kind, left: Math.ceil(g.sab.left), pn: g.sab.panels.map((p) => [p.id, p.holder ? 1 : 0]) }
  }
  if (g.phase === 'meeting') {
    const m = g.meeting
    v.mt = { by: m.by, body: m.body, stage: m.stage, left: Math.ceil(m.until - g.t), voted: Object.keys(m.votes), mine: m.votes[id] }
  }
  if (g.phase === 'eject') v.ej = { id: g.eject.id, marine: g.eject.marine, tie: g.eject.tie, skipped: g.eject.skipped, votes: g.eject.votes, left: g.eject.left }
  if (g.phase === 'over') v.over = { winner: g.winner, reason: g.reason }
  return v
}
