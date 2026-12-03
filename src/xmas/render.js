// GIFT RUSH — desenho da cena. Arte em pixel feita no ChatGPT (public/xmas/art, recortada por scripts/xmas-art.py);
// o que não tem imagem (neve caindo, brilhos, fogos estourando, gorro do PIRB) é desenhado por código.
// Natal em primeiro lugar: céu de noite, neve, casinhas com luzinhas, árvores enfeitadas, trenó com renas.
// Toques da Pyth bem discretos: o "P" no brasão do trenó, na estrela dourada e na etiqueta de alguns presentes.
import { GROUND, VIEW_H, SLEIGH_X, SLEIGH } from './engine.js'

const PIRB_SHEET = '/dash/art/hero-pirb.png' // folha de lado do PIRB (9 quadros: 0 parado ... 7 dano, 8 comemora)
const APX = 64
let pirb = null
const ART_NAMES = ['sleigh', 'deer-1', 'deer-2', 'deer-3', 'deer-4', 'house-1', 'house-2', 'house-3', 'tower-1', 'tower-2', 'tower-3',
  'tree-1', 'tree-2', 'snowman', 'gift-1', 'gift-2', 'gift-3', 'gift-gold', 'cane', 'magnet', 'star', 'crow-1', 'crow-2', 'cloud', 'rocket', 'bg-far', 'bg-near']
const art = {}
export function loadArt() {
  if (!pirb) { pirb = new Image(); pirb.src = PIRB_SHEET }
  for (const n of ART_NAMES) if (!art[n]) { art[n] = new Image(); art[n].src = `/xmas/art/${n}.${n.startsWith('bg-') ? 'webp' : 'png'}` }
}
const A = (n) => (ready(art[n]) ? art[n] : null)
// desenha uma imagem da arte com o tamanho dela no mundo (64 px = 1 unidade), centro em (cx, cy) na tela
function spr(ctx, img, cx, cy, ppt, k = 1) {
  const w = (img.naturalWidth / APX) * ppt * k, h = (img.naturalHeight / APX) * ppt * k
  ctx.drawImage(img, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h))
}
const ready = (i) => i && i.complete && i.naturalWidth > 0

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

const LIGHT_COLORS = ['#ff4d4d', '#ffd84d', '#4dff88', '#4dc3ff', '#ff7ae0']

// neve que cai (na tela, independente do mundo)
const flakes = Array.from({ length: 140 }, (_, i) => ({ x: hash(i), y: hash(i + 500), r: 0.6 + hash(i + 900) * 1.8, s: 0.4 + hash(i + 1300) * 0.8 }))

// escala: a altura inteira do mundo cabe na tela; no celular em pé, a largura manda (pra ver o caminho à frente)
export function viewOf(w, h) {
  let ppt = h / VIEW_H
  const minCols = 10.5
  if (w / ppt < minCols) ppt = w / minCols
  const offY = h - VIEW_H * ppt // sobra em cima (céu) quando a largura manda
  // tela estreita (celular em pé): o trenó encosta mais na esquerda, pra sobrar caminho à frente
  const camShift = w / ppt < 14 ? SLEIGH_X - 0.6 : 0
  return { ppt, offY, camShift }
}

