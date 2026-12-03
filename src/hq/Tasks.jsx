// PYTH HQ — os minijogos das tarefas e dos painéis de conserto. Cada um chama onDone() quando termina;
// quem abre/fecha e avisa o servidor é o HqApp. Tudo em inglês na tela.
import { useEffect, useMemo, useRef, useState } from 'react'
import { play } from '../sound.js'

const rnd = (a, b) => a + Math.random() * (b - a)
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

// segurar um botão até encher (soltar esvazia aos poucos)
function useHold(seconds, onDone) {
  const [v, setV] = useState(0)
  const holding = useRef(false)
  const done = useRef(false)
  useEffect(() => {
    let last = performance.now()
    const loop = () => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000); last = now
      setV((x) => {
        if (done.current) return 1
        const n = Math.max(0, Math.min(1, x + (holding.current ? dt / seconds : -dt / (seconds * 2))))
        if (n >= 1 && !done.current) { done.current = true; setTimeout(onDone, 150) }
        return n
      })
    }
    const iv = setInterval(loop, 30)
    return () => clearInterval(iv)
  }, [seconds, onDone])
  const bind = {
    onPointerDown: (e) => { e.preventDefault(); holding.current = true },
    onPointerUp: () => { holding.current = false },
    onPointerLeave: () => { holding.current = false },
    onPointerCancel: () => { holding.current = false },
    onContextMenu: (e) => e.preventDefault(),
  }
  return [v, bind]
}

const COLORS = [['#ff4d5e', 'red'], ['#3e8bff', 'blue'], ['#ffd23f', 'yellow'], ['#9b5cff', 'purple']]

function Cables({ onDone }) {
  const right = useMemo(() => shuffle(COLORS.map((_, i) => i)), [])
  const [pick, setPick] = useState(null)
  const [links, setLinks] = useState({})
  const tapRight = (ci) => {
    if (pick == null) return
    if (pick === ci) {
      const n = { ...links, [ci]: true }
      setLinks(n); setPick(null); play('lock_in')
      if (Object.keys(n).length === COLORS.length) setTimeout(onDone, 300)
    } else { setPick(null); play('wrong') }
  }
  const Y = (i) => 30 + i * 52
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">Tap a cable, then the socket with the same color.</p>
      <svg viewBox="0 0 300 230" className="hq-cables">
        {COLORS.map(([c], i) => links[i] && <line key={'l' + i} x1="46" y1={Y(i)} x2="254" y2={Y(right.indexOf(i))} stroke={c} strokeWidth="9" strokeLinecap="round" />)}
        {COLORS.map(([c], i) => (
          <g key={'a' + i} onPointerDown={() => !links[i] && setPick(i)} style={{ cursor: 'pointer' }}>
            <rect x="8" y={Y(i) - 14} width="40" height="28" rx="6" fill={c} stroke={pick === i ? '#fff' : '#0008'} strokeWidth={pick === i ? 4 : 2} />
          </g>
        ))}
        {right.map((ci, j) => (
          <g key={'b' + j} onPointerDown={() => !links[ci] && tapRight(ci)} style={{ cursor: 'pointer' }}>
            <rect x="252" y={Y(j) - 14} width="40" height="28" rx="6" fill="#1a1f3d" stroke={COLORS[ci][0]} strokeWidth="4" />
            <circle cx="272" cy={Y(j)} r="6" fill={links[ci] ? COLORS[ci][0] : '#000'} />
          </g>
        ))}
      </svg>
    </div>
  )
}

