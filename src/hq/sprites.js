// PYTH HQ — imagens: os heróis andando (4 direções, 2 quadros, os mesmos do Solo), versão cinza (offline),
// o Marine Vermelho (o Blue Marine do Solo pintado de vermelho, no código) e o gorro de Natal desenhado.
import { HEROES } from '../pvp/heroes.js'

const cache = new Map()
function img(src) {
  if (cache.has(src)) return cache.get(src)
  const im = new Image()
  im.src = src
  cache.set(src, im)
  return im
}
const ready = (im) => im && im.complete && im.naturalWidth > 0

export const DIRS = ['down', 'up', 'left', 'right']
export const dirName = (c) => ({ u: 'up', d: 'down', l: 'left', r: 'right' })[c] || c || 'down'

export function loadSprites() {
  for (const h of HEROES) {
    img(h.img)
    for (const d of DIRS) for (const f of [1, 2]) img(`/solo/pixel/${h.id}-${d}${f}.png`)
  }
  img('/solo/pixel/marine.png')
}

export function heroFrame(hero, dir = 'down', moving = false, t = 0) {
  const f = moving ? (Math.floor(t / 0.16) % 2) + 1 : 1
  const im = img(`/solo/pixel/${hero}-${dir}${f}.png`)
  if (ready(im)) return im
  const st = img(HEROES.find((h) => h.id === hero)?.img || HEROES[0].img)
  return ready(st) ? st : null
}

// cópia pintada (cinza = offline; vermelho = Marine) feita uma vez por imagem
const painted = new Map()
function paint(im, key, fn) {
  if (!ready(im)) return null
  const k = im.src + '|' + key
  if (painted.has(k)) return painted.get(k)
  const c = document.createElement('canvas')
  c.width = im.naturalWidth; c.height = im.naturalHeight
  const x = c.getContext('2d')
  x.drawImage(im, 0, 0)
  const d = x.getImageData(0, 0, c.width, c.height)
  const a = d.data
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) fn(a, i)
  x.putImageData(d, 0, 0)
  painted.set(k, c)
  return c
}

export const grayOf = (im) => paint(im, 'gray', (a, i) => { const v = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) * 0.75 + 20; a[i] = v; a[i + 1] = v; a[i + 2] = v + 12 })

// azul vira vermelho (troca R e B onde o azul manda); o resto da farda fica
export function redMarine() {
  return paint(img('/solo/pixel/marine.png'), 'red', (a, i) => {
    const r = a[i], g = a[i + 1], b = a[i + 2]
    if (b > r + 15 && b >= g) { a[i] = Math.min(255, b * 1.05); a[i + 1] = g * 0.55; a[i + 2] = r * 0.6 }
  })
}

export { drawHat } from '../santaHat.js' // o gorro de Natal (mora em src/santaHat.js: o Solo usa também)

export { ready }
