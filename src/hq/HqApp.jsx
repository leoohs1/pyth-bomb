// PYTH HQ (nome provisório) — jogo de dedução social online em /hq.
// Heróis da Pyth (com gorro de Natal) entregam dados na central; 1–2 Marines Vermelhos disfarçados de herói
// desconectam gente e sabotam. Reunião, conversa, votação. Servidor: server/hq.js (mesmo servidor do PVP).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, ensureSession } from '../supabaseClient'
import { loadNickname, saveNickname } from '../roomStorage'
import { connectPvp } from '../pvp/net.js'
import { HEROES } from '../pvp/heroes.js'
import { play, unlock, setSoundTheme, HQ_SOUNDS } from '../sound.js'
import { C, slide } from './engine/rules.js'
import { STATIONS, VENTS, FIX, ALERT, TASK_TYPES, roomAt, stationById, ventById } from './engine/map.js'
import { drawWorld, drawMinimap } from './render.js'
import { loadSprites, dirName, redMarine } from './sprites.js'
import { TaskGame } from './Tasks.jsx'
import './hq.css'

const QS = new URLSearchParams(window.location.search)
const ROOM_KEY = 'pb_hq_room'
const HERO_KEY = 'pb_hq_hero'
const TOUCH = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const heroImg = (id) => HEROES.find((h) => h.id === id)?.img || HEROES[0].img
const heroLabel = (id) => HEROES.find((h) => h.id === id)?.label || id
const loadStr = (k) => { try { return sessionStorage.getItem(k) || '' } catch { return '' } }
const saveStr = (k, v) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k) } catch { /* ok */ } }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

const REASONS = {
  data: 'All the data was delivered!',
  ejected: 'Every Red Marine was caught!',
  outnumber: 'The Red Marines took over the HQ.',
  stale: 'The prices went stale and the feed went down!',
}

// imagem do Marine Vermelho (pintada no canvas) como <img>
function RedMarine({ size = 96, className = '' }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let alive = true
    const tryIt = () => { const c = redMarine(); if (c) { if (alive) setSrc(c.toDataURL()) } else setTimeout(tryIt, 100) }
    tryIt()
    return () => { alive = false }
  }, [])
  return src ? <img src={src} alt="Red Marine" className={'hq-pix ' + className} style={{ height: size }} /> : <span style={{ display: 'inline-block', height: size }} />
}

function HeroPick({ value, onPick, taken = new Set() }) {
  return (
    <div className="hq-heroes">
      {HEROES.map((h) => (
        <button key={h.id} className={'hq-hero' + (value === h.id ? ' sel' : '')} disabled={taken.has(h.id) && value !== h.id} onClick={() => onPick(h.id)} title={h.label}>
          <img src={h.img} alt={h.label} className="hq-pix" />
          <span>{h.label}</span>
        </button>
      ))}
    </div>
  )
}

function ChatPanel({ chat, onSend, canTalk, placeholder, ghost }) {
  const [text, setText] = useState('')
  const box = useRef(null)
  useEffect(() => { box.current?.scrollTo(0, 1e6) }, [chat.length])
  const submit = (e) => { e.preventDefault(); if (!text.trim()) return; onSend(text); setText('') }
  return (
    <div className="hq-chat">
      <div className="hq-chat-list" ref={box}>
        {chat.length === 0 && <p className="hq-chat-empty">No messages yet.</p>}
        {chat.map((m) => (
          <p key={m.id} className={m.ch === 'ghost' ? 'ghost' : ''}>
            <img src={heroImg(m.hero)} alt="" className="hq-pix" /> <b>{m.ch === 'ghost' ? '👻 ' : ''}{m.name}:</b> {m.body}
          </p>
        ))}
      </div>
      <form onSubmit={submit} className="hq-chat-form">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={140} disabled={!canTalk} placeholder={canTalk ? (ghost ? 'Ghost chat (only ghosts read it)…' : placeholder || 'Say something…') : 'You can talk during meetings'} />
        <button disabled={!canTalk}>Send</button>
      </form>
    </div>
  )
}

// joystick analógico (celular): encostou na metade esquerda, arrasta pra andar em qualquer direção
function Stick({ out }) {
  const [st, setSt] = useState(null)
  const id = useRef(null)
  const R = 56
  const move = (e, o) => {
    const dx = e.clientX - o.ox, dy = e.clientY - o.oy
    const len = Math.hypot(dx, dy)
    const k = len > R ? R / len : 1
    setSt({ ...o, kx: o.ox + dx * k, ky: o.oy + dy * k })
    out.current = len < 10 ? { x: 0, y: 0 } : { x: (dx * k) / R, y: (dy * k) / R }
  }
  return (
    <div className="hq-stick-zone"
      onPointerDown={(e) => { if (id.current != null) return; id.current = e.pointerId; e.currentTarget.setPointerCapture?.(e.pointerId); const o = { ox: e.clientX, oy: e.clientY }; setSt({ ...o, kx: o.ox, ky: o.oy }) }}
      onPointerMove={(e) => { if (e.pointerId === id.current && st) move(e, st) }}
      onPointerUp={(e) => { if (e.pointerId !== id.current) return; id.current = null; setSt(null); out.current = { x: 0, y: 0 } }}
      onPointerCancel={() => { id.current = null; setSt(null); out.current = { x: 0, y: 0 } }}>
      {st && <>
        <div className="hq-stick-base" style={{ left: st.ox, top: st.oy }} />
        <div className="hq-stick-knob" style={{ left: st.kx, top: st.ky }} />
      </>}
    </div>
  )
}

