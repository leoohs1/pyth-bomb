// Gift Rush · evento semanal (supabase/048_xmas_event.sql).
// POST /xmas/submit  { token, week, steps, inp, score, v }
//   O celular manda os COMANDOS da partida (não só a pontuação). O servidor refaz a partida inteira com a
//   cidade da semana (mesma semente pra todo mundo) e, se der exatamente a mesma pontuação, grava no ranking
//   com o segredo XMAS_SECRET (só o servidor tem). Responde a posição + top 5.
import { Worker } from 'node:worker_threads'
import { weekOf, RULES_V } from '../src/xmas/engine.js'

const DT = 1 / 120
const MAX_STEPS = 120 * 60 * 30       // 30 minutos de partida
const MAX_BODY = 4 * 1024 * 1024
const MAX_BUSY = 3                    // partidas sendo conferidas ao mesmo tempo
const PER_MIN_IP = 20, PER_MIN_TOKEN = 8
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function startXmasEvent({ url, key, secret = process.env.XMAS_SECRET, log = console.log } = {}) {
  const state = { on: !!(url && key && secret), checked: 0, rejected: 0, busy: 0, lastError: null }
  const hits = new Map() // 'ip:x' / 'tk:x' -> { minute, n }

  function limited(k, max) {
    const minute = Math.floor(Date.now() / 60000)
    const h = hits.get(k)
    if (!h || h.minute !== minute) { hits.set(k, { minute, n: 1 }); if (hits.size > 20000) hits.clear(); return false }
    return ++h.n > max
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0; const parts = []
      req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('too big')); req.destroy() } else parts.push(c) })
      req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')))
      req.on('error', reject)
    })
  }

  function check(week, inp, steps) {
    return new Promise((resolve) => {
      const w = new Worker(new URL('./xmasReplay.worker.js', import.meta.url), { workerData: { week, inp, steps, dt: DT } })
      const timer = setTimeout(() => { w.terminate(); resolve({ ok: false, error: 'timeout' }) }, 20000)
      w.once('message', (m) => { clearTimeout(timer); w.terminate(); resolve(m) })
      w.once('error', (e) => { clearTimeout(timer); resolve({ ok: false, error: String(e?.message || e) }) })
    })
  }

  async function record(token, week, r) {
    const res = await fetch(`${url}/rest/v1/rpc/xmas_record`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json', ...(key.startsWith('sb_') ? {} : { authorization: `Bearer ${key}` }) },
      body: JSON.stringify({ p_secret: secret, p_token: token, p_week: week, p_score: r.score, p_gifts: r.gifts, p_dist: r.dist, p_night: r.night }),
    })
    if (!res.ok) throw new Error(`Supabase ${res.status}`)
    return res.json()
  }

  async function submit(req, ip) {
    if (!state.on) return [503, { error: 'Ranking is not set up yet' }]
    if (limited('ip:' + ip, PER_MIN_IP)) return [429, { error: 'Too many runs, wait a minute' }]
    let b
    try { b = JSON.parse(await readBody(req)) } catch { return [400, { error: 'Bad request' }] }
    const { token, week, steps, inp, score, v } = b || {}
    if (v !== RULES_V) return [409, { error: 'The game was updated. Reload the page to play the new version.' }]
    if (typeof token !== 'string' || !UUID.test(token)) return [401, { error: 'Sign in to enter the ranking' }]
    if (limited('tk:' + token, PER_MIN_TOKEN)) return [429, { error: 'Too many runs, wait a minute' }]
    const now = weekOf(), prev = weekOf(Date.now() - 15 * 60000)
    if (week !== now && week !== prev) return [409, { error: "This week's event is over. Reload the page." }]
    if (!Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS) return [400, { error: 'Run too long' }]
    if (!Array.isArray(inp) || inp.length % 2 || inp.length > steps * 2 + 2 ||
        !inp.every((n) => Number.isInteger(n) && n >= 0 && n < 1e7)) return [400, { error: 'Bad run data' }]
    if (!Number.isInteger(score)) return [400, { error: 'Bad run data' }]
    if (state.busy >= MAX_BUSY) return [503, { error: 'Server busy, try again in a few seconds' }]
    state.busy++
    let r
    try { r = await check(week, inp, steps) } finally { state.busy-- }
    if (!r.ok || !r.over || r.ran !== steps || r.score !== score) {
      state.rejected++
      log(`[xmas] run rejected (${r.ok ? `claimed ${score}, replay ${r.score}, steps ${steps}/${r.ran}, over ${r.over}` : r.error})`)
      return [422, { error: 'This run could not be verified, so it was not ranked' }]
    }
    state.checked++
    try {
      const out = await record(token, week, r)
      if (out?.error) return [out.error === 'not allowed' ? 503 : 400, { error: out.error === 'not allowed' ? 'Ranking is not set up yet' : out.error }]
      return [200, out]
    } catch (e) {
      state.lastError = String(e?.message || e)
      return [502, { error: 'Could not reach the ranking, try again' }]
    }
  }

  function handle(req, res) {
    const u = new URL(req.url, 'http://x')
    if (u.pathname !== '/xmas/submit') return false
    const headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' }
    if (req.method === 'OPTIONS') { res.writeHead(204, headers); res.end(); return true }
    if (req.method !== 'POST') { res.writeHead(405, headers); res.end('{"error":"POST only"}'); return true }
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
    submit(req, ip).then(([code, body]) => { res.writeHead(code, headers); res.end(JSON.stringify(body)) },
      (e) => { res.writeHead(500, headers); res.end(JSON.stringify({ error: 'Server error' })); log('[xmas]', e) })
    return true
  }

  return { state, handle }
}
