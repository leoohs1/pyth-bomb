// Gift Rush · evento semanal: conta (nick + senha), ranking da semana e envio da partida pro servidor conferir.
// Banco: supabase/048_xmas_event.sql. Conferência: server/xmasEvent.js (refaz a partida e só então grava).
import { supabase } from '../supabaseClient.js'
import { PVP_URL } from '../pvp/net.js'
import { RULES_V } from './engine.js'

const ACCT_KEY = 'pb_xmas_acct'
const BASE = PVP_URL.replace(/^ws/, 'http')

export function getAcct() {
  try { const a = JSON.parse(localStorage.getItem(ACCT_KEY) || 'null'); return a?.token && a?.nick ? a : null } catch { return null }
}
function saveAcct(a) { try { a ? localStorage.setItem(ACCT_KEY, JSON.stringify(a)) : localStorage.removeItem(ACCT_KEY) } catch { /* sem localStorage */ } }

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(error.message?.includes('Could not find') ? 'Ranking is not set up yet' : 'Connection problem, try again')
  return data
}

export async function login(nick, pass) {
  const r = await rpc('xmas_login', { p_nick: nick, p_pass: pass })
  if (r?.error) throw new Error(r.error)
  const a = { nick: r.nick, token: r.token }
  saveAcct(a)
  return { ...a, created: r.created }
}

// confere se o login guardado ainda vale (null = saiu / expirou)
export async function checkAcct(a) {
  if (!a) return null
  try {
    const r = await rpc('xmas_me', { p_token: a.token })
    if (r?.error) { saveAcct(null); return null }
    if (r.nick !== a.nick) { a = { ...a, nick: r.nick }; saveAcct(a) }
    return a
  } catch { return a } // sem internet: mantém
}

export async function logout(a) {
  saveAcct(null)
  if (a?.token) try { await rpc('xmas_logout', { p_token: a.token }) } catch { /* tanto faz */ }
}

export async function board(week, a) {
  return rpc('xmas_board', { p_week: week, p_token: a?.token ?? null })
}

// manda a partida (comandos gravados) pro servidor conferir e gravar. Devolve o ranking ou { error }
export async function submitRun({ token, week, steps, inp, score }) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 30000)
  try {
    const res = await fetch(BASE + '/xmas/submit', {
      method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, week, steps, inp, score, v: RULES_V }),
    })
    const data = await res.json().catch(() => ({ error: `Server error (${res.status})` }))
    if (res.status === 401 || data?.error === 'Signed out. Sign in again.') saveAcct(null)
    return res.ok ? data : { error: data?.error || `Server error (${res.status})` }
  } catch {
    return { error: 'Could not reach the server. Check your internet.' }
  } finally { clearTimeout(t) }
}

// "2d 5h" / "5h 12m" / "12m" até a semana acabar
export function timeLeft(ms) {
  const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m % 60}m` : `${m % 60}m`
}
