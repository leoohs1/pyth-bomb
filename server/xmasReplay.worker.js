// Gift Rush: refaz uma partida numa thread separada (assim o loop do PVP/HQ não trava enquanto confere)
import { parentPort, workerData } from 'node:worker_threads'
import { replay, weekSeed } from '../src/xmas/engine.js'

const { week, inp, steps, dt } = workerData
try {
  const { g, steps: ran } = replay(weekSeed(week), inp, steps, dt)
  parentPort.postMessage({ ok: true, over: g.status === 'over', ran, score: g.score, gifts: g.gifts, dist: Math.floor(g.dist), night: g.night })
} catch (e) {
  parentPort.postMessage({ ok: false, error: String(e?.message || e) })
}