const ASSETS = [['BTC/USD', 97400, 2], ['ETH/USD', 3650, 2], ['SOL/USD', 212, 3], ['XAU/USD', 2650, 2], ['AAPL/USD', 231, 2], ['EUR/USD', 1.054, 4]]
function Median({ onDone }) {
  const [round, setRound] = useState(0)
  const q = useMemo(() => {
    const [sym, base, dec] = ASSETS[Math.floor(Math.random() * ASSETS.length)]
    const p = base * rnd(0.97, 1.03)
    const good = Array.from({ length: 4 }, () => p * (1 + rnd(-0.0012, 0.0012)))
    const bad = p * (Math.random() < 0.5 ? rnd(0.9, 0.95) : rnd(1.05, 1.1))
    const all = [...good, bad]
    const sorted = [...all].sort((a, b) => a - b)
    return { sym, dec, list: shuffle(all.map((v, i) => ({ v, id: i }))), median: sorted[2] }
  }, [round])
  const [wrong, setWrong] = useState(null)
  const pickIt = (o) => {
    if (o.v === q.median) { play('correct'); setTimeout(onDone, 250) } else { play('wrong'); setWrong(o.id); setTimeout(() => { setWrong(null); setRound((r) => r + 1) }, 600) }
  }
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">5 publishers sent a price for <b>{q.sym}</b>. Pick the <b>median</b>: the true price the oracle delivers (one publisher is way off).</p>
      <div className="hq-quotes">
        {q.list.map((o, i) => (
          <button key={o.id} className={'hq-quote' + (wrong === o.id ? ' bad' : '')} onClick={() => pickIt(o)}>
            <span>Publisher {String.fromCharCode(65 + i)}</span><b>{o.v.toLocaleString('en-US', { minimumFractionDigits: q.dec, maximumFractionDigits: q.dec })}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

function HoldTask({ label, hint, seconds, onDone, kind }) {
  const [v, bind] = useHold(seconds, onDone)
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">{hint}</p>
      <div className={'hq-gauge ' + kind}><div style={{ width: `${v * 100}%` }} /></div>
      <button className="hq-hold" {...bind}>{v >= 1 ? 'Done!' : label}</button>
    </div>
  )
}

function Reboot({ onDone }) {
  const [seq] = useState(() => Array.from({ length: 4 }, () => Math.floor(Math.random() * 4)))
  const [show, setShow] = useState(-1) // índice da luz acesa mostrando a sequência
  const [pos, setPos] = useState(0)
  const [lit, setLit] = useState(null)
  const [playing, setPlaying] = useState(true)
  const replay = () => {
    setPlaying(true); setPos(0)
    seq.forEach((_, i) => { setTimeout(() => setShow(i), 400 + i * 550); setTimeout(() => setShow(-1), 400 + i * 550 + 380) })
    setTimeout(() => setPlaying(false), 400 + seq.length * 550)
  }
  useEffect(() => { replay() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const press = (b) => {
    if (playing) return
    setLit(b); setTimeout(() => setLit(null), 150)
    if (seq[pos] === b) {
      play('lock_in')
      if (pos + 1 === seq.length) { play('correct'); setTimeout(onDone, 250) } else setPos(pos + 1)
    } else { play('wrong'); replay() }
  }
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">{playing ? 'Watch the boot sequence…' : `Repeat it (${pos}/${seq.length})`}</p>
      <div className="hq-simon">
        {[0, 1, 2, 3].map((b) => (
          <button key={b} className={'hq-simon-b c' + b + ((show >= 0 && seq[show] === b) || lit === b ? ' on' : '')} onClick={() => press(b)} />
        ))}
      </div>
    </div>
  )
}

function Sign({ onDone }) {
  const [code] = useState(() => String(Math.floor(1000 + Math.random() * 9000)))
  const [typed, setTyped] = useState('')
  const key = (k) => {
    if (k === '⌫') return setTyped((s) => s.slice(0, -1))
    const n = (typed + k).slice(0, 4)
    setTyped(n)
    if (n.length === 4) {
      if (n === code) { play('correct'); setTimeout(onDone, 250) } else { play('wrong'); setTimeout(() => setTyped(''), 350) }
    }
  }
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">Sign the price update: type the signing code <b className="hq-code">{code}</b></p>
      <div className="hq-typed">{typed.padEnd(4, '·')}</div>
      <div className="hq-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((k) => <button key={k} onClick={() => key(k)}>{k}</button>)}
      </div>
    </div>
  )
}

function Coffee({ onDone }) {
  const [hits, setHits] = useState(0)
  const [x, setX] = useState(0)
  const zone = useMemo(() => { const a = rnd(0.2, 0.6); return [a, a + 0.2] }, [hits])
  const t0 = useRef(performance.now())
  useEffect(() => {
    const iv = setInterval(() => setX((Math.sin((performance.now() - t0.current) / 1000 * 2.6) + 1) / 2), 30)
    return () => clearInterval(iv)
  }, [])
  const tap = () => {
    if (x >= zone[0] && x <= zone[1]) {
      play('lock_in')
      if (hits + 1 >= 2) { play('correct'); setHits(2); setTimeout(onDone, 250) } else setHits(hits + 1)
    } else play('wrong')
  }
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">Brew the coffee: stop the needle in the green zone ({hits}/2)</p>
      <div className="hq-timing" onPointerDown={tap}>
        <div className="zone" style={{ left: `${zone[0] * 100}%`, width: `${(zone[1] - zone[0]) * 100}%` }} />
        <div className="needle" style={{ left: `${x * 100}%` }} />
      </div>
      <button className="hq-hold" onClick={tap}>Pour ☕</button>
    </div>
  )
}

function Lights({ onDone }) {
  const [sw, setSw] = useState(() => { const a = Array.from({ length: 5 }, () => Math.random() < 0.4); if (a.every(Boolean)) a[0] = false; return a })
  const done = useRef(false)
  useEffect(() => { if (!done.current && sw.every(Boolean)) { done.current = true; onDone() } }, [sw, onDone])
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">Flip every switch ON to bring the lights back.</p>
      <div className="hq-switches">
        {sw.map((on, i) => <button key={i} className={'hq-switch' + (on ? ' on' : '')} onClick={() => { play('lock_in'); setSw((a) => a.map((v, j) => (j === i ? !v : v))) }}>{on ? 'ON' : 'OFF'}</button>)}
      </div>
      {sw.every(Boolean) && <p className="hq-mg-ok">Powering up…</p>}
    </div>
  )
}

function Stale({ panel, others, onHold }) {
  const [held, setHeld] = useState(false)
  const set = (v) => { setHeld(v); onHold(v) }
  return (
    <div className="hq-mg">
      <p className="hq-mg-hint">The price feed is going stale! Someone must hold <b>both</b> refresh panels at the same time.</p>
      <button className={'hq-hold big' + (held ? ' on' : '')}
        onPointerDown={(e) => { e.preventDefault(); set(true) }} onPointerUp={() => set(false)} onPointerLeave={() => held && set(false)} onPointerCancel={() => set(false)}
        onContextMenu={(e) => e.preventDefault()}>
        {held ? 'Holding…' : 'Hold to refresh'}
      </button>
      <p className="hq-mg-hint">Other panel: {others ? <b style={{ color: '#5f5' }}>someone is holding it</b> : <b style={{ color: '#f66' }}>nobody there</b>}</p>
    </div>
  )
}

export function TaskGame({ type, onDone, panel, others, onHold }) {
  switch (type) {
    case 'cables': return <Cables onDone={onDone} />
    case 'median': return <Median onDone={onDone} />
    case 'cool': return <HoldTask kind="cool" seconds={2.6} label="Hold to cool ❄️" hint="The servers are overheating. Hold the button until the coolant tank is full." onDone={onDone} />
    case 'reboot': return <Reboot onDone={onDone} />
    case 'sign': return <Sign onDone={onDone} />
    case 'coffee': return <Coffee onDone={onDone} />
    case 'fetch': return <HoldTask kind="crate" seconds={1.2} label="Hold to load 📦" hint="Load the data crate. Then take it to the Delivery Dock." onDone={onDone} />
    case 'deliver': return <HoldTask kind="crate" seconds={1.2} label="Hold to send 🚚" hint="Push the data crate down the delivery chute." onDone={onDone} />
    case 'lights': return <Lights onDone={onDone} />
    case 'stale': return <Stale panel={panel} others={others} onHold={onHold} />
    default: return null
  }
}