export function drawGame(ctx, g, w, h) {
  const { ppt, offY, camShift } = viewOf(w, h)
  const camX = g.dist + camShift
  const X = (x) => (x - camX) * ppt
  const Y = (y) => offY + y * ppt
  ctx.save()
  ctx.imageSmoothingEnabled = false
  if (!drawBackdrop(ctx, w, h, camX, ppt, offY)) { drawSky(ctx, w, h, g, ppt); drawHills(ctx, w, h, camX, ppt, offY, g) }

  // casas, prédios, árvores de Natal e bonecos de neve (obstáculos do chão)
  for (const it of g.ground) {
    const img = A(it.art)
    if (!img || X(it.x + it.w) < 0 || X(it.x) > w) continue
    ctx.drawImage(img, Math.round(X(it.x)), Math.round(Y(it.top)), Math.round(it.w * ppt), Math.round(it.h * ppt) + 1)
  }
  // chão de neve (com montinhos)
  const gy = Y(GROUND)
  ctx.fillStyle = '#eef4ff'; ctx.fillRect(0, gy, w, h - gy)
  ctx.fillStyle = '#cad8f2'; ctx.fillRect(0, gy + Math.max(3, ppt * 0.14), w, Math.max(2, ppt * 0.06))
  ctx.fillStyle = '#eef4ff'
  for (let i = Math.floor(camX * 1.0 / 1.7) - 1; i < camX / 1.7 + w / ppt / 1.7 + 2; i++) {
    const bx = (i * 1.7 - camX) * ppt
    ctx.beginPath(); ctx.ellipse(bx, gy + 1, ppt * (0.7 + hash(i) * 0.5), ppt * (0.12 + hash(i + 3) * 0.1), 0, Math.PI, 0); ctx.fill()
  }
  // itens
  for (const p of g.pickups) drawPickup(ctx, p, X, Y, ppt, g)
  // obstáculos
  for (const o of g.obstacles) drawObstacle(ctx, o, X, Y, ppt, g)
  // presentes flutuando
  for (const p of g.presents) drawPresent(ctx, p, X, Y, ppt, g)
  // trenó
  drawSleigh(ctx, g, X(g.dist + SLEIGH_X), Y(g.sleigh.y), ppt)
  // neve na frente de tudo
  drawSnow(ctx, w, h, g)
  // textos que sobem (+100, PERFECT!)
  for (const f of g.fx) {
    const a = Math.max(0, 1 - f.t / 1.2)
    ctx.globalAlpha = a
    ctx.font = `${Math.round(ppt * (f.kind === 'perfect' ? 0.5 : 0.42))}px 'Press Start 2P', monospace`
    ctx.textAlign = 'center'
    ctx.lineWidth = Math.max(3, ppt * 0.1); ctx.strokeStyle = 'rgba(20,10,38,0.9)'
    const tx = X(f.x), ty = Y(f.y) - f.t * ppt * 0.9
    ctx.strokeText(f.text, tx, ty)
    ctx.fillStyle = f.kind === 'perfect' ? '#ffd84d' : f.kind === 'bad' ? '#ff8a8a' : f.kind === 'meh' ? '#cfd8ff' : '#ffffff'
    ctx.fillText(f.text, tx, ty)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

// fundo de verdade: céu com aurora e montanhas (bem longe) + morros nevados com pinheiros (meio longe)
function drawBackdrop(ctx, w, h, camX, ppt, offY) {
  const far = A('bg-far')
  if (!far) return false
  const fh = h, fw = far.naturalWidth * (fh / far.naturalHeight)
  const off = ((camX * ppt * 0.05) % fw + fw) % fw
  for (let x = -off; x < w; x += fw) ctx.drawImage(far, Math.floor(x), 0, Math.ceil(fw) + 1, fh)
  const near = A('bg-near')
  if (near) {
    const nh = ppt * 2.7, nw = near.naturalWidth * (nh / near.naturalHeight)
    const noff = ((camX * ppt * 0.25) % nw + nw) % nw
    for (let x = -noff; x < w; x += nw) ctx.drawImage(near, Math.floor(x), Math.round(offY + (GROUND + 0.3) * ppt - nh), Math.ceil(nw) + 1, Math.round(nh))
  }
  // névoa azul por cima do fundo: empurra pra trás e deixa a cidade da frente saltar
  ctx.fillStyle = 'rgba(14,18,58,0.3)'; ctx.fillRect(0, 0, w, h)
  return true
}

function drawSky(ctx, w, h, g, ppt) {
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#0b1030'); sky.addColorStop(0.55, '#24195a'); sky.addColorStop(1, '#4a2c7a')
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h)
  // estrelas piscando (andam bem devagar)
  for (let i = 0; i < 90; i++) {
    const x = ((hash(i) * w * 1.5 - g.dist * ppt * 0.02) % (w * 1.5) + w * 1.5) % (w * 1.5)
    const y = hash(i + 77) * h * 0.6
    const tw = 0.5 + 0.5 * Math.sin(g.t * (1 + hash(i + 3) * 2) + i)
    ctx.globalAlpha = 0.35 + tw * 0.65
    ctx.fillStyle = '#fff'
    const r = hash(i + 9) > 0.9 ? 2 : 1
    ctx.fillRect(x, y, r, r)
  }
  ctx.globalAlpha = 1
  // lua cheia
  const mx = w * 0.8, my = Math.min(h * 0.16, ppt * 1.8), mr = ppt * 0.9
  const glow = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3)
  glow.addColorStop(0, 'rgba(255,248,220,0.35)'); glow.addColorStop(1, 'rgba(255,248,220,0)')
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, mr * 3, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fff6da'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(210,196,160,0.5)'
  for (const [dx, dy, r] of [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.14], [-0.05, 0.38, 0.1]]) { ctx.beginPath(); ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2); ctx.fill() }
}

