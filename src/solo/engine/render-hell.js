// Desenhos PROVISÓRIOS do MUNDO 3 (inferno), feitos em código em "pixel grosso" até chegar a arte em pixel:
// diabinho, cão do inferno, alma penada, brasas, respiros de fogo, gelo, presentes-bomba e o chefe SANTAN.
// Tudo em casas (1 = uma casa), como no render.js.
import { VENT } from './hazards.js'
import { FLOOR } from './constants.js'
import { tileAt } from './level.js'
import { IMP, EMBER } from './enemies.js'
import { SANTAN } from './santan.js'
import { sprite, santanFrames, PX_TILE } from './sprites.js'

// pixel art sem suavizar
function blit(ctx, img, x, y, w, h) {
  const sm = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, x, y, w, h)
  ctx.imageSmoothingEnabled = sm
}

const Q = 1 / 24
const qx = (v) => Math.round(v / Q) * Q
const R = (ctx, x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(qx(x), qx(y), Math.max(Q, qx(w)), Math.max(Q, qx(h))) }
export const HELL_ENEMIES = new Set(['imp', 'hound', 'ghost'])

// ---------------------------------------------------------------- bichos
// aviso do diabinho: círculo de fogo roxo/vermelho pulsando no chão + "!" em cima, fechando até ele sair
export function drawImpWarn(ctx, e, time) {
  const cx = e.x + 0.5, cy = e.y + 0.55
  const k = Math.min(1, Math.max(0, 1 - e.hidden / IMP.warn)) // 0 = acabou de sumir, 1 = vai sair
  const pulse = 0.5 + 0.5 * Math.sin(time * (8 + k * 10))
  ctx.save()
  ctx.fillStyle = `rgba(255, 60, 40, ${0.18 + 0.22 * pulse})`
  ctx.beginPath(); ctx.ellipse(cx, cy, 0.42, 0.3, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = `rgba(200, 120, 255, ${0.65 + 0.35 * pulse})`
  ctx.lineWidth = 0.06
  ctx.setLineDash([0.12, 0.09]); ctx.lineDashOffset = -time * 0.8
  const r = 0.62 - 0.22 * k
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.setLineDash([])
  // "!" pulando em cima da casa
  const bob = Math.sin(time * 9) * 0.05
  ctx.fillStyle = `rgba(255, 90, 60, ${0.75 + 0.25 * pulse})`
  ctx.strokeStyle = 'rgba(40, 0, 20, 0.8)'; ctx.lineWidth = 0.04
  ctx.beginPath(); ctx.rect(cx - 0.06, cy - 0.78 + bob, 0.12, 0.3); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.rect(cx - 0.06, cy - 0.42 + bob, 0.12, 0.11); ctx.fill(); ctx.stroke()
  ctx.restore()
  return true
}

export function drawHellEnemy(ctx, e, time) {
  if (!e.alive && e.deathT > 0.6) return
  const dying = e.alive ? 0 : e.deathT / 0.6
  const face = e.dir === 'left' ? -1 : e.dir === 'right' ? 1 : (e.face ?? 1)
  e.face = face
  const feet = e.y + 0.9, cx = e.x + 0.5
  const blink = e.hurtT > 0 && Math.sin(time * 40) > 0
  ctx.save()
  // sombra (a alma penada flutua: sombra pequena)
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath(); ctx.ellipse(cx, feet, e.type === 'ghost' ? 0.18 : 0.28, 0.07, 0, 0, Math.PI * 2); ctx.fill()
  const appear = e.appearT > 0 ? 1 - e.appearT / IMP.appear : 1
  ctx.globalAlpha = (1 - dying) * (blink ? 0.4 : 1) * (e.type === 'ghost' ? 0.78 : 1)
  if (e.type === 'ghost') ctx.translate(cx, feet - 0.12 + Math.sin(time * 3 + e.x) * 0.05)
  else ctx.translate(cx, feet - Math.abs(Math.sin(e.walkT * (e.type === 'hound' ? 16 : 11))) * 0.05)
  ctx.scale(face * appear * (1 + dying * 0.3), appear * (1 - dying * 0.6))
  const W = dying ? '#ffffff' : null
  const c = (col) => W ?? col
  const step = Math.sin(e.walkT * (e.type === 'hound' ? 16 : 11))
  if (e.type === 'imp') {
    // diabinho: vermelho, chifrinhos, olhos amarelos, rabo com ponta de seta e um garfinho
    const red = c('#d9352b'), dark = c('#7a1410'), out = '#2a0606'
    R(ctx, -0.36, -0.42, 0.2, Q * 2, dark); R(ctx, -0.4, -0.5, Q * 3, Q * 3, dark) // rabo
    R(ctx, -0.22, -0.66, 0.44, 0.5, out); R(ctx, -0.2, -0.64, 0.4, 0.46, red)       // corpo/cabeça
    R(ctx, -0.18, -0.78, Q * 3, 0.14, c('#f2e2c0')); R(ctx, 0.11, -0.78, Q * 3, 0.14, c('#f2e2c0')) // chifres
    R(ctx, -0.08, -0.54, Q * 3, Q * 3, '#ffe14a'); R(ctx, 0.08, -0.54, Q * 3, Q * 3, '#ffe14a')     // olhos
    R(ctx, -0.04, -0.52, Q, Q * 2, out); R(ctx, 0.12, -0.52, Q, Q * 2, out)
    R(ctx, -0.06, -0.36, 0.16, Q, out)                                                              // sorriso
    for (const [ox, k] of [[-0.14, 1], [0.06, -1]]) R(ctx, ox + step * k * 0.04, -0.2, 0.08, 0.2, dark) // pernas
    R(ctx, 0.22, -0.7, Q, 0.52, c('#9a9aa8')); R(ctx, 0.18, -0.74, Q * 3, Q, c('#9a9aa8'))             // garfinho
    R(ctx, 0.18, -0.8, Q, Q * 2, c('#9a9aa8')); R(ctx, 0.26, -0.8, Q, Q * 2, c('#9a9aa8'))
  } else if (e.type === 'hound') {
    // cão do inferno: preto, comprido, olhos e boca em brasa, juba de fogo nas costas
    const body = c('#2b1c1c'), dark = c('#140b0b'), fire = c(Math.sin(time * 20) > 0 ? '#ff8a2a' : '#ffc14a')
    R(ctx, -0.46, -0.48, 0.14, Q * 2, dark)                              // rabo
    R(ctx, -0.34, -0.52, 0.56, 0.26, body)                               // corpo
    for (let i = 0; i < 4; i++) R(ctx, -0.3 + i * 0.12, -0.6 - (i % 2) * Q * 2, Q * 2, Q * 3, fire) // juba de fogo
    R(ctx, 0.14, -0.66, 0.3, 0.24, body)                                 // cabeça
    R(ctx, 0.36, -0.5, 0.12, 0.08, body)                                 // focinho
    R(ctx, 0.36, -0.44, 0.12, Q, '#ff5a2a')                              // boca em brasa
    R(ctx, 0.28, -0.6, Q * 2, Q * 2, '#ff3a1a')                          // olho
    R(ctx, 0.16, -0.72, Q * 2, Q * 3, dark)                              // orelha
    for (const [ox, k] of [[-0.3, 1], [-0.16, -1], [0.06, 1], [0.18, -1]]) R(ctx, ox + step * k * 0.04, -0.28, 0.07, 0.28, dark)
  } else {
    // alma penada: lençol azul-claro com a barra ondulando e olhos vazios
    const body = c('#bfe3ff'), dark = c('#7fb0dd')
    R(ctx, -0.26, -0.82, 0.52, 0.6, body)
    R(ctx, -0.2, -0.9, 0.4, Q * 3, body)
    for (let i = 0; i < 4; i++) R(ctx, -0.26 + i * 0.13, -0.24 + (Math.sin(time * 8 + i) > 0 ? 0 : -Q * 2), 0.13, Q * 3, i % 2 ? dark : body)
    R(ctx, -0.12, -0.66, Q * 3, Q * 4, '#1d2a44'); R(ctx, 0.06, -0.66, Q * 3, Q * 4, '#1d2a44')
    R(ctx, -0.04, -0.46, Q * 3, Q * 3, '#1d2a44')
    R(ctx, -0.22, -0.8, Q * 2, Q * 4, 'rgba(255,255,255,0.7)')
  }
  ctx.restore()
}

// ---------------------------------------------------------------- chão
// GELO: azul claro com brilhos e rachaduras finas
export function drawIce(ctx, s) {
  for (const k of s.ice) {
    const [x, y] = k.split(',').map(Number)
    ctx.fillStyle = 'rgba(170, 225, 255, 0.55)'
    ctx.fillRect(x, y, 1, 1)
    R(ctx, x + 0.12, y + 0.2, 0.3, Q, 'rgba(255,255,255,0.7)')
    R(ctx, x + 0.55, y + 0.62, 0.22, Q, 'rgba(255,255,255,0.55)')
    R(ctx, x + 0.3, y + 0.42, Q, 0.2, 'rgba(90, 150, 210, 0.6)')
    const g = (Math.sin(s.time * 2 + x * 1.7 + y * 2.3) + 1) / 2
    R(ctx, x + 0.7, y + 0.18, Q * 2, Q * 2, `rgba(255,255,255,${0.3 + g * 0.6})`)
  }
}

// BRASAS do cão do inferno: carvão em brasa que vai apagando
export function drawEmbers(ctx, s) {
  for (const m of s.embers ?? []) {
    const k = Math.min(1, m.t / EMBER.life)
    const g = ctx.createRadialGradient(m.x + 0.5, m.y + 0.6, 0, m.x + 0.5, m.y + 0.6, 0.45)
    g.addColorStop(0, `rgba(255, 120, 30, ${0.55 * k})`); g.addColorStop(1, 'rgba(255, 40, 0, 0)')
    ctx.fillStyle = g
    ctx.fillRect(m.x, m.y + 0.1, 1, 1)
    for (const [ox, oy] of [[0.28, 0.6], [0.5, 0.72], [0.66, 0.56], [0.4, 0.46]]) R(ctx, m.x + ox, m.y + oy, Q * 3, Q * 2, `rgba(40, 14, 8, ${0.5 + 0.5 * k})`) // carvões
    for (let i = 0; i < 5; i++) {
      const fx = m.x + 0.2 + ((i * 37) % 60) / 100, fy = m.y + 0.3 + ((i * 53) % 50) / 100
      const f = 0.5 + 0.5 * Math.sin(s.time * 14 + i * 2 + m.x)
      R(ctx, fx, fy, Q * 2, Q * 2, `rgba(255, ${150 + f * 90}, 60, ${k})`)
      if (k > 0.4 && f > 0.75) R(ctx, fx, fy - 0.12 - f * 0.08, Q, Q * 2, `rgba(255, 210, 90, ${k * 0.8})`) // faísca subindo
    }
  }
}

// RESPIRO DE FOGO no chão: grade escura; brilha no aviso
export function drawVentFloor(ctx, s) {
  for (const v of s.vents ?? []) {
    const glow = v.state === 'warn' ? 0.45 + 0.45 * Math.sin(s.time * 30) : v.state === 'burst' ? 1 : 0.15 + 0.08 * Math.sin(s.time * 3 + v.x)
    R(ctx, v.x + 0.18, v.y + 0.24, 0.64, 0.56, '#1a0c08')
    for (let i = 0; i < 4; i++) R(ctx, v.x + 0.24 + i * 0.15, v.y + 0.3, Q * 2, 0.44, `rgba(255, 110, 30, ${glow})`)
    R(ctx, v.x + 0.18, v.y + 0.24, 0.64, Q, '#4a2a20')
    if (v.state === 'warn') { // aviso: a cruz inteira esquenta no chão
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (tileAt(s.level, v.x + dx, v.y + dy) !== FLOOR) continue // a labareda só pega em chão livre
        ctx.fillStyle = `rgba(255, 80, 20, ${0.08 + 0.1 * glow})`
        ctx.fillRect(v.x + dx + 0.1, v.y + dy + 0.1, 0.8, 0.8)
      }
    }
  }
}

