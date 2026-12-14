// Servidor de jogo do Pyth Bomb PVP: Node + WebSocket, "autoridade no servidor".
// O navegador só manda teclas; o servidor roda as regras (src/pvp/engine) 60 vezes por segundo
// e manda o estado da sala 20 vezes por segundo pra quem está jogando ou assistindo.
// Lobby, torneios e partidas ficam só na memória (se o servidor reiniciar, os torneios em andamento acabam).
//
// Rodar no computador:  node server/index.js   (porta 8787; o site em dev conecta em ws://localhost:8787)
// Variáveis (no painel do Railway): PORT (o Railway põe sozinho), SUPABASE_URL, SUPABASE_ANON_KEY,
//   ALLOWED_ORIGINS (opcional, sites que podem conectar, separados por vírgula).
import http from 'node:http'
import { randomInt } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { Tournament, cleanName, cleanHero } from './tournament.js'
import { verifyToken, authReady, supabaseConfig } from './auth.js'
import { startKeepAlive } from './keepalive.js'
import { startGameClock } from './gameClock.js'
import { issueResume, useResume } from './resume.js'
import { createEntropy } from './entropy.js'
import { startPokerDraws } from './pokerDraws.js'
import { startDashDraws } from './dashDraws.js'
import { startPolisPrices } from './polisPrices.js'
import { matchInit, matchSnap } from '../src/pvp/engine/snapshot.js'
import { STEP } from '../src/pvp/engine/constants.js'
import { createHq } from './hq.js'
import { startXmasEvent } from './xmasEvent.js'
import { startRaffle } from './raffle.js'

const PORT = Number(process.env.PORT) || 8787
const ON_RAILWAY = !!process.env.RAILWAY_ENVIRONMENT
const TEST_BOTS = process.env.ALLOW_TEST_BOTS ? process.env.ALLOW_TEST_BOTS === '1' : !ON_RAILWAY // botão "add test bot" só fora do Railway
const DEV_AUTH = process.env.PVP_DEV_AUTH === '1' && !ON_RAILWAY // só pra testes automáticos no computador
const MAX_TOURNAMENTS = 50
const SNAP_EVERY = 2     // a cada 2 passos (60/2 = 30 por segundo)
const SUMMARY_EVERY = 15 // resumo do torneio: até 4 por segundo (só quando muda)

const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://pythbomb.com,https://www.pythbomb.com').split(',').map((s) => s.trim()).filter(Boolean)
function originOk(origin) {
  if (!origin) return !ON_RAILWAY // sem Origin = não é navegador (teste local)
  if (ORIGINS.includes(origin)) return true
  try {
    const u = new URL(origin)
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname.endsWith('.vercel.app')
  } catch { return false }
}

const tournaments = new Map() // código -> Tournament
const entropy = createEntropy() // Pyth Entropy (desligado se não tiver PVP_WALLET_KEY; ver entropy.js)
const pokerDraws = startPokerDraws({ entropy }) // sorteios prontos pro Pyth Poker (ver pokerDraws.js)
// relógio das salas do Supabase (Hot Potato, Person, Song, Price, Poker): só no Railway, ou no computador com GAME_CLOCK=1
const gameClock = ON_RAILWAY || process.env.GAME_CLOCK === '1' ? startGameClock({ ...supabaseConfig }) : { state: { on: false, lastError: 'only on Railway' } }
const dashDraws = startDashDraws({ entropy }) // baús do Pyth Dash (ver dashDraws.js)
const xmasEvent = startXmasEvent({ ...supabaseConfig }) // ranking semanal do Gift Rush (ver xmasEvent.js)
const raffle = startRaffle({ ...supabaseConfig }) // roleta semanal: quem zera as fases do modo da semana (ver raffle.js)
// preços reais da Pyth pro Market do Pyth Polis, 1x por minuto (ver polisPrices.js): só no Railway, ou com POLIS_PRICES=1
const polisPrices = ON_RAILWAY || process.env.POLIS_PRICES === '1' ? startPolisPrices() : { state: { on: false, reason: 'only on Railway' } }
const userSocket = new Map()  // id do usuário -> socket (uma conexão por pessoa)
let now = 0                   // relógio do servidor (segundos de simulação)

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function newCode() {
  for (;;) {
    let c = ''
    for (let i = 0; i < 6; i++) c += CODE_CHARS[randomInt(0, CODE_CHARS.length)]
    if (!tournaments.has(c)) return c
  }
}