function drawHills(ctx, w, h, camX, ppt, offY, g) {
  // morros nevados ao longe com pinheiros (2 camadas, andam mais devagar que a cidade)
  const layers = [
    { k: 0.15, base: GROUND - 3.2, amp: 1.4, col: '#3b3f7a', snow: '#9aa6dc', tree: '#2b2f60', seed: 1 },
    { k: 0.35, base: GROUND - 1.8, amp: 1.0, col: '#2d4d6e', snow: '#c9d8f2', tree: '#1f3b55', seed: 2 },
  ]
  for (const L of layers) {
    const off = camX * L.k
    const yAt = (sxp) => {
      const u = sxp / ppt + off
      return offY + (L.base - L.amp * (0.5 + 0.5 * Math.sin(u * 0.35 + L.seed) * Math.cos(u * 0.13 + L.seed * 2))) * ppt
    }
    ctx.fillStyle = L.col
    ctx.beginPath(); ctx.moveTo(0, h)
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, yAt(x))
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill()
    // neve no topo
    ctx.strokeStyle = L.snow; ctx.lineWidth = Math.max(2, ppt * 0.12)
    ctx.beginPath()
    for (let x = 0; x <= w + 8; x += 8) { if (x === 0) ctx.moveTo(x, yAt(x)); else ctx.lineTo(x, yAt(x)) }
    ctx.stroke()
    // pinheiros
    const step = 1.3
    const first = Math.floor(off / step)
    for (let i = first; i < first + w / ppt / step + 2; i++) {
      if (hash(i * 7 + L.seed) < 0.45) continue
      const sxp = (i * step - off) * ppt
      const ty = yAt(sxp) + ppt * 0.15
      const th = ppt * (0.7 + hash(i + L.seed * 13) * 0.6) * (L.k < 0.2 ? 0.8 : 1)
      ctx.fillStyle = L.tree
      ctx.beginPath(); ctx.moveTo(sxp, ty - th); ctx.lineTo(sxp + th * 0.32, ty); ctx.lineTo(sxp - th * 0.32, ty); ctx.closePath(); ctx.fill()
      ctx.fillStyle = L.snow; ctx.beginPath(); ctx.moveTo(sxp, ty - th); ctx.lineTo(sxp + th * 0.1, ty - th * 0.7); ctx.lineTo(sxp - th * 0.1, ty - th * 0.7); ctx.closePath(); ctx.fill()
    }
  }
}