// a LABAREDA (por cima dos bonecos)
export function drawVentFire(ctx, s) {
  for (const v of s.vents ?? []) {
    if (v.state !== 'burst') continue
    const k = 1 - v.t / VENT.burst
    for (const [x, y] of v.tiles) {
      const main = x === v.x && y === v.y
      const h = (main ? 1.3 : 0.7) * (k < 0.15 ? k / 0.15 : 1 - Math.max(0, k - 0.7) / 0.3)
      for (let i = 0; i < 3; i++) {
        const fl = Math.sin(s.time * 30 + i * 2 + x) * 0.05
        const w = 0.5 - i * 0.13
        R(ctx, x + 0.5 - w / 2 + fl, y + 0.85 - h * (1 - i * 0.2), w, h * (1 - i * 0.2), ['#d9301a', '#ff8a2a', '#ffe27a'][i])
      }
    }
  }
}

// ---------------------------------------------------------------- presentes
// presente-bomba no chão: caixa vermelha com fita dourada; pisca branco perto de explodir
export function drawGift(ctx, b, time) {
  const cx = b.x + 0.5, base = b.y + 0.86
  const hot = b.timer < 0.6 && Math.sin(time * 40) > 0
  const pulse = 1 + 0.06 * Math.sin(time * (8 + (1 - b.timer / b.fuse) * 18))
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath(); ctx.ellipse(cx, base, 0.28, 0.08, 0, 0, Math.PI * 2); ctx.fill()
  ctx.translate(cx, base)
  ctx.scale(pulse, 1 / pulse)
  const art = sprite('gift_bomb')
  if (art) { // arte em pixel (o pavio já está desenhado); perto de explodir pisca claro
    const w = art.naturalWidth / PX_TILE, h = art.naturalHeight / PX_TILE
    if (hot) ctx.filter = 'brightness(2.2)'
    blit(ctx, art, -w / 2, -h + 0.04, w, h)
    ctx.filter = 'none'
    ctx.restore()
    return
  }
  giftBox(ctx, hot, b.seed)
  // pavio aceso saindo do laço
  const f = Math.sin(time * 30) > 0
  R(ctx, 0.08, -0.82, Q * 2, Q * 2, f ? '#ffe27a' : '#ff8a2a')
  ctx.restore()
}
function giftBox(ctx, hot, seed = 0) {
  const red = hot ? '#ffffff' : seed > 0.5 ? '#c8202a' : '#2a8a3a', dark = hot ? '#dddddd' : seed > 0.5 ? '#7a1016' : '#14521e'
  const gold = hot ? '#ffffff' : '#ffd24a'
  R(ctx, -0.3, -0.56, 0.6, 0.56, '#1a0808'); R(ctx, -0.28, -0.54, 0.56, 0.52, red)
  R(ctx, -0.28, -0.12, 0.56, 0.1, dark)
  R(ctx, -0.04, -0.54, 0.08, 0.52, gold); R(ctx, -0.28, -0.36, 0.56, 0.07, gold)
  R(ctx, -0.16, -0.7, 0.14, 0.14, gold); R(ctx, 0.02, -0.7, 0.14, 0.14, gold) // laço
}

