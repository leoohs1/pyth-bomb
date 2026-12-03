// PYTH HQ no servidor: as salas do jogo de dedução social (heróis x Marines Vermelhos disfarçados).
// Usa as regras de src/hq/engine (as mesmas do navegador). Fica separado dos torneios do PVP:
// mensagens com t: 'hq_*', salas próprias (ws.pv.hq = código), tudo só na memória.
//
// Cada pessoa recebe ~20x por segundo SÓ o que o boneco dela enxerga (viewFor), pra ninguém trapacear
// olhando a rede: papel dos outros, quem está no duto e gente fora da visão não vão pro navegador.
import { randomInt } from 'node:crypto'
import {
  C, createGame, addPlayer, setHero, removePlayer, startGame, backToLobby, step, roster, viewFor,
  tryMove, kill, report, pressButton, openTask, closeTask, completeTask, sabotage, holdFix, vent, castVote,
} from '../src/hq/engine/rules.js'
import { botStep } from '../src/hq/engine/bots.js'
import { HEROES } from '../src/pvp/heroes.js'

const MAX_ROOMS = 30
const SNAP_EVERY = 3       // passos de 1/60 s → 20 retratos por segundo
const ROOM_EVERY = 15      // lista da sala: até 4x por segundo (só quando muda)
const CHAT_MAX = 140
const LOBBY_GRACE = 90     // no lobby, quem caiu tem 90 s pra voltar antes de sair da lista
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const HERO_IDS = HEROES.map((h) => h.id)

const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player'