function drawStar(ctx, x, y, r, col) {
  ctx.fillStyle = col
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath(); ctx.fill()
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}
// presente flutuando no ar (brilha e balança); dourado = vale mais
function drawPresent(ctx, p, X, Y, ppt, g) {
  const x = X(p.x), y = Y(p.y + Math.sin(g.t * 3 + p.ph) * 0.12)
  if (x < -ppt || x > ctx.canvas.width + ppt) return
  const img = A(p.gold || p.pyth ? 'gift-gold' : `gift-${(p.color % 3) + 1}`)
  ctx.save()
  if (p.taken) { const k = p.takenT / 0.4; ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(x, y - k * ppt * 0.5); ctx.scale(1 + k, 1 + k); ctx.translate(-x, -y) }
  const gr = ppt * (p.pyth ? 1.15 + Math.sin(g.t * 6) * 0.12 : p.gold ? 0.8 : 0.55)
  const gl = ctx.createRadialGradient(x, y, 0, x, y, gr)
  gl.addColorStop(0, p.pyth ? 'rgba(160,110,255,0.75)' : p.gold ? 'rgba(255,216,77,0.6)' : 'rgba(255,255,255,0.3)'); gl.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, gr, 0, Math.PI * 2); ctx.fill()
  ctx.translate(x, y); ctx.rotate(Math.sin(g.t * 2 + p.ph) * 0.12)
  if (img) spr(ctx, img, 0, 0, ppt, p.pyth ? 1.25 : 1)
  if (p.pyth) { // presente da Pyth: maior, brilho roxo e o "P" da Pyth na frente
    const r = ppt * 0.24
    ctx.fillStyle = '#7142cf'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, ppt * 0.05)
    ctx.beginPath(); ctx.arc(0, ppt * 0.08, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#fff'; ctx.font = `${Math.round(ppt * 0.28)}px 'Press Start 2P', monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('P', ppt * 0.015, ppt * 0.1)
    for (let i = 0; i < 6; i++) { const a = -g.t * 2.5 + i * Math.PI / 3; drawStar(ctx, Math.cos(a) * ppt * 0.75, Math.sin(a) * ppt * 0.75, ppt * 0.08, i % 2 ? '#e6dafe' : '#ffd84d') }
  }
  if (p.gold) for (let i = 0; i < 4; i++) { const a = g.t * 2 + i * Math.PI / 2; drawStar(ctx, Math.cos(a) * ppt * 0.5, Math.sin(a) * ppt * 0.5, ppt * 0.07, '#fff6c0') }
  ctx.restore()
}

function drawPickup(ctx, p, X, Y, ppt, g) {
  const x = X(p.x), y = Y(p.y + Math.sin(g.t * 2.5 + p.ph) * 0.25)
  ctx.save()
  if (p.taken) { ctx.globalAlpha = Math.max(0, 1 - p.takenT * 2); ctx.translate(x, y); ctx.scale(1 + p.takenT * 2, 1 + p.takenT * 2); ctx.translate(-x, -y) }
  const gl = ctx.createRadialGradient(x, y, 0, x, y, ppt * 0.75)
  const glow = { star: 'rgba(255,216,77,0.6)', magnet: 'rgba(255,120,120,0.5)', shield: 'rgba(110,200,255,0.6)', turbo: 'rgba(255,150,60,0.6)' }[p.kind] || 'rgba(255,255,255,0.4)'
  gl.addColorStop(0, glow); gl.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, ppt * 0.75, 0, Math.PI * 2); ctx.fill()
  const k = 1 + Math.sin(g.t * 5 + p.ph) * 0.05
  if (p.kind === 'shield') drawShieldIcon(ctx, x, y, ppt * 0.4 * k)
  else if (p.kind === 'turbo') drawTurboIcon(ctx, x, y, ppt * 0.4 * k, g.t)
  else { const img = A(p.kind); if (img) spr(ctx, img, x, y, ppt, k) }
  ctx.restore()
}