// presentes voando (arco por cima de tudo) e a sombra no chão onde vão cair
export function drawFlyingGifts(ctx, s) {
  for (const g of s.gifts ?? []) {
    if (g.t < 0) continue
    const k = Math.min(1, g.t / g.dur)
    const tx = g.x + 0.5, ty = g.y + 0.86
    ctx.fillStyle = `rgba(0, 0, 0, ${0.15 + k * 0.3})`
    ctx.beginPath(); ctx.ellipse(tx, ty, 0.12 + k * 0.16, 0.05 + k * 0.05, 0, 0, Math.PI * 2); ctx.fill()
    const x = g.x0 + (tx - g.x0) * k, y = g.y0 + (ty - g.y0) * k - Math.sin(k * Math.PI) * 2.2
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(k * 6 * (g.seed > 0.5 ? 1 : -1))
    ctx.scale(0.8, 0.8)
    const art = sprite('gift_bomb')
    if (art) { const w = art.naturalWidth / PX_TILE, h = art.naturalHeight / PX_TILE; blit(ctx, art, -w / 2, -h / 2, w, h) } else giftBox(ctx, false, g.seed)
    ctx.restore()
  }
}

// ---------------------------------------------------------------- chefe
// a FORNALHA no meio da oficina: arde forte na entrada do Santan e fica em brasa depois (enfeite)
export function drawFurnace(ctx, s) {
  const b = s.boss
  const cx = s.level.cols / 2, cy = s.level.rows / 2 + 0.3
  const intro = b.mode === 'intro' ? Math.min(1, b.introT / SANTAN.introOpen) : 0
  const k = b.mode === 'intro' ? 0.5 + intro * 0.5 : 0.25
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 1.6)
  g.addColorStop(0, `rgba(255, 200, 80, ${k})`); g.addColorStop(0.5, `rgba(255, 70, 20, ${k * 0.6})`); g.addColorStop(1, 'rgba(120, 0, 0, 0)')
  ctx.fillStyle = g; ctx.fillRect(cx - 1.6, cy - 1.6, 3.2, 3.2)
  R(ctx, cx - 0.7, cy - 0.35, 1.4, 0.7, '#1a0a06')
  for (let i = 0; i < 5; i++) R(ctx, cx - 0.6 + i * 0.27, cy - 0.28, Q * 3, 0.56, `rgba(255, ${100 + 60 * Math.sin(s.time * 6 + i)}, 30, ${0.5 + k * 0.5})`)
}