// só no computador (npm run dev): /hq?sounds mostra um botão pra cada som do HQ, pra ouvir e aprovar
function SoundBoard() {
  useEffect(() => { setSoundTheme('hq'); return () => setSoundTheme(null) }, [])
  const label = { hq_role_crew: 'Start: you are a hero', hq_role_marine: 'Start: you are a Red Marine', hq_unplug: 'Marine unplugs someone', hq_unplugged: 'You got unplugged', hq_meeting: 'Alert button (meeting)', hq_report: 'Unplugged hero found', hq_vote_open: 'Voting opens', hq_vote_tick: 'Last 5 s of voting', hq_vote_cast: 'You voted', hq_eject: 'Someone is ejected', hq_eject_marine: '...and was a Marine', hq_eject_crew: '...and was a hero', hq_no_eject: 'Nobody ejected', hq_sab_lights: 'Sabotage: lights out', hq_alarm: 'Sabotage: stale prices alarm', hq_fixed: 'Sabotage fixed', hq_task: 'Task done', hq_vent: 'Duct', hq_win: 'Your side wins', hq_lose: 'Your side loses' }
  return (
    <div className="hq-page" style={{ display: "block", padding: 24, overflow: "auto", height: "100dvh" }}>
      <h2>PYTH HQ sounds</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10, maxWidth: 1000 }}>
        {HQ_SOUNDS.map((n) => <button key={n} className="hq-btn" onClick={() => { unlock(); play(n) }}>▶ {label[n] || n}</button>)}
      </div>
    </div>
  )
}

export default function HqApp() {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('sounds')) return <SoundBoard />
  return <HqGame />
}