const send = (ws, obj) => { if (ws.readyState === 1) ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)) }
const fail = (ws, error) => send(ws, { t: 'error', error })
// PYTH HQ (jogo de dedução social): salas próprias, mensagens 'hq_*' (ver hq.js)
const hq = createHq({ send, fail, clients: () => wss.clients, testBots: TEST_BOTS })

function socketsOf(code) {
  const out = []
  for (const ws of wss.clients) if (ws.pv?.code === code) out.push(ws)
  return out
}

function attach(ws, t) {
  ws.pv.code = t.code
  ws.pv.initRoom = null
  ws.pv.watch = null
  t._last = null // manda o resumo de novo pra todo mundo
  send(ws, { t: 'chatlog', list: t.chat }) // as últimas mensagens do chat
}

// CHAT do torneio: passa pelo nosso servidor (não usa o Supabase). Texto curto, sem caracteres estranhos,
// no máximo uma mensagem a cada 0,8 s por pessoa; guarda só as últimas 60.
const CHAT_MAX = 140
function onChat(ws, t, text) {
  const p = t.players.get(ws.pv.user)
  if (!p || p.bot) return
  const body = String(text ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX)
  if (!body) return
  const nowMs = Date.now()
  if (nowMs - (ws.pv.lastChat ?? 0) < 800) return send(ws, { t: 'chaterr', error: 'Slow down a little 🙂' })
  ws.pv.lastChat = nowMs
  const m = { id: `${t.code}-${++t.chatSeq}`, player_id: p.id, nickname: p.name, body, at: nowMs }
  t.chat.push(m)
  if (t.chat.length > 60) t.chat.shift()
  const str = JSON.stringify({ t: 'chat', m })
  for (const s of socketsOf(t.code)) send(s, str)
}