const SANTAN_H = 2.2
// pose da arte: 0 andando, 1 saco de presentes erguido, 2 investida; FOOT = onde ficam os pés na largura da arte
const santanPose = (b) => (b.mode === 'giftWind' ? 1 : b.mode === 'charge' || b.mode === 'chargeWind' ? 2 : 0)
const SANTAN_FOOT = [0.47, 0.5, 0.4]
function drawSantanBody(ctx, b, time, flash) {
  const c = (col) => (flash ? '#ffffff' : col)
  const mad = b.angry && Math.sin(time * 6) > -0.6
  const skin = c(mad ? '#ff4a3a' : '#d9352b'), skinD = c('#8a1a14'), out = '#1e0606'
  const white = c('#f6f2ea'), coat = c('#b0141c'), coatD = c('#6e0a10'), black = c('#1a1414'), gold = c('#ffd24a')
  const walk = b.mode === 'walk' || b.mode === 'charge' ? Math.sin(b.walkT * (b.mode === 'charge' ? 22 : 9)) : 0
  const P = (x, y, w, h, col) => R(ctx, x, y, w, h, col)
  // rabo com ponta de seta
  P(-0.82, -0.62, 0.3, Q * 3, skinD); P(-0.96, -0.72, 0.16, 0.16, skinD)
  // pernas e botas
  for (const [lx, k] of [[-0.4, 1], [0.06, -1]]) {
    const o = walk * k * 0.06
    P(lx + o, -0.4, 0.26, 0.4, coatD); P(lx + o - 0.04, -0.12, 0.34, 0.14, black)
  }
  // casaco vermelho com a barra branca e o cinto
  P(-0.62, -1.3, 1.16, 0.96, out); P(-0.58, -1.26, 1.08, 0.88, coat)
  P(-0.58, -0.5, 1.08, 0.12, white)
  P(-0.58, -0.86, 1.08, 0.12, black); P(-0.12, -0.88, 0.2, 0.16, gold)
  P(-0.08, -1.26, 0.12, 0.76, white) // botões/abertura
  // cabeça vermelha, barba branca enorme, olhos amarelos
  P(-0.36, -1.86, 0.74, 0.6, out); P(-0.33, -1.83, 0.68, 0.54, skin)
  P(-0.4, -1.5, 0.82, 0.42, white); P(-0.3, -1.12, 0.62, 0.12, white); P(-0.16, -1.02, 0.34, 0.1, white) // barba
  P(-0.1, -1.46, 0.3, 0.06, skinD) // boca (sorriso torto)
  P(-0.16, -1.7, Q * 3, Q * 3, '#ffe14a'); P(0.14, -1.7, Q * 3, Q * 3, '#ffe14a')
  P(-0.14, -1.68, Q, Q * 2, out); P(0.16, -1.68, Q, Q * 2, out)
  P(-0.2, -1.76, 0.14, Q, out); P(0.1, -1.76, 0.14, Q, out) // sobrancelhas bravas
  // chifres saindo do gorro
  P(-0.42, -2.0, Q * 3, 0.2, c('#f2e2c0')); P(0.34, -2.0, Q * 3, 0.2, c('#f2e2c0'))
  // gorro de Natal caído pra trás, com pompom
  P(-0.36, -2.0, 0.72, 0.16, white)
  P(-0.3, -2.22, 0.6, 0.24, coat); P(-0.5, -2.3, 0.3, 0.14, coat); P(-0.66, -2.3, 0.18, 0.18, white)
  // braço com o tridente (pra frente)
  P(0.42, -1.12, 0.26, 0.14, coat); P(0.6, -1.1, 0.12, 0.12, skin)
  P(0.62, -1.9, Q * 2, 1.4, c('#3a3a44'))
  P(0.5, -1.96, 0.3, Q * 2, c('#3a3a44')); P(0.5, -2.08, Q * 2, 0.14, c('#3a3a44')); P(0.62, -2.12, Q * 2, 0.18, c('#3a3a44')); P(0.74, -2.08, Q * 2, 0.14, c('#3a3a44'))
  // saco de presentes nas costas (some quando está erguido)
  if (b.mode !== 'giftWind') { P(-0.84, -1.5, 0.4, 0.62, out); P(-0.82, -1.48, 0.36, 0.58, c('#8a6a3a')); P(-0.74, -1.56, 0.2, 0.1, c('#5a4020')) }
}

