// Gorro de Papai Noel desenhado em código (sem imagem): usado no PYTH HQ e no Solo de Natal.
// o gorro de Natal: cone vermelho caído pro lado, faixa branca e pompom. (cx, top) = topo da cabeça.
export function drawHat(ctx, cx, top, w, dir = 'down', t = 0) {
  const side = dir === 'left' ? 1 : dir === 'right' ? -1 : 1   // a ponta cai pra trás de quem anda de lado
  const bw = w * 0.62, bh = w * 0.16
  const sway = Math.sin(t * 3) * w * 0.03
  ctx.save()
  ctx.fillStyle = '#d42a2a'
  ctx.beginPath()
  ctx.moveTo(cx - bw / 2, top + bh * 0.4)
  ctx.quadraticCurveTo(cx - bw * 0.1, top - w * 0.42, cx + side * (bw * 0.62) + sway, top - w * 0.18)
  ctx.quadraticCurveTo(cx + bw * 0.15, top - w * 0.16, cx + bw / 2, top + bh * 0.4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.beginPath()
  ctx.moveTo(cx + bw * 0.05, top + bh * 0.3)
  ctx.quadraticCurveTo(cx + bw * 0.2, top - w * 0.12, cx + side * (bw * 0.62) + sway, top - w * 0.18)
  ctx.quadraticCurveTo(cx + bw * 0.3, top - w * 0.06, cx + bw / 2, top + bh * 0.4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#f4f1ea'
  const r = bh / 2
  ctx.beginPath()
  ctx.roundRect ? ctx.roundRect(cx - bw / 2 - r * 0.3, top + bh * 0.1, bw + r * 0.6, bh, r) : ctx.rect(cx - bw / 2, top + bh * 0.1, bw, bh)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx + side * (bw * 0.64) + sway, top - w * 0.18, w * 0.09, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
