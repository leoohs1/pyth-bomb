// PYTH HQ — desenho da central (canvas). Por enquanto "graybox" bonitinho feito no código; a arte
// de verdade (ChatGPT) entra depois por cima do mesmo mapa.
import { W, H, GRID, ROOMS, STATIONS, VENTS, FIX, ALERT, PROPS, isWall, TASK_TYPES } from './engine/map.js'
import { heroFrame, grayOf, drawHat, redMarine, ready } from './sprites.js'
import { HEROES } from '../pvp/heroes.js'

const TP = 64 // pixels por casa no mapa pré-desenhado (a arte do ChatGPT foi cortada a 64 px por casa)

// arte (scripts/hq-art.py → public/hq/art). Enquanto não carrega, o mapa usa as cores de reserva.
const FLOOR_OF = { server: 'fl-server', cafe: 'fl-cafe', lab: 'fl-lab', cables: 'fl-cables', atrium: 'fl-atrium', publish: 'fl-publish', cooling: 'fl-cooling', storage: 'fl-storage', dock: 'fl-dock' }
const DARKEN = { lab: 0.4, atrium: 0.42, cooling: 0.2, storage: 0.12, cables: 0.32, dock: 0.1 } // pisos muito claros/fortes ficam mais escuros
const MAP_ART = [...Object.values(FLOOR_OF), 'fl-hall', 'wall-face', 'wall-top', ...new Set(PROPS.map((p) => p.art))]
const LIVE_ART = ['st-cables', 'st-median', 'st-cool', 'st-reboot', 'st-sign', 'st-coffee', 'st-fetch', 'st-deliver', 'vent', 'alert', 'fix-lights', 'fix-stale']
const ART = {}
let artReady = false
export function loadArt() {
  if (Object.keys(ART).length) return
  let left = MAP_ART.length
  for (const n of [...MAP_ART, ...LIVE_ART]) {
    const im = new Image()
    im.src = `/hq/art/${n}.png`
    ART[n] = im
    if (MAP_ART.includes(n)) im.onload = im.onerror = () => { if (--left === 0) { artReady = true; mapCanvas = null } }
  }
}
const A = (n) => { const im = ART[n]; return im && im.complete && im.naturalWidth ? im : null }