export function drawSantan(ctx, b, time) {
  if (!b.alive && b.deathT > 1.4) return
  if (b.mode === 'intro' && b.introT < SANTAN.introOpen) return // ainda dentro da fornalha
  const dying = b.alive ? 0 : b.deathT / 1.4
  const appear = b.mode === 'intro' ? Math.min(1, (b.introT - SANTAN.introOpen) / 0.8) : 1
  const flash = b.hurtT > 0 && Math.sin(time * 40) > 0
  const tremble = b.mode === 'chargeWind' || b.mode === 'giftWind' ? Math.sin(time * 90) * 0.04 : 0
  const sway = b.mode === 'stun' ? Math.sin(time * 7) * 0.07 : 0
  const bob = b.mode === 'walk' ? Math.abs(Math.sin(b.walkT * 5)) * -0.04 : 0
  const face = b.face > 0 ? 1 : -1
  const feetX = b.x + 0.5, feetY = b.y + 0.5 + 0.85
  const paint = (ox, oy, alpha) => {
    ctx.save()
    ctx.translate(feetX + tremble + ox, feetY + bob + oy)
    ctx.globalAlpha = alpha * appear * (1 - dying)
    ctx.fillStyle = 'rgba(0,0,0,0.3)'
    ctx.beginPath(); ctx.ellipse(0, 0, 0.8, 0.15, 0, 0, Math.PI * 2); ctx.fill()
    ctx.rotate(sway + dying * 1.2)
    ctx.scale(face * (1 - dying * 0.4), (1 - dying * 0.4) * appear)
    const frames = santanFrames()
    if (frames) {
      const pose = santanPose(b), img = frames[pose]
      const w = img.naturalWidth / PX_TILE, h = img.naturalHeight / PX_TILE
      const mad = b.angry && Math.sin(time * 6) > -0.6
      ctx.filter = flash ? 'brightness(3)' : mad ? 'sepia(0.4) saturate(1.6) hue-rotate(-20deg)' : 'none'
      blit(ctx, img, -SANTAN_FOOT[pose] * w, -h, w, h)
      ctx.filter = 'none'
    } else drawSantanBody(ctx, b, time, flash)
    ctx.restore()
  }
  if (b.mode === 'charge' && b.dash) { paint(-b.dash.dx * 1.0, -b.dash.dy * 1.0, 0.15); paint(-b.dash.dx * 0.5, -b.dash.dy * 0.5, 0.28) }
  paint(0, 0, 1)
  // saco erguido sobre a cabeça (aviso dos presentes; a arte em pixel já tem o saco na pose 2)
  if (b.mode === 'giftWind' && !santanFrames()) {
    const k = 1 - b.t / SANTAN.giftWind
    const sx = feetX - 0.25, sy = feetY - SANTAN_H - 0.3 - k * 0.3
    R(ctx, sx - 0.32, sy - 0.5, 0.64, 0.6, '#1e0606'); R(ctx, sx - 0.3, sy - 0.48, 0.6, 0.56, '#8a6a3a')
    R(ctx, sx - 0.12, sy - 0.6, 0.24, 0.14, '#5a4020')
    for (let i = 0; i < 3; i++) R(ctx, sx - 0.2 + i * 0.16, sy - 0.74 - (i % 2) * 0.06, 0.12, 0.12, ['#c8202a', '#ffd24a', '#2a8a3a'][i])
  }
  // anel de fogo (invencível, enquanto os diabinhos atacam)
  if (b.mode === 'shield') {
    const n = 14, r = 1.35
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + time * 1.5
      const fx = feetX + Math.cos(a) * r, fy = feetY - 0.7 + Math.sin(a) * r * 0.55
      const h = 0.3 + 0.12 * Math.sin(time * 18 + i)
      R(ctx, fx - 0.09, fy - h, 0.18, h, '#ff5a1a'); R(ctx, fx - 0.05, fy - h * 0.7, 0.1, h * 0.7, '#ffd24a')
    }
  }
  // tonto: estrelinhas girando em volta da cabeça
  if (b.mode === 'stun') {
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + (i * Math.PI * 2) / 3
      const sx = feetX + Math.cos(a) * 0.55, sy = feetY - SANTAN_H - 0.1 + Math.sin(a) * 0.16
      R(ctx, sx - Q * 3, sy - Q, Q * 6, Q * 2, '#ffe27a'); R(ctx, sx - Q, sy - Q * 3, Q * 2, Q * 6, '#ffe27a')
    }
  }
}
