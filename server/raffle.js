// ROLETA semanal (supabase/049_raffle.sql): quem zerar as fases do modo da semana entra no sorteio.
// Contas = as mesmas do Gift Rush (nick + senha). Uma entrada por pessoa por evento.
//
// O servidor acompanha a corrida fase a fase com "carimbos" assinados (HMAC com XMAS_SECRET, sem guardar nada na memória):
//   GET  /raffle/info?mode=solo          -> { event, mode, levels, ends } (event = a lista/pool; ou { event: null } sem evento agora)
//   POST /raffle/start { token, mode }   -> { stamp }            (apertou pra começar a fase 1)
//   POST /raffle/stamp { token, stamp, level } -> { stamp }      (passou da fase `level`)
//                                        -> { entered, new, count, ms, best, rank } quando `level` é a última
// PLACAR (supabase/050_raffle_times.sql): toda corrida terminada também grava o tempo (melhor tempo por pessoa, por JOGO:
// o id do evento, ex. 'hell-xmas' e 'odyssey-xmas', não o pool). Vale mesmo pra quem já está no sorteio.
// Cada carimbo diz: evento, quantas fases já passou, quando. O próximo só sai se passou tempo de verdade jogando
// (MIN segundos por fase). Não dá pra pular fase (?level=3 não ganha carimbo) nem usar o carimbo de outra conta.
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto'

// eventos (horário UTC; domingo 21h de Brasília = segunda 00:00 UTC)
// pool: a LISTA do sorteio. Eventos com o mesmo pool caem na mesma lista (1 bilhete por pessoa, zerando qualquer um dos jogos).
// Semana 2 (Halls, 14/12): Inferno Run (Solo mundo 3) OU Pyth Odyssey 1-1 a 1-3, um sorteio só ('xmas-w2').
// min do Odyssey: a fase 1 tem ~172 casas; correndo no máximo (7,5 casas/s, 10,9 com as Lazer Boots) não dá em menos de ~19 s.
const EVENTS = [
  { id: 'solo-xmas', mode: 'solo', levels: 3, min: [15, 15, 20], starts: '2026-12-01T00:00:00Z', ends: '2026-12-14T00:00:00Z' },
  { id: 'hell-xmas', pool: 'xmas-w2', mode: 'solo-w3', levels: 3, min: [15, 15, 20], starts: '2026-12-14T00:00:00Z', ends: '2026-12-21T00:00:00Z' },
  { id: 'odyssey-xmas', pool: 'xmas-w2', mode: 'odyssey', levels: 3, min: [16, 16, 22], starts: '2026-12-14T00:00:00Z', ends: '2026-12-21T00:00:00Z' },
]
const poolOf = (ev) => ev.pool ?? ev.id
const MAX_RUN_MS = 12 * 3600 * 1000
const PER_MIN_IP = 60, PER_MIN_TOKEN = 30
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const eventNow = (mode, now = Date.now()) =>
  EVENTS.find((e) => e.mode === mode && now >= Date.parse(e.starts) && now < Date.parse(e.ends)) ?? null