function HqGame() {
  const [status, setStatus] = useState('connecting')
  const [hello, setHello] = useState(null)
  const [room, setRoom] = useState(null)
  const [code, setCode] = useState(null)
  const [info, setInfo] = useState(null)        // { role, tasks, mates } (do 'start')
  const [chat, setChat] = useState([])
  const [toast, setToast] = useState(null)
  const [flash, setFlash] = useState(null)      // tela rápida por cima: start / killed / meeting
  const [phaseSnap, setPhaseSnap] = useState(null) // retrato pras telas React (reunião, expulsão, fim), atualizado ~5x/s
  const [hud, setHud] = useState({})
  const [modal, setModal] = useState(null)      // tarefa aberta: { type, st?, panel?, at }
  const [sabMenu, setSabMenu] = useState(false)
  const [name, setName] = useState(() => loadNickname() ?? '')
  const [hero, setHero] = useState(() => { try { return localStorage.getItem(HERO_KEY) || 'pirb' } catch { return 'pirb' } })
  const [joinCode, setJoinCode] = useState(() => (QS.get('room') || '').toUpperCase())
  const [vote, setVote] = useState(null)

  const net = useRef(null)
  const snapRef = useRef(null)
  const want = useRef({ code: (QS.get('room') || loadStr(ROOM_KEY) || '').toUpperCase() || null })
  const L = useRef({ x: 0, y: 0, dir: 'down', mv: false, tp: -1, sent: 0, lastMv: false, others: new Map() })
  const keys = useRef(new Set())
  const stick = useRef({ x: 0, y: 0 })
  const modalRef = useRef(null)
  const infoRef = useRef(null)
  const rosterRef = useRef(new Map())
  const helloRef = useRef(null)
  const canvasRef = useRef(null)
  const miniRef = useRef(null)
  const hudRef = useRef('')
  modalRef.current = modal
  infoRef.current = info

  const send = useCallback((o) => net.current?.send(o), [])
  const showToast = useCallback((t) => { setToast(t); clearTimeout(showToast.tm); showToast.tm = setTimeout(() => setToast(null), 3500) }, [])

  useEffect(() => { loadSprites(); setSoundTheme('hq'); return () => setSoundTheme(null) }, [])
  // só no computador (teste): window.__hq pra dirigir o boneco pelo console
  useEffect(() => { if (import.meta.env.DEV) window.__hq = { L: L.current, snap: () => snapRef.current, send, keys: keys.current, act: (k, a) => doActionRef.current?.(k, a) } })
  useEffect(() => { rosterRef.current = new Map((room?.players || []).map((p) => [p.id, p])) }, [room])

  // conexão
  useEffect(() => {
    const c = connectPvp({
      getToken: async () => { await ensureSession(); const { data } = await supabase.auth.getSession(); return data.session?.access_token ?? null },
      onStatus: setStatus,
      onMessage: (m) => onMsg.current(m),
    })
    net.current = c
    return () => c.close()
  }, [])

  const onMsg = useRef(null)
  onMsg.current = (m) => {
    switch (m.t) {
      case 'hello':
        setHello(m); helloRef.current = m
        if (want.current.code) send({ t: 'hq_join', code: want.current.code, name: name || 'Player', hero })
        return
      case 'error':
        showToast(m.error)
        if (m.error === 'Room not found' || m.error === 'Game already started') { want.current.code = null; saveStr(ROOM_KEY, '') }
        return
      case 'kicked': showToast('You opened the game in another tab.'); return
      case 'hq_joined': {
        setCode(m.code); want.current.code = m.code; saveStr(ROOM_KEY, m.code)
        const u = new URL(window.location.href); u.searchParams.set('room', m.code); window.history.replaceState(null, '', u)
        return
      }
      case 'hq_left':
        if (m.kicked) showToast('The host removed you from the room.')
        resetHome()
        return
      case 'hq_room': setRoom(m); return
      case 'hq_chatlog': setChat(m.list || []); return
      case 'hq_chat': setChat((c) => [...c.slice(-79), m.m]); return
      case 'hq_chaterr': showToast(m.error); return
      case 'hq_s': {
        const prev = snapRef.current
        snapRef.current = m
        if (!prev || prev.ph !== m.ph) { setPhaseSnap(m); if (m.ph !== 'meeting') setVote(null) }
        return
      }
      case 'hq_ev': onEvent(m.e); return
      default:
    }
  }

  function resetHome() {
    setCode(null); setRoom(null); setInfo(null); setChat([]); setModal(null); setFlash(null)
    snapRef.current = null; setPhaseSnap(null)
    want.current.code = null; saveStr(ROOM_KEY, '')
    const u = new URL(window.location.href); u.searchParams.delete('room'); window.history.replaceState(null, '', u)
  }

  function onEvent(e) {
    switch (e.k) {
      case 'start':
        setInfo({ role: e.role, tasks: e.tasks, mates: e.mates || [] })
        L.current.tp = -1; L.current.others.clear()
        setModal(null)
        setFlash({ k: 'start', role: e.role, mates: e.mates || [], until: Date.now() + 3800 })
        play(e.role === 'marine' ? 'hq_role_marine' : 'hq_role_crew')
        return
      case 'killed':
        setModal(null)
        setFlash({ k: 'killed', by: e.by, until: Date.now() + 4200 })
        play('hq_unplugged')
        return
      case 'kill': play('hq_unplug'); return
      case 'meeting':
        setModal(null); setSabMenu(false)
        setFlash({ k: 'meeting', by: e.by, body: e.body, until: Date.now() + 2200 })
        play(e.body ? 'hq_report' : 'hq_meeting')
        return
      case 'vote_open': play('hq_vote_open'); return
      case 'eject':
        if (!e.id) { play('hq_no_eject'); return }
        play('hq_eject')
        setTimeout(() => play(e.marine ? 'hq_eject_marine' : 'hq_eject_crew'), 1500)
        return
      case 'over': play(e.winner === infoRef.current?.role ? 'hq_win' : 'hq_lose'); return
      case 'sab': play(e.kind === 'lights' ? 'hq_sab_lights' : 'hq_alarm'); return
      case 'fixed': play('hq_fixed'); if (modalRef.current?.panel) setModal(null); return
      default:
    }
  }

  // sabotagem dos preços: o alarme repete até alguém consertar (ou a partida sair do jogo)
  const staleOn = hud.sab?.k === 'stale' && hud.ph === 'play'
  useEffect(() => {
    if (!staleOn) return
    const t = setInterval(() => play('hq_alarm'), 1600)
    return () => clearInterval(t)
  }, [staleOn])
  // votação: tique a cada segundo nos últimos 5 s
  const voteLeft = phaseSnap?.mt?.stage === 'vote' ? phaseSnap.mt.left : null
  useEffect(() => { if (voteLeft != null && voteLeft <= 5 && voteLeft > 0) play('hq_vote_tick') }, [voteLeft])

  // apaga a tela rápida quando o tempo dela acaba
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), Math.max(0, flash.until - Date.now()))
    return () => clearTimeout(t)
  }, [flash])

  // atualiza o retrato das telas React (reunião/expulsão/fim) 5x por segundo
  useEffect(() => {
    const t = setInterval(() => { const s = snapRef.current; if (s && s.ph !== 'play') setPhaseSnap(s) }, 200)
    return () => clearInterval(t)
  }, [])

  // teclado
  useEffect(() => {
    const down = (e) => {
      if (e.target.tagName === 'INPUT') return
      const k = e.key.toLowerCase()
      keys.current.add(k)
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
      if (k === 'escape') closeModal()
      if (!e.repeat) {
        if (k === 'e' || k === ' ') doAction('use')
        if (k === 'r') doAction('report')
        if (k === 'q') doAction('kill')
        if (k === 'v') doAction('vent')
      }
    }
    const up = (e) => keys.current.delete(e.key.toLowerCase())
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  })

  const pushPos = () => { const l = L.current; send({ t: 'hq_mv', x: Math.round(l.x * 100) / 100, y: Math.round(l.y * 100) / 100, d: l.dir, m: 0 }); l.lastMv = false; l.sent = performance.now() }

  // o que os botões de ação podem fazer agora (calculado aqui e no laço)
  function actions() {
    const s = snapRef.current, inf = infoRef.current
    if (!s || !s.me || s.ph !== 'play' || !inf) return {}
    const me = s.me, l = L.current
    const pos = { x: l.x, y: l.y }
    const a = {}
    if (me.vent) { a.vent = { inside: true, links: me.links || [] }; return a }
    if (s.sab && me.alive) {
      const f = (FIX[s.sab.k] || []).find((p) => dist(pos, p) <= C.USE_RANGE - 0.1)
      if (f) a.use = { kind: 'fix', type: s.sab.k, panel: f.id, x: f.x, y: f.y }
    }
    if (!a.use) {
      const undone = new Set((me.tasks || []).filter(([, d]) => !d).map(([st]) => st))
      const st = STATIONS.find((o) => undone.has(o.id) && dist(pos, o) <= C.USE_RANGE - 0.1 && (o.type !== 'deliver' || me.carry || me.role === 'marine'))
      if (st) a.use = { kind: 'task', st: st.id, type: st.type, x: st.x, y: st.y }
    }
    if (!a.use && me.alive && dist(pos, ALERT) <= C.BUTTON_RANGE - 0.1) a.use = { kind: 'button', ok: me.buttons > 0 && !s.buttonCd && s.sab?.k !== 'stale', x: ALERT.x, y: ALERT.y, left: me.buttons, cd: s.buttonCd }
    if (me.alive && (s.bd || []).some(([, x, y]) => dist(pos, { x, y }) <= C.REPORT_RANGE - 0.1)) a.report = true
    if (me.role === 'marine' && me.alive) {
      let best = null, bd = C.KILL_RANGE - 0.1
      for (const [id, x, y, , , gh] of s.ps || []) {
        if (gh || inf.mates.includes(id)) continue
        const d = dist(pos, { x, y })
        if (d <= bd) { best = { id, x, y }; bd = d }
      }
      a.kill = { target: best, cd: me.killCd || 0 }
      const v = VENTS.find((o) => dist(pos, o) <= C.USE_RANGE - 0.1)
      if (v) a.vent = { inside: false, x: v.x, y: v.y }
      a.sabo = { cd: me.sabCd || 0, busy: !!s.sab }
    }
    return a
  }

  function doAction(kind, arg) {
    const s = snapRef.current
    if (!s || s.ph !== 'play' || modalRef.current) return
    const a = actions()
    if (kind === 'use' && a.use) {
      pushPos()
      if (a.use.kind === 'task') { send({ t: 'hq_open', st: a.use.st }); setModal({ type: a.use.type, st: a.use.st, at: performance.now() }) }
      else if (a.use.kind === 'fix') setModal({ type: a.use.type, panel: a.use.panel, at: performance.now() })
      else if (a.use.kind === 'button' && a.use.ok) send({ t: 'hq_button' })
    } else if (kind === 'report' && a.report) { pushPos(); send({ t: 'hq_report' }) }
    else if (kind === 'kill' && a.kill?.target && !a.kill.cd) { pushPos(); send({ t: 'hq_kill', id: a.kill.target.id }) }
    else if (kind === 'vent' && a.vent) {
      if (a.vent.inside) { if (arg) send({ t: 'hq_vent', op: 'to', to: arg }); else send({ t: 'hq_vent', op: 'out' }) } else { pushPos(); send({ t: 'hq_vent', op: 'in' }) }
      play('hq_vent')
    }
  }

  const doActionRef = useRef(null)
  doActionRef.current = doAction

  function closeModal() {
    const m = modalRef.current
    if (!m) return
    if (m.st) send({ t: 'hq_close' })
    if (m.panel) send({ t: 'hq_fix', p: m.panel, on: false })
    setModal(null)
  }

  // minijogo terminou: espera o tempo mínimo da tarefa (o servidor confere) e avisa
  const taskDone = useCallback(() => {
    const m = modalRef.current
    if (!m) return
    if (m.panel) { send({ t: 'hq_fix', p: m.panel, on: true }); return } // luzes: segura o painel até o servidor dar ok
    const min = (TASK_TYPES[stationById(m.st)?.type]?.min || 1) * 1000
    const wait = Math.max(0, min - (performance.now() - m.at) + 120)
    setTimeout(() => {
      send({ t: 'hq_done', st: m.st })
      if (infoRef.current?.role === 'crew') play('hq_task')
      setModal((cur) => (cur === m ? null : cur))
    }, wait)
  }, [send])

  // fecha o painel de conserto se a sabotagem acabou
  useEffect(() => {
    if (modal?.panel && !hud.sab) setModal(null)
  }, [hud.sab, modal])

  // ---------- o laço da tela do jogo ----------
  const inGame = !!code && room && room.phase !== 'lobby'
  useEffect(() => {
    if (!inGame) return
    const cv = canvasRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    let raf, last = performance.now(), hudAt = 0
    const loop = (now) => { raf = requestAnimationFrame(loop); frame(performance.now()) }
    // se o navegador parar de dar quadros (aba escondida, painel de teste), um relógio comum desenha
    const iv = setInterval(() => { if (performance.now() - last > 45) frame(performance.now()) }, 33)
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const s = snapRef.current
      const l = L.current
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const cw = cv.clientWidth, ch = cv.clientHeight
      if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!s || !s.me) { ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, cw, ch); return }
      const me = s.me
      if (me.tp !== l.tp) { l.tp = me.tp; l.x = me.x; l.y = me.y }
      // movimento previsto aqui mesmo (o servidor confere)
      let vx = 0, vy = 0
      const k = keys.current
      if (k.has('arrowleft') || k.has('a')) vx -= 1
      if (k.has('arrowright') || k.has('d')) vx += 1
      if (k.has('arrowup') || k.has('w')) vy -= 1
      if (k.has('arrowdown') || k.has('s')) vy += 1
      vx += stick.current.x; vy += stick.current.y
      const len = Math.hypot(vx, vy)
      const canMove = s.ph === 'play' && !modalRef.current && !me.vent
      let mv = false
      if (canMove && len > 0.15) {
        const sp = (me.alive ? C.SPEED : C.GHOST_SPEED) * Math.min(1, len) / len
        const n = slide(l.x, l.y, vx * sp * dt, vy * sp * dt, !me.alive)
        mv = n.x !== l.x || n.y !== l.y
        l.x = n.x; l.y = n.y
        l.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up')
      }
      l.mv = mv
      if (s.ph === 'play' && !me.vent && (mv || l.lastMv) && now - l.sent > 50) {
        send({ t: 'hq_mv', x: Math.round(l.x * 100) / 100, y: Math.round(l.y * 100) / 100, d: l.dir, m: mv ? 1 : 0 })
        l.sent = now; l.lastMv = mv
      }
      // os outros: vão deslizando até a posição que o servidor mandou
      const seen = new Set()
      const roster = rosterRef.current
      const inf = infoRef.current
      const others = []
      for (const [id, x, y, d, m, gh] of (s.ph === 'play' ? s.ps : []) || []) {
        seen.add(id)
        let o = l.others.get(id)
        if (!o || Math.hypot(o.x - x, o.y - y) > 3) { o = { x, y, phase: Math.random() * 3 }; l.others.set(id, o) }
        const kk = Math.min(1, dt * 14)
        o.x += (x - o.x) * kk; o.y += (y - o.y) * kk
        const r = roster.get(id)
        others.push({ id, x: o.x, y: o.y, dir: dirName(d), mv: !!m, ghost: !!gh, hero: r?.hero || 'pirb', name: r?.name || '', mate: inf?.mates?.includes(id), phase: o.phase })
      }
      for (const id of l.others.keys()) if (!seen.has(id)) l.others.delete(id)
      const myR = roster.get(helloRef.current?.id)
      const myTasks = new Set((me.tasks || []).filter(([, d]) => !d).map(([st]) => st))
      const a = actions()
      const hl = a.use ? { x: a.use.x, y: a.use.y } : a.kill?.target && !a.kill.cd ? { ...a.kill.target, color: '#ff4d5e' } : a.vent && !a.vent.inside ? { x: a.vent.x, y: a.vent.y, color: '#ff4d5e' } : null
      drawWorld(ctx, cw, ch, {
        t: now / 1000,
        cam: { x: l.x, y: l.y },
        me: { x: l.x, y: l.y, dir: l.dir, mv, hero: myR?.hero || 'pirb', name: myR?.name || '', ghost: !me.alive, show: !me.vent },
        others,
        bodies: (s.ph === 'play' ? s.bd || [] : []).map(([id, x, y]) => ({ x, y, hero: roster.get(id)?.hero || 'pirb' })),
        myTasks, carry: me.carry, role: me.role, sab: s.ph === 'play' ? s.sab : null,
        ghost: !me.alive,
        vision: !me.alive ? 99 : me.role === 'marine' ? C.VISION_MARINE : s.sab?.k === 'lights' ? C.VISION_DARK : C.VISION,
        highlight: s.ph === 'play' ? hl : null,
      })
      if (miniRef.current) {
        const mc = miniRef.current
        drawMinimap(mc.getContext('2d'), mc.width, mc.height, { myTasks, sab: s.sab, me: { x: l.x, y: l.y } })
      }
      if (now - hudAt > 100) {
        hudAt = now
        const next = { ...a, bar: s.bar, sab: s.sab, ph: s.ph, alive: me.alive, role: me.role, tasks: me.tasks, carry: me.carry, buttonCd: s.buttonCd, room: roomAt(l.x, l.y)?.name || '' }
        const str = JSON.stringify(next)
        if (str !== hudRef.current) { hudRef.current = str; setHud(next) }
      }
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); clearInterval(iv) }
  }, [inGame]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- telas ----------
  const myId = hello?.id
  const players = room?.players || []
  const isHost = room?.host === myId
  const taken = useMemo(() => new Set(players.filter((p) => p.id !== myId).map((p) => p.hero)), [players, myId])
  const meR = players.find((p) => p.id === myId)
  const pName = (id) => players.find((p) => p.id === id)?.name || 'Someone'
  const pHero = (id) => players.find((p) => p.id === id)?.hero || 'pirb'

  const create = () => { unlock(); const nm = name.trim() || 'Player'; saveNickname(nm); send({ t: 'hq_create', name: nm, hero }) }
  const join = () => { unlock(); const nm = name.trim() || 'Player'; saveNickname(nm); const c = joinCode.trim().toUpperCase(); if (c.length !== 6) return showToast('Room codes have 6 letters'); want.current.code = c; send({ t: 'hq_join', code: c, name: nm, hero }) }
  const pickHero = (h) => { setHero(h); try { localStorage.setItem(HERO_KEY, h) } catch { /* ok */ } if (code) send({ t: 'hq_hero', hero: h }) }
  const leave = () => { send({ t: 'hq_leave' }); resetHome() }

  const conn = status !== 'open' && <div className="hq-conn">{status === 'closed' ? 'Disconnected (opened in another tab?)' : 'Connecting to the HQ server…'}</div>
  const toastEl = toast && <div className="hq-toast">{toast}</div>

  // HOME
  if (!code || !room) {
    return (
      <div className="hq-page">
        {conn}{toastEl}
        <div className="hq-card hq-home">
          <h1 className="hq-title">PYTH <span>HQ</span></h1>
          <p className="hq-sub">The heroes deliver data at Pyth HQ. But some <b className="red">Red Marines</b> sneaked in dressed as heroes, and they are unplugging everyone. Do your tasks, talk, vote, and find them!</p>
          <label className="hq-label">Your name</label>
          <input className="hq-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Nickname" />
          <label className="hq-label">Your hero</label>
          <HeroPick value={hero} onPick={pickHero} />
          <div className="hq-row">
            <button className="hq-btn primary" disabled={!hello} onClick={create}>Create room</button>
          </div>
          <div className="hq-row">
            <input className="hq-input code" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ROOM CODE" />
            <button className="hq-btn" disabled={!hello} onClick={join}>Join</button>
          </div>
          <a className="hq-back" href="/">← Back to modes</a>
        </div>
      </div>
    )
  }

  // LOBBY
  if (room.phase === 'lobby') {
    const link = `${window.location.origin}/hq?room=${code}`
    const enough = players.length >= room.min
    return (
      <div className="hq-page">
        {conn}{toastEl}
        <div className="hq-card hq-lobby">
          <div className="hq-lobby-top">
            <div>
              <p className="hq-label">Room code</p>
              <p className="hq-code-big">{code}</p>
            </div>
            <button className="hq-btn small" onClick={() => { navigator.clipboard?.writeText(link); showToast('Invite link copied!') }}>Copy invite link</button>
          </div>
          <p className="hq-label">Players ({players.length}/{C.MAX_PLAYERS})</p>
          <div className="hq-players">
            {players.map((p) => (
              <div key={p.id} className={'hq-player' + (p.id === myId ? ' me' : '') + (p.off ? ' off' : '')}>
                <img src={heroImg(p.hero)} alt="" className="hq-pix" />
                <span>{p.name}{p.host ? ' 👑' : ''}{p.bot ? ' 🤖' : ''}</span>
                {isHost && p.id !== myId && <button className="hq-x" onClick={() => send({ t: 'hq_kick', id: p.id })} title="Remove">×</button>}
              </div>
            ))}
          </div>
          <p className="hq-label">Pick your hero</p>
          <HeroPick value={meR?.hero} onPick={pickHero} taken={taken} />
          <div className="hq-row">
            {isHost
              ? <button className="hq-btn primary" disabled={!enough && !room.testBots} onClick={() => send({ t: 'hq_start' })}>{enough ? 'Start game' : `Need ${room.min} players`}</button>
              : <p className="hq-wait">Waiting for the host to start…</p>}
            {isHost && room.testBots && <button className="hq-btn small" onClick={() => send({ t: 'hq_bot' })}>+ Test bot</button>}
            <button className="hq-btn small ghost" onClick={leave}>Leave</button>
          </div>
          <p className="hq-rules">{players.length >= 7 ? '2 Red Marines' : '1 Red Marine'} will hide among you. Heroes win by filling the data bar or voting out every Red Marine.</p>
        </div>
        <div className="hq-card hq-side">
          <ChatPanel chat={chat} onSend={(text) => send({ t: 'hq_chat', text })} canTalk />
        </div>
      </div>
    )
  }

  // JOGO (play / meeting / eject / over)
  const ps = phaseSnap
  const ph = room.phase
  const alive = hud.alive ?? true
  const role = info?.role
  const taskList = (hud.tasks || []).map(([st, d]) => { const s = stationById(st); return { st, done: !!d, label: `${roomAt(s.x, s.y)?.name}: ${TASK_TYPES[s.type].name}`, locked: s.type === 'deliver' && !hud.carry && !d } })
  const sabInfo = hud.sab && (hud.sab.k === 'lights'
    ? { t: 'LIGHTS OUT!', d: 'Fix the switches in the Cable Hub.' }
    : { t: `STALE PRICES! ${hud.sab.left}s`, d: 'Hold both refresh panels (Price Lab + Publisher Gate) at the same time!' })

  return (
    <div className="hq-game">
      {conn}{toastEl}
      <canvas ref={canvasRef} className="hq-canvas" />
      {ph === 'play' && (
        <>
          <div className="hq-top">
            <div className="hq-bar"><span>DATA DELIVERED</span><div><i style={{ width: `${Math.round((hud.bar || 0) * 100)}%` }} /></div></div>
            {sabInfo && <div className="hq-sab"><b>{sabInfo.t}</b> {sabInfo.d}</div>}
          </div>
          <div className="hq-tasks">
            <p className={role === 'marine' ? 'red' : ''}>{role === 'marine' ? 'RED MARINE · fake tasks (blend in)' : alive ? 'Your tasks' : '👻 Ghost · keep doing your tasks'}</p>
            {taskList.map((t) => <p key={t.st} className={t.done ? 'done' : t.locked ? 'locked' : ''}>{t.done ? '✔' : '•'} {t.label}</p>)}
            {role === 'marine' && info?.mates?.length > 0 && <p className="red small">Partner: {info.mates.map(pName).join(', ')}</p>}
            <p className="small dim">📍 {hud.room || 'Hallway'}</p>
          </div>
          <canvas ref={miniRef} width={184} height={120} className="hq-mini" />
          {TOUCH && <Stick out={stick} />}
          <div className="hq-actions">
            {hud.vent?.inside ? (
              <>
                {hud.vent.links.map((v) => <button key={v} className="hq-act red" onClick={() => doAction('vent', v)}>→ {roomAt(ventById(v).x, ventById(v).y)?.name || 'Duct'}</button>)}
                <button className="hq-act" onClick={() => doAction('vent')}>Exit duct</button>
              </>
            ) : (
              <>
                {role === 'marine' && alive && <button className="hq-act red" disabled={!hud.sabo || hud.sabo.cd > 0 || hud.sabo.busy} onClick={() => setSabMenu((v) => !v)}>Sabotage{hud.sabo?.cd > 0 ? ` ${hud.sabo.cd}` : ''}</button>}
                {hud.vent && <button className="hq-act red" onClick={() => doAction('vent')}>Duct (V)</button>}
                {role === 'marine' && alive && <button className="hq-act red big" disabled={!hud.kill?.target || hud.kill.cd > 0} onClick={() => doAction('kill')}>{hud.kill?.cd > 0 ? `Unplug ${hud.kill.cd}` : 'Unplug (Q)'}</button>}
                <button className="hq-act yellow big" disabled={!hud.report} onClick={() => doAction('report')}>Report (R)</button>
                <button className="hq-act big" disabled={!hud.use || (hud.use.kind === 'button' && !hud.use.ok)} onClick={() => doAction('use')}>
                  {hud.use?.kind === 'button' ? (hud.use.cd > 0 ? `Alert ${hud.use.cd}` : hud.use.left > 0 ? 'Alert!' : 'No alerts') : hud.use?.kind === 'fix' ? 'Fix' : 'Use (E)'}
                </button>
              </>
            )}
          </div>
          {sabMenu && (
            <div className="hq-sabmenu">
              <button onClick={() => { send({ t: 'hq_sab', k: 'lights' }); setSabMenu(false) }}>💡 Lights out</button>
              <button onClick={() => { send({ t: 'hq_sab', k: 'stale' }); setSabMenu(false) }}>⚠️ Stale prices (critical)</button>
              <button onClick={() => setSabMenu(false)}>Cancel</button>
            </div>
          )}
          {modal && (
            <div className="hq-modal-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) closeModal() }}>
              <div className="hq-modal">
                <div className="hq-modal-head">
                  <b>{modal.panel ? (modal.type === 'lights' ? 'Fix the lights' : 'Refresh the price feed') : TASK_TYPES[stationById(modal.st)?.type]?.name}</b>
                  <button className="hq-x" onClick={closeModal}>×</button>
                </div>
                <TaskGame type={modal.type} onDone={taskDone} panel={modal.panel}
                  others={(hud.sab?.pn || []).some(([id, h]) => id !== modal.panel && h)}
                  onHold={(on) => send({ t: 'hq_fix', p: modal.panel, on })} />
              </div>
            </div>
          )}
          <div className="hq-corner">
            <button className="hq-btn small ghost" onClick={() => { if (confirm('Leave the game?')) leave() }}>Leave</button>
          </div>
        </>
      )}

      {ph === 'meeting' && ps?.mt && (
        <div className="hq-overlay">
          <div className="hq-card hq-meeting">
            <h2>{ps.mt.body ? <>Offline hero found: <span>{pName(ps.mt.body)}</span></> : <>Emergency meeting</>}</h2>
            <p className="hq-dim">Called by {pName(ps.mt.by)} · {ps.mt.stage === 'discuss' ? `Voting opens in ${ps.mt.left}s` : `Vote! ${ps.mt.left}s left`}</p>
            <div className="hq-vote-grid">
              {players.filter((p) => !p.gone).map((p) => {
                const canPick = ps.mt.stage === 'vote' && alive && ps.mt.mine === undefined && !p.dead
                return (
                  <button key={p.id} className={'hq-vote' + (p.dead ? ' dead' : '') + (vote === p.id ? ' sel' : '') + (p.id === myId ? ' me' : '')} disabled={!canPick} onClick={() => setVote(p.id)}>
                    <img src={heroImg(p.hero)} alt="" className="hq-pix" />
                    <span>{p.name}</span>
                    {ps.mt.voted.includes(p.id) && <i className="hq-voted">VOTED</i>}
                    {p.dead && <i className="hq-dead">OFFLINE</i>}
                    {info?.mates?.includes(p.id) && <i className="hq-mate">MARINE</i>}
                  </button>
                )
              })}
            </div>
            {alive && ps.mt.stage === 'vote' && ps.mt.mine === undefined && (
              <div className="hq-row">
                <button className="hq-btn primary" disabled={!vote} onClick={() => { send({ t: 'hq_vote', id: vote }); play('hq_vote_cast') }}>Vote {vote ? pName(vote) : ''}</button>
                <button className="hq-btn" onClick={() => { send({ t: 'hq_vote', id: 'skip' }); play('hq_vote_cast') }}>Skip vote</button>
              </div>
            )}
            {ps.mt.mine !== undefined && <p className="hq-dim">You voted {ps.mt.mine === 'skip' ? 'to skip' : `for ${pName(ps.mt.mine)}`}.</p>}
            {!alive && <p className="hq-dim">👻 You are offline: you can't vote, but you can chat with other ghosts.</p>}
          </div>
          <div className="hq-card hq-side">
            <ChatPanel chat={chat} onSend={(text) => send({ t: 'hq_chat', text })} canTalk ghost={!alive} />
          </div>
        </div>
      )}

      {ph === 'eject' && ps?.ej && (
        <div className="hq-overlay stream">
          <div className="hq-eject">
            {ps.ej.id ? (
              <>
                <div className="hq-eject-fly">
                  <img src={heroImg(pHero(ps.ej.id))} alt="" className="hq-pix" style={{ height: 110 }} />
                  {ps.ej.marine && <RedMarine size={110} className="hq-reveal" />}
                </div>
                <h2>{ps.ej.marine ? <><span className="red">{pName(ps.ej.id)}</span> was a Red Marine!</> : <>{pName(ps.ej.id)} was not a Red Marine.</>}</h2>
              </>
            ) : <h2>No one was unplugged. {ps.ej.tie ? '(Tie)' : '(Skipped)'}</h2>}
            <p className="hq-dim">{ps.ej.left} Red Marine{ps.ej.left === 1 ? '' : 's'} remain{ps.ej.left === 1 ? 's' : ''}.</p>
            <div className="hq-votes-list">
              {Object.entries(ps.ej.votes || {}).map(([a, b]) => <span key={a}>{pName(a)} → {b === 'skip' ? 'skip' : pName(b)}</span>)}
            </div>
          </div>
        </div>
      )}

      {ph === 'over' && (
        <div className="hq-overlay">
          <div className="hq-card hq-over">
            <h1 className={ps?.over?.winner === 'marine' ? 'red' : 'blue'}>{ps?.over?.winner === 'marine' ? 'RED MARINES WIN' : 'HEROES WIN'}</h1>
            <p>{REASONS[ps?.over?.reason] || ''}</p>
            <p className="hq-label">The Red Marines were</p>
            <div className="hq-marines">
              {players.filter((p) => p.role === 'marine').map((p) => (
                <div key={p.id} className="hq-marine">
                  <div><img src={heroImg(p.hero)} alt="" className="hq-pix" style={{ height: 70 }} /><RedMarine size={70} /></div>
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
            <p className={'hq-you ' + (ps?.over?.winner === role ? 'win' : 'lose')}>{ps?.over?.winner === role ? 'You won! 🎉' : 'You lost this one.'}</p>
            <div className="hq-row">
              {isHost ? <button className="hq-btn primary" onClick={() => send({ t: 'hq_again' })}>Back to lobby</button> : <p className="hq-wait">Waiting for the host…</p>}
              <button className="hq-btn small ghost" onClick={leave}>Leave</button>
            </div>
          </div>
          <div className="hq-card hq-side">
            <ChatPanel chat={chat} onSend={(text) => send({ t: 'hq_chat', text })} canTalk />
          </div>
        </div>
      )}

      {flash?.k === 'start' && (
        <div className="hq-flash">
          {flash.role === 'marine' ? (
            <>
              <RedMarine size={150} />
              <h1 className="red">You are a RED MARINE</h1>
              <p>Unplug the heroes. Don't get caught.</p>
              {flash.mates.length > 0 && <p className="red">Your partner: {flash.mates.map(pName).join(', ')}</p>}
            </>
          ) : (
            <>
              <img src={heroImg(meR?.hero)} alt="" className="hq-pix" style={{ height: 150 }} />
              <h1 className="blue">You are a HERO</h1>
              <p>Deliver the data. {players.length >= 7 ? '2 Red Marines are' : '1 Red Marine is'} hiding in the HQ.</p>
            </>
          )}
        </div>
      )}
      {flash?.k === 'killed' && (
        <div className="hq-flash red-bg">
          <div className="hq-killed">
            <img src={heroImg(pHero(flash.by))} alt="" className="hq-pix hq-unmask" style={{ height: 130 }} />
            <RedMarine size={150} className="hq-reveal" />
          </div>
          <h1>You were unplugged!</h1>
          <p><b>{pName(flash.by)}</b> was a Red Marine in disguise.</p>
          <p className="hq-dim">You are an offline ghost now: keep finishing your tasks to help the heroes.</p>
        </div>
      )}
      {flash?.k === 'meeting' && (
        <div className="hq-flash meeting">
          <h1>{flash.body ? 'OFFLINE HERO REPORTED!' : 'EMERGENCY MEETING!'}</h1>
          {flash.body && <img src={heroImg(pHero(flash.body))} alt="" className="hq-pix gray" style={{ height: 110 }} />}
        </div>
      )}
    </div>
  )
}