let mapCanvas = null
function buildMap() {
  const c = document.createElement('canvas')
  c.width = W * TP; c.height = H * TP
  const x = c.getContext('2d')
  x.imageSmoothingEnabled = false
  x.fillStyle = '#0b0f24'
  x.fillRect(0, 0, c.width, c.height)
  // chão (inclusive embaixo dos móveis)
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    if (GRID[ty][tx] === 1) continue
    const r = ROOMS.find((o) => tx >= o.x && tx < o.x + o.w && ty >= o.y && ty < o.y + o.h)
    // a doca só tem as faixas amarelas na beirada de carga (a última fileira); o resto é concreto
    const tile = A(!r ? 'fl-hall' : r.id === 'dock' && ty !== r.y + r.h - 1 ? 'fl-storage' : FLOOR_OF[r.id])
    if (tile) {
      x.drawImage(tile, tx * TP, ty * TP, TP, TP)
      if (r && DARKEN[r.id]) { x.fillStyle = `rgba(8,10,30,${DARKEN[r.id]})`; x.fillRect(tx * TP, ty * TP, TP, TP) }
    } else {
      const [a, b] = r ? ['#2c2f4a', '#31344f'] : ['#262a3f', '#2b2f46'] // a arte ainda não chegou: xadrez simples
      x.fillStyle = (tx + ty) % 2 ? a : b
      x.fillRect(tx * TP, ty * TP, TP, TP)
    }
  }
  // sombrinha embaixo de cada parede (dá profundidade)
  for (let ty = 1; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (GRID[ty][tx] !== 1 && GRID[ty - 1][tx] === 1) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(tx * TP, ty * TP, TP, TP * 0.22) }
  // paredes: a face da frente (parede com chão embaixo) e o topo
  const face = A('wall-face'), top = A('wall-top')
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    if (GRID[ty][tx] !== 1) continue
    const below = ty + 1 < H && GRID[ty + 1][tx] !== 1
    const im = below ? face : top
    if (im) x.drawImage(im, tx * TP, ty * TP, TP, TP)
    else { x.fillStyle = below ? '#3a3f66' : '#151a36'; x.fillRect(tx * TP, ty * TP, TP, TP) }
    if (!below) { x.fillStyle = 'rgba(5,6,20,0.35)'; x.fillRect(tx * TP, ty * TP, TP, TP) }
    // contorno violeta onde a parede encosta no chão dos lados
    x.fillStyle = 'rgba(123,77,255,0.45)'
    if (tx + 1 < W && GRID[ty][tx + 1] !== 1) x.fillRect(tx * TP + TP - 3, ty * TP, 3, TP)
    if (tx > 0 && GRID[ty][tx - 1] !== 1) x.fillRect(tx * TP, ty * TP, 3, TP)
    if (ty + 1 < H && GRID[ty + 1][tx] !== 1) { x.fillStyle = 'rgba(123,77,255,0.8)'; x.fillRect(tx * TP, ty * TP + TP - 3, TP, 3) }
  }
  // móveis: primeiro os desenhos de chão, depois o resto de cima pra baixo
  const props = [...PROPS].sort((a, b) => (b.floor ? 1 : 0) - (a.floor ? 1 : 0) || (a.y + a.h) - (b.y + b.h))
  for (const p of props) {
    const im = A(p.art)
    if (!im) continue
    const cx = (p.x + p.w / 2) * TP
    if (p.floor) { x.drawImage(im, cx - im.width / 2, (p.y + p.h / 2) * TP - im.height / 2); continue }
    const foot = (p.y + p.h) * TP - 4
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(cx, foot - 2, im.width * 0.42, TP * 0.14, 0, 0, Math.PI * 2); x.fill()
    x.drawImage(im, cx - im.width / 2, foot - im.height)
  }
  // nome das salas no chão
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = `900 ${TP * 0.42}px system-ui, sans-serif`
  for (const r of ROOMS) {
    const tx = (r.x + r.w / 2) * TP, ty = (r.y + r.h - 0.55) * TP
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillText(r.name.toUpperCase(), tx + 2, ty + 2)
    x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillText(r.name.toUpperCase(), tx, ty)
  }
  return c
}

// área visível: raios saindo do jogador até bater na parede (a sombra das paredes)
function visionPoly(x0, y0, r) {
  const pts = []
  const N = 160
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const dx = Math.cos(a), dy = Math.sin(a)
    let d = 0
    while (d < r) { d += 0.1; if (isWall(x0 + dx * d, y0 + dy * d)) { d += 0.35; break } }
    pts.push([x0 + dx * Math.min(d, r), y0 + dy * Math.min(d, r)])
  }
  return pts
}

let fog = null

function heroSize(hero, ppt) {
  const h = HEROES.find((o) => o.id === hero) || HEROES[0]
  const k = (ppt * 1.25) / 58
  return { w: h.w * k, h: h.h * k, k }
}

function drawHero(ctx, o, sx, sy, ppt, t, opts = {}) {
  const im = heroFrame(o.hero, o.dir, o.mv, t + (o.phase || 0))
  if (!im) return
  const k = (ppt * 1.25) / 58
  const w = im.width * k, h = im.height * k
  const bob = opts.ghost ? Math.sin(t * 3 + (o.phase || 0)) * ppt * 0.08 - ppt * 0.15 : 0
  ctx.save()
  if (opts.ghost) ctx.globalAlpha = 0.45
  // sombra
  if (!opts.ghost) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.38, ppt * 0.12, 0, 0, Math.PI * 2); ctx.fill() }
  ctx.drawImage(im, sx - w / 2, sy - h + ppt * 0.1 + bob, w, h)
  drawHat(ctx, sx + (o.dir === 'left' ? -w * 0.04 : o.dir === 'right' ? w * 0.04 : 0), sy - h + ppt * 0.1 + bob + h * 0.06, w * 0.95, o.dir, t + (o.phase || 0))
  ctx.restore()
}

