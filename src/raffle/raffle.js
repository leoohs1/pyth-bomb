// ROLETA semanal no navegador: conversa com o servidor do jogo (server/raffle.js) e com o banco (supabase/049_raffle.sql).
// Conta = a mesma do Gift Rush (src/xmas/event.js: nick + senha).
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient.js'
import { PVP_URL } from '../pvp/net.js'
import { getAcct, checkAcct, login, logout } from '../xmas/event.js'

const BASE = PVP_URL.replace(/^ws/, 'http')

async function call(path, body, ms = 8000) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), ms)
  try {
    const res = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET', signal: ctl.signal,
      ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    })
    const data = await res.json().catch(() => ({}))
    return res.ok ? data : { error: data?.error || `Server error (${res.status})`, status: res.status }
  } catch {
    return { error: 'Could not reach the server', offline: true }
  } finally { clearTimeout(t) }
}

// PLACAR (supabase/050_raffle_times.sql): melhor tempo de cada um, por jogo ('hell-xmas', 'odyssey-xmas')
export async function board(game, token) {
  const { data, error } = await supabase.rpc('raffle_board', { p_event: game, p_token: token ?? null })
  return error ? null : data
}

// 83456 ms -> '1:23.4'
export function fmtTime(ms) {
  if (!(ms > 0)) return '–'
  const t = Math.floor(ms / 100), m = Math.floor(t / 600), sec = Math.floor((t % 600) / 10)
  return `${m}:${String(sec).padStart(2, '0')}.${t % 10}`
}

async function status(event, token) {
  const { data, error } = await supabase.rpc('raffle_status', { p_event: event, p_token: token ?? null })
  return error ? null : data
}

// Tudo da roleta pra um modo (ex.: 'solo'):
//  acct / signIn / signOut  — a conta (mesma do Gift Rush)
//  info                     — o evento da semana ({ event, levels, ends }) ou null se não tem roleta agora
//  st                       — { count, me } (quantos entraram, eu entrei?)
//  run                      — como está a corrida atual: 'off' (não vale: começou sem login), 'on' (valendo),
//                             'entered' (zerou e entrou), 'broken' (o servidor não conseguiu acompanhar)
//  last                     — o tempo da corrida que acabou de entrar ({ ms, best, rank, record }) pro placar
//  newRun(levelIndex)       — chamar quando uma corrida nova começa (só vale começando da fase 1)
//  cleared(level)           — chamar quando passa da fase `level` (1, 2, 3...)
export function useRaffle(mode) {
  const [acct, setAcct] = useState(getAcct)
  const [info, setInfo] = useState(null)
  const [st, setSt] = useState(null)
  const [run, setRun] = useState('off')
  const [note, setNote] = useState(null)
  const [last, setLast] = useState(null)
  const chain = useRef(null) // { lvl, stamp, wait } da corrida atual
  const acctRef = useRef(acct); acctRef.current = acct
  const infoRef = useRef(info); infoRef.current = info

  useEffect(() => { checkAcct(getAcct()).then(setAcct) }, [])
  useEffect(() => { call(`/raffle/info?mode=${mode}`).then((r) => setInfo(r?.event ? r : null)) }, [mode])
  const refresh = useCallback(() => {
    if (infoRef.current) status(infoRef.current.event, acctRef.current?.token).then((s) => s && setSt(s))
  }, [])
  useEffect(() => { refresh() }, [info, acct, refresh])

  const begin = useCallback(() => {
    const a = acctRef.current
    if (!a || !infoRef.current) { chain.current = null; setRun('off'); return }
    const c = { lvl: 0, stamp: null }
    c.wait = call('/raffle/start', { token: a.token, mode }).then((r) => {
      if (chain.current !== c) return
      if (r.stamp) c.stamp = r.stamp
      else { chain.current = null; setRun('broken'); setNote(r.error) }
    })
    chain.current = c
    setRun('on'); setNote(null); setLast(null)
  }, [mode])

  const newRun = useCallback((levelIndex) => {
    if (levelIndex === 0) begin()
    else { chain.current = null; setRun('off') }
  }, [begin])

  const cleared = useCallback(async (level) => {
    const c = chain.current
    if (!c || c.lvl !== level - 1) return
    await c.wait
    if (chain.current !== c || !c.stamp) return
    const a = acctRef.current
    if (!a) return
    let r
    for (let i = 0; i < 3; i++) {
      r = await call('/raffle/stamp', { token: a.token, stamp: c.stamp, level })
      if (!r.offline && r.status !== 429 && r.status !== 502) break
      await new Promise((ok) => setTimeout(ok, 2500))
    }
    if (chain.current !== c) return
    if (r.stamp) { c.stamp = r.stamp; c.lvl = level; c.wait = null; return }
    if (r.entered) { chain.current = null; setRun('entered'); setLast(r.ms ? { ms: r.ms, best: r.best, rank: r.rank, record: r.record } : null); setSt((s) => ({ ...(s || {}), count: r.count, me: true })); return }
    chain.current = null; setRun('broken'); setNote(r.error)
  }, [])

  const signIn = useCallback(async (nick, pass) => {
    const a = await login(nick, pass)
    setAcct({ nick: a.nick, token: a.token })
    return a
  }, [])
  const signOut = useCallback(() => { logout(acctRef.current); setAcct(null); chain.current = null; setRun('off') }, [])

  return { acct, info, st, run, note, last, newRun, cleared, begin, signIn, signOut, refresh }
}