// escudo (azul, com a cruz branca) e turbo (foguetinho laranja com chama) — desenhados em código
export function drawShieldIcon(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y)
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.9, -r * 0.9, r * 0.9, -r * 0.55)
  ctx.quadraticCurveTo(r * 0.9, r * 0.45, 0, r); ctx.quadraticCurveTo(-r * 0.9, r * 0.45, -r * 0.9, -r * 0.55)
  ctx.quadraticCurveTo(-r * 0.9, -r * 0.9, 0, -r); ctx.closePath()
  ctx.fillStyle = '#3d9bff'; ctx.fill(); ctx.lineWidth = Math.max(2, r * 0.16); ctx.strokeStyle = '#ffffff'; ctx.stroke()
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 0.12, -r * 0.55, r * 0.24, r * 1.1); ctx.fillRect(-r * 0.45, -r * 0.2, r * 0.9, r * 0.24)
  ctx.restore()
}
export function drawTurboIcon(ctx, x, y, r, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6)
  ctx.fillStyle = t % 0.2 < 0.1 ? '#ffd84d' : '#ff7a2e' // chama
  ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.6); ctx.lineTo(0, r * (1.2 + (t * 10 % 1) * 0.25)); ctx.lineTo(r * 0.3, r * 0.6); ctx.fill()
  ctx.fillStyle = '#f2f4ff'; ctx.strokeStyle = '#ffffff'
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.45, -r * 0.4, r * 0.35, r * 0.65); ctx.lineTo(-r * 0.35, r * 0.65); ctx.quadraticCurveTo(-r * 0.45, -r * 0.4, 0, -r); ctx.fill()
  ctx.fillStyle = '#ff5a3c'
  ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.2); ctx.lineTo(-r * 0.7, r * 0.75); ctx.lineTo(-r * 0.3, r * 0.65); ctx.fill()
  ctx.beginPath(); ctx.moveTo(r * 0.35, r * 0.2); ctx.lineTo(r * 0.7, r * 0.75); ctx.lineTo(r * 0.3, r * 0.65); ctx.fill()
  ctx.fillStyle = '#3d9bff'; ctx.beginPath(); ctx.arc(0, -r * 0.25, r * 0.2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function drawObstacle(ctx, o, X, Y, ppt, g) {
  const x = X(o.x), y = Y(o.y)
  const cx = x + (o.w * ppt) / 2, cy = y + (o.h * ppt) / 2
  if (o.kind === 'bird') {
    // corvo batendo as asas (2 quadros)
    const img = A(Math.sin(g.t * 14 + o.ph) > 0 ? 'crow-1' : 'crow-2')
    if (img) spr(ctx, img, cx, cy, ppt)
  } else if (o.kind === 'cloud') {
    // nuvem de tempestade: o raio pisca
    const img = A('cloud')
    if (img) {
      const k = (o.w * 1.1) / (img.naturalWidth / APX)
      const ih = (img.naturalHeight / APX) * ppt * k
      const flash = Math.sin(g.t * 5 + o.ph) > 0.6
      ctx.save()
      // só a parte de cima (a nuvem) sempre; o raio de baixo aparece quando pisca
      const cut = flash ? ih : ih * 0.62
      ctx.beginPath(); ctx.rect(cx - ppt * o.w, y - ppt * 0.35, ppt * o.w * 2, cut); ctx.clip()
      spr(ctx, img, cx, y - ppt * 0.35 + ih / 2, ppt, k)
      ctx.restore()
    }
  } else if (o.kind === 'rocket') {
    if (!o.boom) {
      const img = A('rocket')
      if (img) spr(ctx, img, cx, cy, ppt)
    } else {
      // fogos de artifício (só enfeite)
      const k = o.boomT / 1.4
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r = ppt * 1.6 * Math.min(1, k * 1.8)
        ctx.globalAlpha = Math.max(0, 1 - k)
        ctx.fillStyle = LIGHT_COLORS[i % LIGHT_COLORS.length]
        ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r + k * k * ppt * 0.8), Math.max(2, Math.round(ppt * 0.1)), Math.max(2, Math.round(ppt * 0.1)))
      }
      ctx.globalAlpha = 1
    }
  }
}