function drawBody(ctx, b, sx, sy, ppt, t) {
  const base = heroFrame(b.hero, 'down', false, 0)
  const im = base && grayOf(base)
  if (!im) return
  const k = (ppt * 1.25) / 58
  const w = im.width * k, h = im.height * k
  ctx.save()
  ctx.translate(sx, sy)
  ctx.rotate(-Math.PI / 2)
  ctx.drawImage(im, -h * 0.5, -w / 2, w, h)
  ctx.restore()
  // cabo solto + aviso OFFLINE piscando
  ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = Math.max(2, ppt * 0.06)
  ctx.beginPath(); ctx.moveTo(sx + ppt * 0.4, sy); ctx.quadraticCurveTo(sx + ppt * 0.8, sy - ppt * 0.4, sx + ppt * 0.95, sy + ppt * 0.1); ctx.stroke()
  if (Math.floor(t * 2) % 2 === 0) {
    ctx.font = `bold ${Math.round(ppt * 0.28)}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ff4d5e'
    ctx.fillText('OFFLINE', sx, sy - ppt * 0.6)
  }
}

const ICON = { cables: '🔌', median: '📈', cool: '❄️', reboot: '🔁', sign: '✍️', coffee: '☕', fetch: '📦', deliver: '🚚' }

// v: { me, others, bodies, myTasks:Set, carry, sab, ghost, vision, role, t, highlight }
export function drawWorld(ctx, cw, ch, v) {
  loadArt()
  if (!mapCanvas) mapCanvas = buildMap()
  const dbg = (import.meta.env?.DEV && window.__hqView) || {} // teste no computador: { zoom, nofog }
  const ppt = Math.max(30, Math.min(cw / 15, ch / 9.5)) * (dbg.zoom || 1)
  const cx = dbg.cam ? dbg.cam.x : v.cam.x, cy = dbg.cam ? dbg.cam.y : v.cam.y
  const ox = cw / 2 - cx * ppt, oy = ch / 2 - cy * ppt
  const S = (x, y) => [ox + x * ppt, oy + y * ppt]
  const t = v.t
  ctx.fillStyle = '#05070f'
  ctx.fillRect(0, 0, cw, ch)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(mapCanvas, ox, oy, W * ppt, H * ppt)

  // estações de tarefa (as minhas brilham em amarelo)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const k = ppt / TP
  const sprite = (name, x, y, glow, foot = 0.45) => {
    const im = A(name)
    if (!im) return false
    const [sx, sy] = S(x, y + foot)
    if (glow) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = ppt * 0.35 }
    ctx.drawImage(im, sx - (im.width * k) / 2, sy - im.height * k, im.width * k, im.height * k)
    if (glow) ctx.restore()
    return true
  }
  for (const s of STATIONS) {
    const mine = v.myTasks.has(s.id) && (s.type !== 'deliver' || v.carry || v.role === 'marine')
    const glow = mine ? `rgba(255,214,90,${0.75 + Math.sin(t * 5) * 0.25})` : null
    if (sprite('st-' + s.type, s.x, s.y, glow)) continue
    const [sx, sy] = S(s.x, s.y)
    ctx.fillStyle = mine ? '#ffd65a' : '#3b4378'
    ctx.fillRect(sx - ppt * 0.36, sy - ppt * 0.44, ppt * 0.72, ppt * 0.6)
    ctx.font = `${Math.round(ppt * 0.32)}px system-ui, sans-serif`
    ctx.fillText(ICON[s.type] || '•', sx, sy - ppt * 0.2)
  }
  // dutos de cabos (todo mundo vê a grade; só Marine entra)
  for (const vt of VENTS) {
    if (sprite('vent', vt.x, vt.y, null, 0.3)) continue
    const [sx, sy] = S(vt.x, vt.y)
    ctx.fillStyle = '#0a0d1e'; ctx.fillRect(sx - ppt * 0.38, sy - ppt * 0.26, ppt * 0.76, ppt * 0.52)
  }
  // botão de alerta
  if (!sprite('alert', ALERT.x, ALERT.y, null, 0.55)) {
    const [sx, sy] = S(ALERT.x, ALERT.y)
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(sx, sy, ppt * 0.4, 0, Math.PI * 2); ctx.fill()
  }
  // painéis de conserto (brilham em vermelho durante a sabotagem)
  for (const kind of Object.keys(FIX)) for (const f of FIX[kind]) {
    const on = v.sab && v.sab.k === kind
    const glow = on ? (Math.floor(t * 4) % 2 ? 'rgba(255,40,60,1)' : 'rgba(255,40,60,0.35)') : null
    if (sprite(kind === 'lights' ? 'fix-lights' : 'fix-stale', f.x, f.y, glow)) continue
    const [sx, sy] = S(f.x, f.y)
    ctx.fillStyle = on ? '#ff3b4e' : '#2a2f55'
    ctx.fillRect(sx - ppt * 0.3, sy - ppt * 0.45, ppt * 0.6, ppt * 0.6)
  }

  // corpos offline, depois todo mundo em ordem de altura (quem está mais embaixo na frente)
  for (const b of v.bodies) { const [sx, sy] = S(b.x, b.y); drawBody(ctx, b, sx, sy, ppt, t) }
  const list = v.others.map((o) => ({ ...o }))
  if (v.me.show) list.push({ ...v.me, isMe: true })
  list.sort((a, b) => a.y - b.y)
  for (const o of list) { const [sx, sy] = S(o.x, o.y); drawHero(ctx, o, sx, sy, ppt, t, { ghost: o.ghost }) }

  // escuridão fora da visão (fantasma enxerga tudo)
  if (!v.ghost && !dbg.nofog) {
    if (!fog) fog = document.createElement('canvas')
    if (fog.width !== cw || fog.height !== ch) { fog.width = cw; fog.height = ch }
    const f = fog.getContext('2d')
    f.globalCompositeOperation = 'source-over'
    f.clearRect(0, 0, cw, ch)
    f.fillStyle = v.sab?.k === 'lights' && v.role !== 'marine' ? 'rgba(2,3,10,0.97)' : 'rgba(4,6,18,0.9)'
    f.fillRect(0, 0, cw, ch)
    f.globalCompositeOperation = 'destination-out'
    const poly = visionPoly(v.me.x, v.me.y, v.vision)
    const [mx, my] = S(v.me.x, v.me.y)
    const g = f.createRadialGradient(mx, my, 0, mx, my, v.vision * ppt)
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.75, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    f.fillStyle = g
    f.beginPath()
    poly.forEach(([px, py], i) => { const [a, b] = S(px, py); i ? f.lineTo(a, b) : f.moveTo(a, b) })
    f.closePath(); f.fill()
    ctx.drawImage(fog, 0, 0)
  }

  // nomes por cima de tudo (só de quem está visível)
  ctx.font = `bold ${Math.max(11, Math.round(ppt * 0.26))}px system-ui, sans-serif`
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'
  for (const o of list) {
    const [sx, sy] = S(o.x, o.y)
    const label = o.name || ''
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'
    ctx.strokeText(label, sx, sy + ppt * 0.14)
    ctx.fillStyle = o.mate || (o.isMe && v.role === 'marine') ? '#ff5a5a' : o.ghost ? 'rgba(220,230,255,0.7)' : '#fff'
    ctx.fillText(label, sx, sy + ppt * 0.14)
  }
  // alvo destacado (botão de ação): um anel
  if (v.highlight) {
    const [sx, sy] = S(v.highlight.x, v.highlight.y)
    ctx.strokeStyle = v.highlight.color || '#ffd65a'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(sx, sy - ppt * 0.1, ppt * (0.62 + Math.sin(t * 6) * 0.05), 0, Math.PI * 2); ctx.stroke()
  }
  return ppt
}

// minimapa (pra lista de tarefas / sabotagem): o mapa inteiro pequeno com pontinhos
export function drawMinimap(ctx, w, h, v) {
  if (!mapCanvas) mapCanvas = buildMap()
  const k = Math.min(w / W, h / H)
  ctx.clearRect(0, 0, w, h)
  ctx.globalAlpha = 0.9
  ctx.drawImage(mapCanvas, 0, 0, W * k, H * k)
  ctx.globalAlpha = 1
  for (const s of STATIONS) if (v.myTasks.has(s.id)) { ctx.fillStyle = '#ffd65a'; ctx.fillRect(s.x * k - 2, s.y * k - 2, 4, 4) }
  if (v.sab) for (const f of FIX[v.sab.k] || []) { ctx.fillStyle = '#ff3b4e'; ctx.beginPath(); ctx.arc(f.x * k, f.y * k, 3.5, 0, Math.PI * 2); ctx.fill() }
  ctx.fillStyle = '#7bf'; ctx.beginPath(); ctx.arc(v.me.x * k, v.me.y * k, 3, 0, Math.PI * 2); ctx.fill()
}

export { TASK_TYPES, redMarine, ready }