async function onMessage(ws, msg) {
  const pv = ws.pv
  if (msg.t === 'hello') {
    // 1º o código de volta (não depende do Supabase); se não tiver ou venceu, o login do Supabase
    let id = useResume(msg.resume)
    if (!id) id = await verifyToken(msg.token)
    if (!id && DEV_AUTH && typeof msg.devId === 'string') id = 'dev-' + msg.devId.slice(0, 40)
    // código de volta velho (servidor reiniciou) e sem crachá: o site tenta de novo esperando o login do Supabase
    if (!id && typeof msg.resume === 'string' && !msg.token) return send(ws, { t: 'resume_bad' })
    if (!id) return fail(ws, authReady ? 'Login check failed. Reload the page.' : 'Server login is not configured')
    pv.user = id
    const old = userSocket.get(id)
    if (old && old !== ws) { send(old, { t: 'kicked' }); old.close() }
    userSocket.set(id, ws)
    send(ws, { t: 'hello', id, testBots: TEST_BOTS, resume: issueResume(id) })
    return
  }
  if (!pv.user) return fail(ws, 'Say hello first')
  if (typeof msg.t === 'string' && msg.t.startsWith('hq_')) return hq.handle(ws, msg)
  const t = pv.code ? tournaments.get(pv.code) : null

  switch (msg.t) {
    case 'create': {
      if (tournaments.size >= MAX_TOURNAMENTS) return fail(ws, 'Too many tournaments right now. Try again later.')
      if (t) t.leave(pv.user, now)
      const code = newCode()
      const nt = new Tournament(code, pv.user, now)
      nt.join(pv.user, { name: cleanName(msg.name) || 'Host', hero: cleanHero(msg.hero) }, now)
      tournaments.set(code, nt)
      attach(ws, nt)
      send(ws, { t: 'joined', code })
      // botão Practice: já começa sozinho contra 3 bots, sem Pyth Entropy (treino não precisa de sorteio na blockchain)
      if (msg.practice) { nt.setFill(pv.user, true); nt.cup = msg.practice === 'cup'; nt.start(pv.user, now, null) }
      return
    }
    case 'join': {
      const code = String(msg.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
      const jt = tournaments.get(code)
      if (!jt) return fail(ws, 'Tournament not found. Check the code.')
      if (t && t !== jt) t.leave(pv.user, now)
      const r = jt.join(pv.user, { name: msg.name, hero: msg.hero }, now)
      if (!r.ok) return fail(ws, r.error)
      attach(ws, jt)
      send(ws, { t: 'joined', code, spectator: !!r.spectator })
      return
    }
    case 'hero': if (t) t.setHero(pv.user, msg.hero); return
    case 'start': {
      if (!t) return
      const r = t.start(pv.user, now, entropy)
      if (!r.ok) fail(ws, r.error)
      return
    }
    case 'bot': if (t && TEST_BOTS && t.hostId === pv.user) t.addTestBot(now); return
    case 'fill': if (t) t.setFill(pv.user, msg.on); return
    case 'in': if (t) t.input(pv.user, msg); return
    case 'watch': pv.watch = typeof msg.room === 'string' ? msg.room : null; return
    case 'leave': {
      if (t) t.leave(pv.user, now)
      pv.code = null
      pv.initRoom = null
      send(ws, { t: 'left' })
      return
    }
    case 'ping': send(ws, { t: 'pong', at: msg.at }); return
    case 'chat': if (t) onChat(ws, t, msg.text); return
    default: return
  }
}

const server = http.createServer((req, res) => {
  if (dashDraws.handle(req, res)) return // /dash/run, /dash/chest, /dash/reveal (baús do Pyth Dash)
  if (xmasEvent.handle(req, res)) return // /xmas/submit (ranking semanal do Gift Rush)
  if (raffle.handle(req, res)) return // /raffle/* (roleta semanal)
  // página simples pra saber se o servidor está de pé (o Railway usa pra checar a saúde)
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' })
  const e = entropy.state
  const ent = !e.enabled ? 'off' : e.ready ? `on (${e.chain.name}, contract ${e.contract})` : e.error ? `error: ${e.error}` : 'starting'
  const pd = pokerDraws.state
  const poker = !pd.on ? `off (${pd.reason})` : pd.lastError ? `error: ${pd.lastError}` : `${pd.ready ?? '?'} ready, ${pd.made} made`
  const pp = polisPrices.state
  const polis = !pp.on ? `off (${pp.reason})` : pp.lastError ? `error: ${pp.lastError}` : `${pp.kinds} feeds, ${pp.updates} updates`
  const gc = gameClock.state
  const clock = gc.on ? `on (${gc.rooms} rooms playing)` : gc.missing ? 'waiting for supabase/046' : gc.lastError ? `error: ${gc.lastError}` : 'off'
  res.end(`Pyth Bomb PVP server ok · game clock ${clock} · ${tournaments.size} tournaments · ${hq.count()} hq rooms · ${wss.clients.size} connected · Entropy ${ent} · poker draws ${poker} · dash draws ${dashDraws.state.on ? `${dashDraws.state.ready} ready, ${dashDraws.state.made} made, ${dashDraws.state.runs} runs` : 'server only'} · polis prices ${polis} · gift rush ${xmasEvent.state.on ? `${xmasEvent.state.checked} runs checked` : 'off (no XMAS_SECRET)'} · raffle ${raffle.state.on ? `${raffle.state.entered} entered, ${raffle.state.stamps} stamps, ${raffle.state.timed} timed` : 'off'} · loop lag ${lagShown} ms\n`)
})

const wss = new WebSocketServer({
  server,
  maxPayload: 4096,
  verifyClient: ({ origin }) => originOk(origin),
})

wss.on('connection', (ws) => {
  ws.pv = { user: null, code: null, watch: null, initRoom: null, msgs: 0, second: 0 }
  ws.isAlive = true
  ws.on('pong', () => { ws.isAlive = true })
  ws.on('message', (data) => {
    // limite de mensagens por segundo (ninguém derruba o servidor apertando tecla)
    const sec = Math.floor(Date.now() / 1000)
    if (sec !== ws.pv.second) { ws.pv.second = sec; ws.pv.msgs = 0 }
    if (++ws.pv.msgs > 80) { if (ws.pv.msgs > 300) ws.close(); return }
    let msg
    try { msg = JSON.parse(data.toString()) } catch { return }
    if (!msg || typeof msg !== 'object') return
    onMessage(ws, msg).catch((e) => console.error('message error', e))
  })
  ws.on('close', () => {
    const { user, code } = ws.pv
    if (user && userSocket.get(user) === ws) {
      userSocket.delete(user)
      tournaments.get(code)?.setConnected(user, false, now)
      hq.onClose(ws)
    }
  })
})

// quem está conectado de novo (mesmo usuário em outra conexão) volta a "ligado" no torneio
function syncConnections(t) {
  for (const p of t.players.values()) {
    if (p.bot) continue
    const ws = userSocket.get(p.id)
    const on = !!ws && ws.pv.code === t.code
    if (on !== p.connected) t.setConnected(p.id, on, now)
  }
}

// a sala que esta conexão deve ver agora: a própria (jogando) ou a escolhida pra assistir
function roomFor(ws, t) {
  const me = t.players.get(ws.pv.user)
  if (me?.status === 'playing') {
    const r = t.rooms.get(me.roomId)
    if (r?.status === 'playing') return r
  }
  const w = ws.pv.watch && t.rooms.get(ws.pv.watch)
  return w && w.status === 'playing' ? w : null
}

// ---- o laço do jogo: passo fixo, igual em qualquer máquina
let stepCount = 0
let lagNow = 0, lagShown = 0, lagAt = performance.now()
let last = performance.now()
let acc = 0
setInterval(() => {
  const t0 = performance.now()
  // engasgo do servidor: quanto este laco atrasou alem dos 4 ms (o maior do ultimo segundo vai no medidor ?net=1)
  const late = t0 - last - 4
  if (late > lagNow) lagNow = late
  if (t0 - lagAt > 1000) { lagShown = Math.round(lagNow); lagNow = 0; lagAt = t0 }
  acc += Math.min(0.25, (t0 - last) / 1000)
  last = t0
  while (acc >= STEP) {
    acc -= STEP
    now += STEP
    stepCount++
    for (const t of tournaments.values()) t.tick(now)
    hq.tick(STEP, now)
    if (stepCount % SNAP_EVERY === 0) broadcastSnaps()
    if (stepCount % SUMMARY_EVERY === 0) broadcastSummaries()
  }
}, 4)

function broadcastSnaps() {
  for (const t of tournaments.values()) {
    if (t.status === 'lobby') continue
    const cache = new Map()
    for (const ws of socketsOf(t.code)) {
      const room = roomFor(ws, t)
      if (!room) {
        if (ws.pv.initRoom) { ws.pv.initRoom = null; send(ws, { t: 'noroom' }) }
        continue
      }
      if (ws.pv.initRoom !== room.id) {
        ws.pv.initRoom = room.id
        send(ws, { t: 'init', ...matchInit(room.match, room.id) })
      }
      if (!cache.has(room.id)) cache.set(room.id, JSON.stringify({ t: 'snap', room: room.id, lg: lagShown, ...matchSnap(room.match) }))
      send(ws, cache.get(room.id))
    }
    for (const room of t.rooms.values()) if (room.match) room.match.events = [] // os avisos já foram com o snap
  }
}

function broadcastSummaries() {
  for (const t of tournaments.values()) {
    syncConnections(t)
    const str = JSON.stringify({ t: 'tour', ...t.summary(now) })
    if (str === t._last) continue
    t._last = str
    for (const ws of socketsOf(t.code)) send(ws, str)
  }
}

// limpeza: conexões mortas e torneios velhos
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue }
    ws.isAlive = false
    ws.ping()
  }
  for (const [code, t] of tournaments) {
    const anyone = socketsOf(code).length > 0
    if (anyone) t.lastActive = now
    const idle = now - t.lastActive
    if ((t.status === 'done' && now - t.endedAt > 15 * 60) || idle > 10 * 60) tournaments.delete(code)
  }
  hq.cleanup(now)
}, 30_000)

if (ON_RAILWAY) startKeepAlive(supabaseConfig) // só no Railway (no computador não precisa)

server.listen(PORT, () => {
  console.log(`Pyth Bomb PVP server on port ${PORT} · login check ${authReady ? 'on' : 'OFF (no Supabase settings)'} · test bots ${TEST_BOTS ? 'on' : 'off'}`)
})