export function startRaffle({ url, key, secret = process.env.XMAS_SECRET, log = console.log } = {}) {
  const state = { on: !!(url && key && secret), started: 0, stamps: 0, entered: 0, timed: 0, rejected: 0, lastError: null }
  const hits = new Map()
  function limited(k, max) {
    const minute = Math.floor(Date.now() / 60000)
    const h = hits.get(k)
    if (!h || h.minute !== minute) { hits.set(k, { minute, n: 1 }); if (hits.size > 20000) hits.clear(); return false }
    return ++h.n > max
  }
  const owner = (token) => createHash('sha256').update(token).digest('hex').slice(0, 12)
  const sign = (body) => createHmac('sha256', secret).update('raffle:' + body).digest('base64url')
  function issue(ev, lvl, t, t0, own) {
    const body = ['r1', ev, lvl, t, t0, own, randomBytes(6).toString('base64url')].join('.')
    return body + '.' + sign(body)
  }
  function read(stamp) {
    if (typeof stamp !== 'string' || stamp.length > 300) return null
    const i = stamp.lastIndexOf('.')
    const body = stamp.slice(0, i), sig = stamp.slice(i + 1)
    const want = Buffer.from(sign(body)), got = Buffer.from(sig)
    if (want.length !== got.length || !timingSafeEqual(want, got)) return null
    const [v, ev, lvl, t, t0, own] = body.split('.')
    if (v !== 'r1') return null
    return { ev, lvl: Number(lvl), t: Number(t), t0: Number(t0), own }
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0; const parts = []
      req.on('data', (c) => { size += c.length; if (size > 4096) { reject(new Error('too big')); req.destroy() } else parts.push(c) })
      req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')))
      req.on('error', reject)
    })
  }

  async function rpc(fn, args) {
    const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json', ...(key.startsWith('sb_') ? {} : { authorization: `Bearer ${key}` }) },
      body: JSON.stringify({ p_secret: secret, ...args }),
    })
    if (!res.ok) throw new Error(`Supabase ${res.status}`)
    return res.json()
  }
  const enter = (token, ev, secs) => rpc('raffle_enter', { p_token: token, p_event: ev, p_secs: secs })
  // placar: se falhar (ex.: o 050 ainda não rodou), o sorteio segue normal
  async function record(token, ev, ms) {
    try {
      const out = await rpc('raffle_time', { p_token: token, p_event: ev, p_ms: ms })
      if (out?.error) { state.lastError = 'time: ' + out.error; return {} }
      state.timed++
      return { ms: out.ms, best: out.best, rank: out.rank, record: out.record }
    } catch (e) { state.lastError = 'time: ' + String(e?.message || e); return {} }
  }

  async function post(path, req, ip) {
    if (!state.on) return [503, { error: 'The raffle is not set up yet' }]
    if (limited('ip:' + ip, PER_MIN_IP)) return [429, { error: 'Too many tries, wait a minute' }]
    let b
    try { b = JSON.parse(await readBody(req)) } catch { return [400, { error: 'Bad request' }] }
    const { token } = b || {}
    if (typeof token !== 'string' || !UUID.test(token)) return [401, { error: 'Sign in to enter the raffle' }]
    if (limited('tk:' + token, PER_MIN_TOKEN)) return [429, { error: 'Too many tries, wait a minute' }]
    const now = Date.now()

    if (path === '/raffle/start') {
      const ev = eventNow(String(b.mode || ''), now)
      if (!ev) return [409, { error: 'No raffle running right now' }]
      state.started++
      return [200, { stamp: issue(ev.id, 0, now, now, owner(token)), event: ev.id, levels: ev.levels, ends: ev.ends }]
    }

    // /raffle/stamp
    const s = read(b.stamp)
    const ev = s && EVENTS.find((e) => e.id === s.ev)
    const no = (why) => { state.rejected++; log(`[raffle] stamp refused: ${why}`); return [422, { error: 'This run could not be followed, so it does not count. Start a new run.' }] }
    if (!s || !ev) return no('bad stamp')
    if (s.own !== owner(token)) return no('other account')
    if (now >= Date.parse(ev.ends)) return [409, { error: 'This raffle is over' }]
    if (b.level !== s.lvl + 1 || s.lvl >= ev.levels) return no(`level ${b.level} after ${s.lvl}`)
    if (now - s.t0 > MAX_RUN_MS) return no('run too old')
    if (now - s.t < ev.min[s.lvl] * 1000) return no(`level ${b.level} in ${((now - s.t) / 1000).toFixed(1)} s`)
    state.stamps++
    if (b.level < ev.levels) return [200, { stamp: issue(ev.id, b.level, now, s.t0, s.own) }]
    try {
      const ms = now - s.t0
      const [out, time] = await Promise.all([enter(token, poolOf(ev), Math.round(ms / 1000)), record(token, ev.id, ms)])
      if (out?.error) return [out.error === 'not allowed' ? 503 : 400, { error: out.error === 'not allowed' ? 'The raffle is not set up yet' : out.error }]
      if (out.new) state.entered++
      return [200, { ...out, ms, ...time, game: ev.id }]
    } catch (e) {
      state.lastError = String(e?.message || e)
      return [502, { error: 'Could not reach the raffle, try again' }]
    }
  }

  function handle(req, res) {
    const u = new URL(req.url, 'http://x')
    if (!u.pathname.startsWith('/raffle/')) return false
    const headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' }
    const send = (code, body) => { res.writeHead(code, headers); res.end(JSON.stringify(body)) }
    if (req.method === 'OPTIONS') { res.writeHead(204, headers); res.end(); return true }
    if (u.pathname === '/raffle/info' && req.method === 'GET') {
      const ev = eventNow(u.searchParams.get('mode') || '')
      send(200, ev ? { event: poolOf(ev), mode: ev.mode, levels: ev.levels, ends: ev.ends, on: state.on } : { event: null })
      return true
    }
    if ((u.pathname !== '/raffle/start' && u.pathname !== '/raffle/stamp') || req.method !== 'POST') { send(404, { error: 'Not found' }); return true }
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
    post(u.pathname, req, ip).then(([code, body]) => send(code, body), (e) => { send(500, { error: 'Server error' }); log('[raffle]', e) })
    return true
  }

  return { state, handle }
}