export function createHq({ send, fail, clients, testBots }) {
  const rooms = new Map() // código -> { g, chat, chatSeq, last, lastActive }
  let steps = 0
  let clock = 0

  const socketsOf = (code) => { const out = []; for (const ws of clients()) if (ws.pv?.hq === code) out.push(ws); return out }
  const socketOf = (code, id) => { for (const ws of clients()) if (ws.pv?.hq === code && ws.pv.user === id) return ws; return null }

  function newCode() {
    for (;;) {
      let c = ''
      for (let i = 0; i < 6; i++) c += CODE_CHARS[randomInt(0, CODE_CHARS.length)]
      if (!rooms.has(c)) return c
    }
  }

  // herói livre (cada herói só pode ter um dono na sala)
  function freeHero(g, want) {
    const taken = new Set(Object.values(g.players).map((p) => p.hero))
    if (HERO_IDS.includes(want) && !taken.has(want)) return want
    return HERO_IDS.find((h) => !taken.has(h)) || HERO_IDS[0]
  }

  function sendRoom(r, force) {
    const g = r.g
    const str = JSON.stringify({ t: 'hq_room', code: g.code, phase: g.phase, host: g.host, players: roster(g), min: C.MIN_PLAYERS, testBots })
    if (!force && str === r.last) return
    r.last = str
    for (const ws of socketsOf(g.code)) send(ws, str)
  }

  // quem pode ler cada mensagem do chat: 'all' (todos) ou 'ghost' (só fantasmas)
  const canRead = (g, id, ch) => ch === 'all' || !g.players[id] || !g.players[id].alive || g.phase === 'over' || g.phase === 'lobby'

  function chatLog(r, id) {
    return r.chat.filter((m) => canRead(r.g, id, m.ch))
  }

  function onChat(ws, r, text) {
    const g = r.g
    const p = g.players[ws.pv.user]
    if (!p || p.bot) return
    const body = String(text ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX)
    if (!body) return
    // vivos só falam no lobby, na reunião e no fim; fantasmas falam entre si o tempo todo
    let ch = 'all'
    if (g.phase === 'play' || g.phase === 'meeting' || g.phase === 'eject') {
      if (!p.alive) ch = 'ghost'
      else if (g.phase !== 'meeting') return send(ws, { t: 'hq_chaterr', error: 'You can only talk during meetings' })
    }
    const nowMs = Date.now()
    if (nowMs - (ws.pv.lastChat ?? 0) < 800) return send(ws, { t: 'hq_chaterr', error: 'Slow down a little 🙂' })
    ws.pv.lastChat = nowMs
    const m = { id: `${g.code}-${++r.chatSeq}`, pid: p.id, name: p.name, hero: p.hero, body, ch, at: nowMs }
    r.chat.push(m)
    if (r.chat.length > 80) r.chat.shift()
    const str = JSON.stringify({ t: 'hq_chat', m })
    for (const s of socketsOf(g.code)) if (canRead(g, s.pv.user, ch)) send(s, str)
  }

  function enter(ws, r) {
    ws.pv.hq = r.g.code
    send(ws, { t: 'hq_joined', code: r.g.code, you: ws.pv.user })
    send(ws, { t: 'hq_chatlog', list: chatLog(r, ws.pv.user) })
    const p = r.g.players[ws.pv.user]
    if (p && r.g.phase !== 'lobby') send(ws, { t: 'hq_ev', e: startInfo(r.g, p) }) // voltou no meio do jogo: papel e tarefas de novo
    sendRoom(r, true)
  }

  function leaveRoom(ws) {
    const r = ws.pv.hq && rooms.get(ws.pv.hq)
    ws.pv.hq = null
    if (!r) return
    removePlayer(r.g, ws.pv.user)
    sendRoom(r)
  }

  const startInfo = (g, p) => ({
    k: 'start', role: p.role, tasks: p.tasks.map((t) => t.st),
    mates: p.role === 'marine' ? g.order.filter((o) => o !== p.id && g.players[o]?.role === 'marine') : [],
  })

  // avisos do motor → quem deve saber de cada um
  function deliverEvents(r) {
    const g = r.g
    if (!g.events.length) return
    const all = socketsOf(g.code)
    for (const e of g.events) {
      if (e.k === 'start') {
        for (const ws of all) { const p = g.players[ws.pv.user]; if (p) send(ws, { t: 'hq_ev', e: startInfo(g, p) }) }
      } else if (e.k === 'kill') {
        // o Marine sabe que deu certo; a vítima vê quem era de verdade (o Marine Vermelho por baixo da fantasia)
        const a = socketOf(g.code, e.by), v = socketOf(g.code, e.victim)
        if (a) send(a, { t: 'hq_ev', e: { k: 'kill', victim: e.victim } })
        if (v) send(v, { t: 'hq_ev', e: { k: 'killed', by: e.by } })
        // agora fantasma: recebe o chat dos fantasmas que já existia
        if (v) send(v, { t: 'hq_chatlog', list: chatLog(r, e.victim) })
      } else if (e.k === 'task' || e.k === 'vent' || e.k === 'voted') {
        // secreto ou já vai no retrato
      } else {
        const str = JSON.stringify({ t: 'hq_ev', e })
        for (const ws of all) send(ws, str)
      }
      if (e.k === 'meeting' || e.k === 'eject' || e.k === 'over' || e.k === 'start' || e.k === 'resume') sendRoom(r, true)
    }
    g.events.length = 0
  }

  function sendSnaps(r) {
    const g = r.g
    if (g.phase === 'lobby') return
    for (const ws of socketsOf(g.code)) {
      const v = viewFor(g, ws.pv.user)
      if (v) send(ws, { t: 'hq_s', ...v })
    }
  }

  function handle(ws, msg) {
    const pv = ws.pv
    const r = pv.hq ? rooms.get(pv.hq) : null
    const g = r?.g
    const me = pv.user
    switch (msg.t) {
      case 'hq_create': {
        if (rooms.size >= MAX_ROOMS) return fail(ws, 'Too many rooms right now. Try again later.')
        if (r) leaveRoom(ws)
        const code = newCode()
        const nr = { g: createGame(code), chat: [], chatSeq: 0, last: null, lastActive: clock }
        rooms.set(code, nr)
        addPlayer(nr.g, me, cleanName(msg.name), freeHero(nr.g, msg.hero))
        enter(ws, nr)
        return
      }
      case 'hq_join': {
        const code = String(msg.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
        const jr = rooms.get(code)
        if (!jr) return fail(ws, 'Room not found')
        if (r && r !== jr) leaveRoom(ws)
        const res = addPlayer(jr.g, me, cleanName(msg.name), jr.g.players[me]?.hero || freeHero(jr.g, msg.hero))
        if (!res.ok) return fail(ws, res.err)
        enter(ws, jr)
        return
      }
      case 'hq_leave': leaveRoom(ws); send(ws, { t: 'hq_left' }); return
      case 'hq_ping': send(ws, { t: 'hq_pong', at: msg.at }); return
    }
    if (!g || !g.players[me]) return
    switch (msg.t) {
      case 'hq_hero': if (HERO_IDS.includes(msg.hero) && setHero(g, me, msg.hero)) sendRoom(r); return
      case 'hq_name': if (g.phase === 'lobby') { g.players[me].name = cleanName(msg.name); sendRoom(r) } return
      case 'hq_start': {
        if (g.host !== me) return
        // com robôs de teste dá pra começar com menos gente
        if (!startGame(g, { force: testBots && g.order.length >= 2 })) return fail(ws, `Need at least ${C.MIN_PLAYERS} players`)
        return
      }
      case 'hq_bot': {
        if (!testBots || g.host !== me || g.phase !== 'lobby' || g.order.length >= C.MAX_PLAYERS) return
        const n = g.order.filter((id) => g.players[id].bot).length + 1
        addPlayer(g, `bot-${g.code}-${n}-${randomInt(1e6)}`, `Bot ${n}`, freeHero(g, null), true)
        sendRoom(r)
        return
      }
      case 'hq_kick': {
        if (g.host !== me || g.phase !== 'lobby' || msg.id === me) return
        const s = socketOf(g.code, msg.id)
        removePlayer(g, msg.id)
        if (s) { s.pv.hq = null; send(s, { t: 'hq_left', kicked: true }) }
        sendRoom(r)
        return
      }
      case 'hq_again': if (g.host === me && backToLobby(g)) sendRoom(r, true); return
      case 'hq_mv': tryMove(g, me, +msg.x, +msg.y, msg.d, msg.m); return
      case 'hq_kill': kill(g, me, msg.id); return
      case 'hq_report': report(g, me); return
      case 'hq_button': pressButton(g, me); return
      case 'hq_open': openTask(g, me, msg.st); return
      case 'hq_close': closeTask(g, me); return
      case 'hq_done': completeTask(g, me, msg.st); return
      case 'hq_sab': sabotage(g, me, msg.k); return
      case 'hq_fix': holdFix(g, me, msg.p, !!msg.on); return
      case 'hq_vent': vent(g, me, msg.op, msg.to); return
      case 'hq_vote': castVote(g, me, msg.id === 'skip' ? 'skip' : msg.id); return
      case 'hq_chat': onChat(ws, r, msg.text); return
      default: return
    }
  }

  // um passo de 1/60 s em todas as salas
  function tick(dt, now) {
    clock = now
    steps++
    for (const r of rooms.values()) {
      const g = r.g
      if (g.phase !== 'lobby') for (const id of g.order) if (g.players[id]?.bot) botStep(g, id, dt)
      step(g, dt)
      // lobby/fim: quem caiu e não voltou sai da lista
      if (g.phase === 'lobby' || g.phase === 'over') for (const p of Object.values(g.players)) if (p.offAt && g.t - p.offAt > LOBBY_GRACE) removePlayer(g, p.id)
      deliverEvents(r)
      if (steps % SNAP_EVERY === 0) sendSnaps(r)
      if (steps % ROOM_EVERY === 0) sendRoom(r)
    }
  }

  // conexão caiu: o jogador fica "offline" (tem um tempo pra voltar) — não sai na hora
  function onClose(ws) {
    const r = ws.pv.hq && rooms.get(ws.pv.hq)
    const p = r?.g.players[ws.pv.user]
    if (p) { p.offAt = r.g.t || 0.001; sendRoom(r) }
  }

  // a cada 30 s: apaga salas sem ninguém conectado há 10 min
  function cleanup(now) {
    for (const [code, r] of rooms) {
      if (socketsOf(code).length) r.lastActive = now
      if (now - r.lastActive > 10 * 60) rooms.delete(code)
    }
  }

  return { handle, tick, onClose, cleanup, count: () => rooms.size }
}