// trenó (arte) + 2 renas galopando na frente + PIRB de gorro de Papai Noel sentado no banco
function drawSleigh(ctx, g, x, y, ppt) {
  const s = g.sleigh
  const W = SLEIGH.w * ppt, H = SLEIGH.h * ppt
  const bob = Math.sin(g.t * 5) * ppt * 0.05
  ctx.save()
  if (s.inv > 0 && Math.sin(s.inv * 30) > 0) ctx.globalAlpha = 0.45
  ctx.translate(0, bob)
  const tilt = Math.max(-0.16, Math.min(0.16, s.vy * 0.022))
  ctx.translate(x + W / 2, y + H / 2); ctx.rotate(tilt); ctx.translate(-(x + W / 2), -(y + H / 2))

  const sl = A('sleigh')
  const sw = sl ? (sl.naturalWidth / APX) * ppt : W * 1.35, sh = sl ? (sl.naturalHeight / APX) * ppt : H * 1.7
  const sx0 = x - ppt * 0.5, sy0 = y + H + ppt * 0.04 - sh // esquis no pé da caixa
  // turbo ligado: aura laranja-dourada pulsando atrás do trenó (no último segundo pisca pra avisar que vai acabar)
  const glow = g.turbo > 0 ? (g.turbo < 1 ? (Math.floor(g.turbo * 8) % 2 ? 1 : 0.15) : 0.8 + 0.2 * Math.sin(g.t * 12)) : 0
  if (glow > 0) {
    const gx = x + W * 0.55, gy = y + H * 0.45, gr = ppt * 2.7
    ctx.save()
    ctx.translate(gx, gy); ctx.scale(1.55, 0.8); ctx.translate(-gx, -gy) // aura achatada, do tamanho do trenó + renas
    const au = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr)
    au.addColorStop(0, `rgba(255,236,150,${0.9 * glow})`); au.addColorStop(0.45, `rgba(255,170,60,${0.6 * glow})`); au.addColorStop(1, 'rgba(255,120,30,0)')
    ctx.fillStyle = au; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  // renas na frente (a de trás um quadro adiantado), com as rédeas douradas
  const fr = Math.floor(g.t * 11)
  const rx = sx0 + sw + ppt * 0.15
  const deer = [A(`deer-${(fr % 4) + 1}`), A(`deer-${((fr + 2) % 4) + 1}`)]
  ctx.strokeStyle = '#e8b030'; ctx.lineWidth = Math.max(2, ppt * 0.05)
  ctx.beginPath(); ctx.moveTo(sx0 + sw * 0.86, sy0 + sh * 0.42); ctx.quadraticCurveTo(rx + ppt * 0.6, sy0 + sh * 0.3, rx + ppt * 2.3, y + H * 0.15); ctx.stroke()
  deer.forEach((d, i) => { if (d) spr(ctx, d, rx + ppt * (0.7 + i * 1.45), y + H * 0.05 - i * ppt * 0.06 + Math.sin(g.t * 11 + i * 2) * ppt * 0.04, ppt) })

  // PIRB sentado no banco: do peito pra cima aparece, a lateral do trenó cobre as pernas
  const fi = s.hurt > 0 ? 7 : s.cheer > 0 ? 8 : 0
  const px = sx0 + sw * 0.53, pbase = sy0 + sh * 0.86
  if (ready(pirb)) {
    const fw = pirb.naturalWidth / 9, fh = pirb.naturalHeight
    const ph = (fh / APX) * ppt * 0.95, pw = (fw / APX) * ppt * 0.95
    const top = pbase - ph
    ctx.drawImage(pirb, fi * fw, 0, fw, fh, Math.round(px - pw / 2), Math.round(top), Math.round(pw), Math.round(ph))
    drawSantaHat(ctx, px - pw * 0.02, top + ph * 0.02, pw * 0.56)
  }
  if (glow > 0) { ctx.shadowColor = `rgba(255,190,70,${glow})`; ctx.shadowBlur = ppt * 0.6 } // contorno brilhando no trenó
  if (sl) ctx.drawImage(sl, Math.round(sx0), Math.round(sy0), Math.round(sw), Math.round(sh))
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'

  // brilho mágico atrás do trenó
  for (let i = 0; i < 10; i++) {
    const k = ((g.t * 1.5 + i / 10) % 1)
    ctx.globalAlpha = (1 - k) * 0.85
    ctx.fillStyle = i % 2 ? '#ffd84d' : '#ffffff'
    const d = Math.max(2, Math.round(ppt * 0.07))
    ctx.fillRect(Math.round(sx0 + ppt * 0.2 - k * ppt * 2.4), Math.round(y + H * (0.8 + Math.sin(i * 2.3) * 0.2)), d, d)
  }
  ctx.globalAlpha = 1
  // poderes ligados: ímã (anel vermelho pulsando) e estrela (brilho dourado)
  if (g.magnet > 0) {
    const r = ppt * (1.7 + Math.sin(g.t * 8) * 0.12)
    ctx.globalAlpha = g.magnet < 2 ? 0.25 + 0.25 * Math.sin(g.t * 20) : 0.45
    ctx.strokeStyle = '#ff7a7a'; ctx.lineWidth = Math.max(2, ppt * 0.06); ctx.setLineDash([ppt * 0.2, ppt * 0.14])
    ctx.beginPath(); ctx.arc(x + W / 2, y + H / 2, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([])
    ctx.globalAlpha = 1
  }
  if (g.shield) { // bolha azul em volta do trenó
    const r = ppt * (1.45 + Math.sin(g.t * 4) * 0.05)
    const bg = ctx.createRadialGradient(x + W / 2, y + H / 2, r * 0.6, x + W / 2, y + H / 2, r)
    bg.addColorStop(0, 'rgba(110,200,255,0)'); bg.addColorStop(1, 'rgba(110,200,255,0.35)')
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x + W / 2, y + H / 2, r, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(190,235,255,0.8)'; ctx.lineWidth = Math.max(2, ppt * 0.05)
    ctx.beginPath(); ctx.arc(x + W / 2, y + H / 2, r, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x + W / 2, y + H / 2, r * 0.8, -2.4, -1.6); ctx.stroke()
  }
  if (g.turbo > 0) { // riscos de velocidade e chama atrás
    ctx.globalAlpha = g.turbo < 0.8 ? 0.4 + 0.4 * Math.sin(g.t * 30) : 0.85
    for (let i = 0; i < 9; i++) {
      const k = (g.t * 4 + i * 0.37) % 1
      ctx.fillStyle = i % 3 ? '#ffffff' : '#ffb347'
      ctx.fillRect(Math.round(x - ppt * (0.6 + k * 3.5)), Math.round(y + H * (0.1 + ((i * 0.29) % 1) * 0.9)), Math.round(ppt * (0.9 - k * 0.6)), Math.max(2, Math.round(ppt * 0.05)))
    }
    ctx.fillStyle = Math.floor(g.t * 20) % 2 ? '#ffd84d' : '#ff7a2e'
    ctx.beginPath(); ctx.moveTo(x - ppt * 0.2, y + H * 0.45); ctx.lineTo(x - ppt * (1.1 + Math.sin(g.t * 40) * 0.2), y + H * 0.7); ctx.lineTo(x - ppt * 0.2, y + H * 0.95); ctx.fill()
    ctx.globalAlpha = 1
  }
  if (g.star > 0) {
    for (let i = 0; i < 6; i++) { const a = g.t * 3 + i * Math.PI / 3; drawStar(ctx, x + W / 2 + Math.cos(a) * W * 0.7, y + H / 2 + Math.sin(a) * H * 1.1, ppt * 0.1, '#ffd84d') }
  }
  ctx.restore()
}

function drawSantaHat(ctx, cx, top, w) {
  // gorro vermelho caindo pra trás com pompom branco
  const h = w * 0.75
  ctx.fillStyle = '#d62828'
  ctx.beginPath(); ctx.moveTo(cx - w * 0.5, top + h * 0.55); ctx.quadraticCurveTo(cx - w * 0.1, top - h * 0.55, cx - w * 0.78, top - h * 0.05); ctx.lineTo(cx + w * 0.5, top + h * 0.55); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, cx - w * 0.56, top + h * 0.42, w * 1.12, h * 0.3, h * 0.14); ctx.fill()
  ctx.beginPath(); ctx.arc(cx - w * 0.8, top - h * 0.02, w * 0.14, 0, Math.PI * 2); ctx.fill()
}

function drawSnow(ctx, w, h, g) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  const drift = g.dist * 0.5
  for (const f of flakes) {
    const y = ((f.y * h + g.t * 40 * f.s) % h + h) % h
    const x = (((f.x * w - drift * f.s * 6 + Math.sin(g.t + f.y * 10) * 10) % w) + w) % w
    ctx.beginPath(); ctx.arc(x, y, f.r, 0, Math.PI * 2); ctx.fill()
  }
}
