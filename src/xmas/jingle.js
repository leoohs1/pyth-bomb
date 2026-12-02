// Música do GIFT RUSH: "Jingle Bells" (domínio público, 1857) tocada por sintetizador, com baixo e guizos.
// Segue o controle de "Música" do botão de som do Pyth Bomb (mudo e volume). Sem arquivo de áudio.
import { getSoundState, subscribeSound } from '../sound.js'

const BEAT = 60 / 168
// [nota, duração em tempos]; null = pausa
const A = [['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4]]
const B1 = [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2]]
const B2 = [['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4]]
const MELODY = [...A, ...B1, ...A, ...B2]
const BASS = ['C3', 'G2', 'C3', 'G2', 'C3', 'G2', 'C3', 'G2', 'F2', 'C3', 'C3', 'G2', 'D3', 'G2', 'G2', 'D3',
  'C3', 'G2', 'C3', 'G2', 'C3', 'G2', 'C3', 'G2', 'F2', 'C3', 'C3', 'G2', 'G2', 'D3', 'C3', 'G2']
const LOOP_BEATS = MELODY.reduce((a, n) => a + n[1], 0)

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const freq = (n) => 440 * Math.pow(2, (NOTE[n[0]] + 12 * (Number(n[1]) + 1) - 69) / 12)

let ctx = null, out = null, timer = null, nextT = 0, idx = 0, beatAt = 0, noise = null, running = false, unsub = null
const VOL = 0.11

function level() {
  const st = getSoundState()
  return st.musicMuted ? 0 : VOL * st.musicVolume
}

function tone(f, t, dur, type, gain) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.value = f
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02)
}
function bell(t, gain) { // guizo: chiado agudo bem curto
  const s = ctx.createBufferSource(); s.buffer = noise
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.08)
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 0.1)
}

function schedule() {
  while (nextT < ctx.currentTime + 0.25) {
    const [n, d] = MELODY[idx]
    if (n) { tone(freq(n), nextT, d * BEAT * 0.9, 'square', 0.35); tone(freq(n) * 2, nextT, d * BEAT * 0.5, 'triangle', 0.12) }
    // baixo e guizos a cada tempo dentro da nota
    for (let b = 0; b < d; b += 0.5) {
      const tb = nextT + b * BEAT
      const beatNo = Math.floor(beatAt + b)
      if (Number.isInteger(beatAt + b)) tone(freq(BASS[Math.floor(beatNo / 2) % BASS.length]), tb, BEAT * 0.8, 'triangle', 0.5)
      bell(tb, Number.isInteger(beatAt + b) ? 0.18 : 0.1)
    }
    nextT += d * BEAT; beatAt = (beatAt + d) % LOOP_BEATS
    idx = (idx + 1) % MELODY.length
  }
}

export function startJingle() {
  if (running) return
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
    out = ctx.createGain(); out.gain.value = level(); out.connect(ctx.destination)
    unsub = subscribeSound(() => { if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.1) })
    nextT = ctx.currentTime + 0.1; idx = 0; beatAt = 0
    running = true
    timer = setInterval(schedule, 60)
    schedule()
  } catch { running = false }
}

export function stopJingle() {
  if (!running) return
  running = false
  clearInterval(timer); timer = null
  if (unsub) { unsub(); unsub = null }
  if (out && ctx) { const o = out; o.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => o.disconnect(), 400) }
  out = null
}

// aba escondida: para a música; voltou, recomeça do início
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume() } })
}
