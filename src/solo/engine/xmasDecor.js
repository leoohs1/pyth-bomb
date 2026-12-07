// Solo de NATAL (decoração leve, só desenho: não muda regra nenhuma do jogo).
//  * gorro de Papai Noel no herói (src/santaHat.js, o mesmo do PYTH HQ)
//  * pisca-pisca pendurado nas paredes da borda da arena
//  * guirlandas na parede de cima
// Liga sozinho até 6 de janeiro. Testes: /solo?xmas=1 força ligado, /solo?xmas=0 desliga.
import { drawHat } from '../../santaHat.js'

const Q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('xmas') : null
export const SOLO_XMAS = Q === '1' ? true : Q === '0' ? false : Date.now() < Date.parse('2027-01-07T03:00:00Z')

// o gorro em cima do capacete. (0, top) = alto da cabeça no desenho do herói; w e h = tamanho do desenho
export function drawHeroHat(ctx, w, h, facing, time) {
  drawHat(ctx, 0, -h * 0.94, h * 0.5, facing, time)
}

const BULBS = ['#ff4d5e', '#ffd166', '#5ee08a', '#5cc8ff', '#ff8ad8']

// um fio caído entre dois pontos com lampadinhas no meio de cada "barriga"
function strand(ctx, pts, time, phase) {
  ctx.strokeStyle = 'rgba(25, 40, 22, 0.9)'
  ctx.lineWidth = 0.045
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i]
    const sag = 0.16
    const nx = ay === by ? 0 : 1, ny = ay === by ? 1 : 0 // fio na horizontal cai pra baixo; na vertical, pra dentro
    ctx.quadraticCurveTo((ax + bx) / 2 + nx * sag * pts.dir, (ay + by) / 2 + ny * sag, bx, by)
  }
  ctx.stroke()
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i]
    const vertical = ax === bx
    const mx = (ax + bx) / 2 + (vertical ? 0.08 * pts.dir : 0), my = (ay + by) / 2 + (vertical ? 0 : 0.08)
    const n = i + phase
    const on = Math.floor(time * 2.2 + n) % 3 !== 0 // pisca em ondinhas
    const col = BULBS[n % BULBS.length]
    if (on) {
      const g = ctx.createRadialGradient(mx, my + 0.07, 0, mx, my + 0.07, 0.32)
      g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00')
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(mx, my + 0.07, 0.32, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = '#2b2b2b'
    ctx.fillRect(mx - 0.035, my - 0.02, 0.07, 0.05)
    ctx.fillStyle = on ? col : col + '66'
    ctx.beginPath(); ctx.ellipse(mx, my + 0.08, 0.06, 0.085, 0, 0, Math.PI * 2); ctx.fill()
    if (on) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(mx - 0.03, my + 0.04, 0.025, 0.03) }
  }
}

function wreath(ctx, cx, cy, time) {
  const r = 0.27
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    ctx.fillStyle = i % 2 ? '#1f7a3a' : '#2e9c4c'
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.11, 0, Math.PI * 2); ctx.fill()
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4
    ctx.fillStyle = Math.floor(time * 1.5 + i) % 4 ? '#e8303f' : '#ffd166'
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.045, 0, Math.PI * 2); ctx.fill()
  }
  // laço vermelho embaixo
  ctx.fillStyle = '#d42a2a'
  const by = cy + r + 0.02
  ctx.beginPath(); ctx.moveTo(cx, by); ctx.lineTo(cx - 0.15, by - 0.09); ctx.lineTo(cx - 0.15, by + 0.09); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(cx, by); ctx.lineTo(cx + 0.15, by - 0.09); ctx.lineTo(cx + 0.15, by + 0.09); ctx.closePath(); ctx.fill()
  ctx.fillRect(cx - 0.05, by + 0.02, 0.04, 0.16); ctx.fillRect(cx + 0.01, by + 0.02, 0.04, 0.14)
  ctx.beginPath(); ctx.arc(cx, by, 0.05, 0, Math.PI * 2); ctx.fill()
}

// pisca-pisca em volta da arena (nas paredes da borda) + guirlandas na parede de cima
export function drawXmasDecor(ctx, cols, rows, time) {
  ctx.save()
  const top = []; for (let x = 0.5; x <= cols - 0.5; x += 1) top.push([x, 0.62]); top.dir = 1
  const bot = []; for (let x = 0.5; x <= cols - 0.5; x += 1) bot.push([x, rows - 0.86]); bot.dir = 1
  const left = []; for (let y = 1.0; y <= rows - 1.2; y += 1) left.push([0.7, y]); left.dir = 1
  const right = []; for (let y = 1.0; y <= rows - 1.2; y += 1) right.push([cols - 0.7, y]); right.dir = -1
  strand(ctx, left, time, 2)
  strand(ctx, right, time, 4)
  strand(ctx, top, time, 0)
  strand(ctx, bot, time, 1)
  const mid = Math.floor(cols / 2)
  for (const x of [3, mid, cols - 4]) wreath(ctx, x + 0.5, 0.36, time)
  ctx.restore()
}
