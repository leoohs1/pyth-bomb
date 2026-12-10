// Efeitos visuais do modo Solo ("game feel"): partículas, luzes e fumaça nas bordas, flash.
// Só visual — não muda nenhuma regra. O jogo avisa os momentos importantes em `state.events`
// (game.js) e aqui eles viram efeito. Tudo em casas (1 = uma casa), como no render.js.
import { WALL } from './constants.js'
import { tileAt } from './level.js'
import { decoSprite, isPixel, PX_TILE, STYLE } from './sprites.js'

// tamanho da decoração: arte pixel no tamanho nativo; pintada na largura pedida
const decoSize = (img, wantW) => (isPixel(img)
  ? [img.naturalWidth / PX_TILE, img.naturalHeight / PX_TILE]
  : [wantW, wantW * img.naturalHeight / img.naturalWidth])
// desenha sem suavizar quando é pixel art
function put(ctx, img, x, y, w, h) {
  const smooth = ctx.imageSmoothingEnabled
  if (isPixel(img)) ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, x, y, w, h)
  ctx.imageSmoothingEnabled = smooth
}

const parts = []        // partículas soltas
const scorch = []       // marcas de queimado no chão (somem devagar)
let flash = 0           // clarão da tela inteira (quando o jogador é atingido)
let ambient = null      // decoração das bordas da fase atual
let ambientLevel = null

const rand = (a, b) => a + Math.random() * (b - a)

// texto que sobe do item pego (o que ele faz) e avisos grandes (chefe se transformando)
const PU_LABEL = { bomb: '+1 BOMB', fire: '+1 FIRE', speed: 'SPEED UP', shield: 'SHIELD', kick: 'KICK', detonator: 'DETONATOR' }
const PU_MAX = { bomb: 'BOMBS MAX', fire: 'FIRE MAX', speed: 'SPEED MAX' }
const TEXT_FONT = STYLE === 'pixel' ? '32px "Press Start 2P", monospace' : '900 32px Inter, system-ui, sans-serif'

function add(p) {
  if (parts.length < 400) parts.push({ age: 0, z: 0, vz: 0, rot: 0, vr: 0, ...p })
}

// ---- reação aos avisos do jogo
export function consumeEvents(s) {
  for (const ev of s.events) {
    const cx = ev.x + 0.5, cy = ev.y + 0.5
    if (ev.type === 'bombPlaced') {
      add({ kind: 'ring', x: cx, y: cy + 0.3, life: 0.35, color: '200, 140, 255' })
    } else if (ev.type === 'explode') {
      // faíscas douradas correndo pelos braços da cruz
      for (let i = 0; i < 16; i++) {
        const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][i % 4]
        const sp = rand(2.5, 3 + ev.range * 1.6)
        add({
          kind: 'spark', x: cx, y: cy, life: rand(0.25, 0.5),
          vx: dir[0] * sp + rand(-0.6, 0.6), vy: dir[1] * sp + rand(-0.6, 0.6),
          color: Math.random() < 0.7 ? '255, 214, 102' : '255, 255, 255',
        })
      }
      add({ kind: 'ring', x: cx, y: cy, life: 0.3, color: '255, 255, 255', big: true })
      add({ kind: 'burst', x: cx, y: cy, life: 0.14 }) // clarão branco no centro
      // fumaça subindo e marca de queimado em cada casa que pegou fogo agora
      for (const f of s.flames) {
        if (f.t < 0.4) continue // só as chamas novas desta explosão
        if (!scorch.some((m) => m.x === f.x && m.y === f.y)) scorch.push({ x: f.x, y: f.y, t: 0, r: rand(0.32, 0.42) })
        else scorch.find((m) => m.x === f.x && m.y === f.y).t = 0
        if (Math.random() < 0.6) add({ kind: 'smoke', x: f.x + 0.5 + rand(-0.2, 0.2), y: f.y + 0.5, life: rand(0.7, 1.1), vx: rand(-0.15, 0.15), vy: -rand(0.3, 0.6), size: rand(0.16, 0.26) })
      }
    } else if (ev.type === 'powerup') {
      add({ kind: 'ring', x: cx, y: cy, life: 0.4, color: '255, 230, 150', big: true })
      add({ kind: 'text', text: (ev.max && PU_MAX[ev.kind]) || PU_LABEL[ev.kind] || '', x: cx, y: cy - 0.55, vy: -0.55, life: 1.2, color: ev.max ? '#ffcf6b' : '#ffffff' })
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.3, 0.5), vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, color: '255, 240, 180' })
      }
    } else if (ev.type === 'powerupGone') {
      // item que o fogo queimou: faíscas laranja e fumaça. Item que acabou o tempo: só um sopro de poeira e um anel apagando.
      if (ev.burned) {
        for (let i = 0; i < 9; i++) {
          const a = rand(0, Math.PI * 2), sp = rand(1.2, 2.6)
          add({ kind: 'spark', x: cx, y: cy, life: rand(0.25, 0.45), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: Math.random() < 0.6 ? '255, 170, 70' : '255, 235, 170' })
        }
        add({ kind: 'ring', x: cx, y: cy, life: 0.3, color: '255, 150, 60', big: true })
        for (let i = 0; i < 3; i++) add({ kind: 'smoke', x: cx + rand(-0.15, 0.15), y: cy, life: rand(0.6, 0.9), vx: rand(-0.15, 0.15), vy: -rand(0.3, 0.6), size: rand(0.14, 0.22) })
      } else {
        add({ kind: 'ring', x: cx, y: cy, life: 0.35, color: '200, 200, 210', big: false })
        for (let i = 0; i < 4; i++) add({ kind: 'dust', x: cx + rand(-0.2, 0.2), y: cy + rand(-0.1, 0.2), life: rand(0.35, 0.55), size: rand(0.12, 0.2) })
      }
    } else if (ev.type === 'blockBroken') {
      // pedaços voando + poeira + faísca
      for (let i = 0; i < 5; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(1, 2.4)
        add({
          kind: 'chunk', x: cx, y: cy, life: rand(0.45, 0.7), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6,
          vz: rand(2, 3.5), rot: rand(0, 6), vr: rand(-12, 12), size: rand(0.1, 0.17),
          color: s.tileset === 'military' ? '#6f6a32' : '#a5582b',
        })
      }
      for (let i = 0; i < 4; i++) add({ kind: 'dust', x: cx + rand(-0.25, 0.25), y: cy + rand(-0.1, 0.3), life: rand(0.4, 0.6), size: rand(0.15, 0.25) })
      add({ kind: 'spark', x: cx, y: cy, life: 0.2, vx: rand(-1, 1), vy: rand(-2, -1), color: '255, 230, 150' })
    } else if (ev.type === 'enemyHit') {
      for (let i = 0; i < (ev.killed ? 10 : 5); i++) {
        const a = rand(0, Math.PI * 2), sp = rand(1.5, 3)
        add({ kind: 'spark', x: cx, y: cy - 0.2, life: rand(0.2, 0.4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: '255, 255, 255' })
      }
      if (ev.killed) add({ kind: 'ring', x: cx, y: cy, life: 0.35, color: '140, 190, 255', big: true })
    } else if (ev.type === 'bombhead') {
      // o corpo do esqueleto se desfaz: ossos voando e poeira (só a cabeça fica)
      for (let i = 0; i < 9; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(1, 2.4)
        add({ kind: 'chunk', x: cx, y: cy, life: rand(0.5, 0.8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rand(2, 4), rot: rand(0, 6), vr: rand(-14, 14), size: rand(0.1, 0.16), color: '#e8dcc0' })
      }
      for (let i = 0; i < 5; i++) add({ kind: 'dust', x: cx + rand(-0.25, 0.25), y: cy + rand(-0.1, 0.3), life: rand(0.4, 0.6), size: rand(0.15, 0.25) })
    } else if (ev.type === 'bossIntro') {
      // o CHOP salta do buraco: splash grande, jatinhos d'água e o nome dele
      add({ kind: 'ring', x: cx, y: cy, life: 0.8, color: '170, 225, 255', big: true })
      add({ kind: 'ring', x: cx, y: cy, life: 1.2, color: '255, 255, 255', big: true })
      for (let i = 0; i < 28; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(2, 4.5)
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.5, 0.9), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0.5, 2), color: Math.random() < 0.6 ? '170, 225, 255' : '255, 255, 255' })
      }
      add({ kind: 'text', text: ev.text ?? 'CHOP', x: cx, y: cy - 1.8, vy: -0.2, life: 2.4, color: ev.color ?? '#ffd24a', big: true })
    } else if (ev.type === 'bossDive') {
      // o CHOP mergulha: splash grande e gotas
      add({ kind: 'ring', x: cx, y: cy, life: 0.7, color: '170, 225, 255', big: true })
      for (let i = 0; i < 20; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(1.5, 3.5)
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.4, 0.8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0.5, 1.5), color: '190, 235, 255' })
      }
    } else if (ev.type === 'jetWarn') {
      add({ kind: 'ring', x: cx, y: cy, life: 0.5, color: '150, 220, 255', big: true }) // a água começa a borbulhar
    } else if (ev.type === 'jetBurst') {
      // o jato estoura: anel e gotas voando pra cima
      add({ kind: 'ring', x: cx, y: cy, life: 0.45, color: '200, 240, 255', big: true })
      for (let i = 0; i < 14; i++) {
        const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), sp = rand(2, 4.2)
        add({ kind: 'spark', x: cx + rand(-0.3, 0.3), y: cy, life: rand(0.4, 0.8), vx: Math.cos(a) * sp * 0.6, vy: Math.sin(a) * sp, color: Math.random() < 0.6 ? '170, 225, 255' : '255, 255, 255' })
      }
    } else if (ev.type === 'frenzy') {
      // o CHOP vai disparar: anel vermelho e o aviso por cima dele
      add({ kind: 'ring', x: cx, y: cy, life: 0.6, color: '255, 90, 90', big: true })
      add({ kind: 'text', text: s.boss?.kind === 'shark' || !s.boss?.kind ? 'FRENZY!' : 'CHARGE!', x: cx, y: cy - 1.6, vy: -0.25, life: 1.1, color: '#ff5a5a', big: true })
    } else if (ev.type === 'bossCrash') {
      // bateu na parede/caixa: pancada, poeira e pedaços voando
      add({ kind: 'ring', x: cx, y: cy, life: 0.5, color: '255, 255, 255', big: true })
      add({ kind: 'burst', x: cx, y: cy, life: 0.14 })
      for (let i = 0; i < 12; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(1.5, 3.5)
        add({ kind: 'chunk', x: cx, y: cy, life: rand(0.45, 0.8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rand(2, 4), rot: rand(0, 6), vr: rand(-12, 12), size: rand(0.1, 0.17), color: '#7a4a24' })
      }
      for (let i = 0; i < 6; i++) add({ kind: 'dust', x: cx + rand(-0.5, 0.5), y: cy + rand(-0.4, 0.4), life: rand(0.4, 0.7), size: rand(0.18, 0.3) })
    } else if (ev.type === 'collectors') {
      add({ kind: 'text', text: ({ planck: 'RAPTORS!', santan: 'HELLHOUNDS!' })[s.boss?.kind] ?? 'DEBT COLLECTORS!', x: cx, y: cy - 1.8, vy: -0.2, life: 2.2, color: '#ffe7a0', big: true })
    } else if (ev.type === 'itemDrop') {
      // um item caiu na arena: anel dourado e faíscas
      add({ kind: 'ring', x: cx, y: cy, life: 0.5, color: '255, 230, 150', big: true })
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.3, 0.5), vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, color: '255, 240, 180' })
      }
    } else if (ev.type === 'shieldBreak') {
      // escudo quebrando: anel azul + cacos de vidro voando
      add({ kind: 'ring', x: cx, y: cy - 0.1, life: 0.45, color: '150, 230, 255', big: true })
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, sp = rand(2, 3.2)
        add({ kind: 'spark', x: cx, y: cy - 0.1, life: rand(0.3, 0.5), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: '190, 240, 255' })
      }
    } else if (ev.type === 'kick') {
      for (let i = 0; i < 3; i++) add({ kind: 'dust', x: cx + rand(-0.2, 0.2), y: cy + 0.3, life: rand(0.3, 0.45), size: rand(0.1, 0.16) })
    } else if (ev.type === 'bossEnrage') {
      // transformação do chefe: anel roxo grande, faíscas e o aviso por cima
      add({ kind: 'ring', x: cx, y: cy, life: 0.7, color: '200, 130, 255', big: true })
      add({ kind: 'ring', x: cx, y: cy, life: 1.1, color: '200, 130, 255', big: true })
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, sp = rand(2.5, 4)
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.4, 0.7), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: '214, 160, 255' })
      }
      add({ kind: 'text', text: 'ENRAGED!', x: cx, y: cy - 1.3, vy: -0.25, life: 1.8, color: '#e2b5ff', big: true })
    } else if (ev.type === 'rockHit') {
      // MUNDO 2: a pedra de lava bate no chão: pancada, brasas e poeira escura
      add({ kind: 'ring', x: cx, y: cy, life: 0.4, color: '255, 140, 60', big: true })
      add({ kind: 'burst', x: cx, y: cy, life: 0.1 })
      for (let i = 0; i < 9; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(1.2, 3)
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.3, 0.6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0.3, 1), color: Math.random() < 0.6 ? '255, 130, 40' : '255, 220, 120' })
      }
      for (let i = 0; i < 5; i++) add({ kind: 'chunk', x: cx, y: cy, life: rand(0.4, 0.7), vx: rand(-2, 2), vy: rand(-1.2, 1.2), vz: rand(2, 3.5), rot: rand(0, 6), vr: rand(-12, 12), size: rand(0.1, 0.16), color: '#3b2a26' })
      for (let i = 0; i < 4; i++) add({ kind: 'dust', x: cx + rand(-0.3, 0.3), y: cy + rand(-0.1, 0.3), life: rand(0.4, 0.7), size: rand(0.16, 0.26) })
    } else if (ev.type === 'hatch') {
      // o ovo choca: cascas voando e o aviso
      for (let i = 0; i < 8; i++) add({ kind: 'chunk', x: cx, y: cy, life: rand(0.4, 0.7), vx: rand(-2, 2), vy: rand(-1.5, 1), vz: rand(2, 3.5), rot: rand(0, 6), vr: rand(-12, 12), size: rand(0.08, 0.14), color: '#efe6c8' })
      add({ kind: 'ring', x: cx, y: cy, life: 0.4, color: '255, 245, 210', big: true })
      add({ kind: 'text', text: 'HATCHED!', x: cx, y: cy - 0.9, vy: -0.4, life: 1, color: '#fff3c4' })
    } else if (ev.type === 'trikeStomp') {
      // tricerátops bate o pé: poeira dos dois lados e o aviso
      for (let i = 0; i < 6; i++) add({ kind: 'dust', x: cx + rand(-0.35, 0.35), y: cy + 0.35, life: rand(0.35, 0.6), size: rand(0.12, 0.2) })
      add({ kind: 'text', text: 'CHARGE!', x: cx, y: cy - 1, vy: -0.4, life: 0.9, color: '#ffb36b' })
    } else if (ev.type === 'trikeCharge') {
      add({ kind: 'ring', x: cx, y: cy + 0.2, life: 0.35, color: '255, 190, 120', big: true })
    } else if (ev.type === 'trikeCrash') {
      add({ kind: 'ring', x: cx, y: cy, life: 0.4, color: '255, 230, 160', big: true })
      add({ kind: 'burst', x: cx, y: cy, life: 0.1 })
      for (let i = 0; i < 5; i++) add({ kind: 'dust', x: cx + rand(-0.3, 0.3), y: cy + rand(-0.1, 0.3), life: rand(0.4, 0.7), size: rand(0.16, 0.26) })
      add({ kind: 'text', text: 'BONK!', x: cx, y: cy - 0.9, vy: -0.4, life: 0.9, color: '#fff3c4' })
    } else if (ev.type === 'tazWind') {
      // snow devil começa a girar: neve levantando em volta e o aviso
      for (let i = 0; i < 7; i++) add({ kind: 'steam', x: cx + rand(-0.4, 0.4), y: cy + rand(0.1, 0.4), life: rand(0.35, 0.6), size: rand(0.1, 0.18) })
      add({ kind: 'text', text: 'SPIN!', x: cx, y: cy - 1, vy: -0.4, life: 0.9, color: '#9fe3ff' })
    } else if (ev.type === 'tazGo') {
      add({ kind: 'ring', x: cx, y: cy + 0.2, life: 0.35, color: '170, 230, 255', big: true })
    } else if (ev.type === 'tazBump') {
      add({ kind: 'ring', x: cx, y: cy, life: 0.35, color: '200, 240, 255', big: !!ev.last })
      for (let i = 0; i < 5; i++) add({ kind: 'steam', x: cx + rand(-0.3, 0.3), y: cy + rand(-0.1, 0.3), life: rand(0.35, 0.6), size: rand(0.12, 0.22) })
      if (ev.last) add({ kind: 'text', text: 'DIZZY!', x: cx, y: cy - 0.9, vy: -0.4, life: 0.9, color: '#cfefff' })
    } else if (ev.type === 'raptorScream') {
      // o grito: ondas saindo da cabeça e o aviso (diz quantos ouviram)
      for (let i = 0; i < 3; i++) add({ kind: 'ring', x: cx, y: cy - 0.4, life: 0.4 + i * 0.2, color: '255, 90, 70', big: true })
      add({ kind: 'text', text: ev.called ? `SCREECH! +${ev.called}` : 'SCREECH!', x: cx, y: cy - 1, vy: -0.45, life: 1.1, color: '#ff8a7a' })
    } else if (ev.type === 'eggStrike') {
      // ovo chutado acertou um bicho: cascas voando e o aviso
      for (let i = 0; i < 10; i++) add({ kind: 'chunk', x: cx, y: cy, life: rand(0.4, 0.7), vx: rand(-2.4, 2.4), vy: rand(-1.6, 1), vz: rand(2, 3.5), rot: rand(0, 6), vr: rand(-12, 12), size: rand(0.08, 0.14), color: Math.random() < 0.7 ? '#efe6c8' : '#7fb04a' })
      add({ kind: 'text', text: 'STRIKE!', x: cx, y: cy - 0.9, vy: -0.45, life: 1, color: '#fff3c4', big: true })
    } else if (ev.type === 'vineGrow') {
      for (let i = 0; i < 6; i++) add({ kind: 'chunk', x: cx, y: cy, life: rand(0.3, 0.5), vx: rand(-1.4, 1.4), vy: rand(-1, 0.6), vz: rand(1.5, 2.5), rot: rand(0, 6), vr: rand(-10, 10), size: rand(0.06, 0.11), color: Math.random() < 0.5 ? '#3f8f3a' : '#79c25a' })
    } else if (ev.type === 'laserWarn') {
      add({ kind: 'ring', x: cx, y: cy - 0.7, life: 0.5, color: '255, 140, 230', big: false })
    } else if (ev.type === 'laserFire') {
      add({ kind: 'ring', x: cx, y: cy - 0.7, life: 0.4, color: '255, 200, 245', big: true })
      add({ kind: 'burst', x: cx, y: cy - 0.7, life: 0.12 })
    } else if (ev.type === 'orbWind') {
      add({ kind: 'ring', x: cx, y: cy, life: 0.9, color: '255, 120, 230', big: true })
      add({ kind: 'ring', x: cx, y: cy, life: 1.3, color: '200, 130, 255', big: true })
    } else if (ev.type === 'timeStop') {
      // o tempo para: anéis rosa enormes e o aviso
      for (let i = 0; i < 3; i++) add({ kind: 'ring', x: cx, y: cy, life: 0.6 + i * 0.35, color: '255, 150, 235', big: true })
      add({ kind: 'text', text: 'TIME STOP!', x: cx, y: cy - 1.9, vy: -0.15, life: 2.2, color: '#ff8fe8', big: true })
    } else if (ev.type === 'impPoof') {
      // MUNDO 3: o diabinho some (ou aparece) numa nuvem de fumaça roxa
      for (let i = 0; i < 7; i++) add({ kind: 'dust', x: cx + rand(-0.3, 0.3), y: cy + rand(-0.3, 0.2), life: rand(0.35, 0.6), size: rand(0.16, 0.28) })
      add({ kind: 'ring', x: cx, y: cy, life: 0.35, color: ev.arrive ? '255, 90, 60' : '170, 110, 255', big: false })
      if (!ev.arrive) add({ kind: 'text', text: 'POOF!', x: cx, y: cy - 0.8, vy: -0.4, life: 0.7, color: '#d8b5ff' })
    } else if (ev.type === 'ventBurst') {
      for (let i = 0; i < 8; i++) {
        const a = rand(-Math.PI, 0), sp = rand(1, 2.6)
        add({ kind: 'spark', x: cx, y: cy, life: rand(0.3, 0.6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: Math.random() < 0.6 ? '255, 130, 40' : '255, 220, 120' })
      }
    } else if (ev.type === 'giftWind') {
      add({ kind: 'text', text: 'HO HO HO!', x: cx, y: cy - 2.6, vy: -0.3, life: 1, color: '#ff8a7a', big: true })
    } else if (ev.type === 'giftLand') {
      add({ kind: 'ring', x: cx, y: cy, life: 0.3, color: '255, 210, 80', big: false })
      for (let i = 0; i < 3; i++) add({ kind: 'dust', x: cx + rand(-0.3, 0.3), y: cy + 0.3, life: rand(0.3, 0.5), size: rand(0.1, 0.18) })
    } else if (ev.type === 'playerHit') {
      flash = 0.18
    }
  }
  s.events.length = 0
}

// ---- decoração viva das bordas (canos, luzes piscando, ventilação soltando fumaça, placas
// e a energia roxa da "invasão Pyth"). Por enquanto só no quartel (tileset 'military').
function setupAmbient(level, tileset, decor) {
  if (decor === 'hull') return setupHull(level)
  if (decor === 'tavern') return setupTavern(level)
  if (tileset !== 'military') return []
  const { cols, rows } = level
  const deco = []
  const used = new Set()
  // canos: trechos de 3 casas na parede de cima e na de baixo (um desenho só por trecho)
  for (const y of [0, rows - 1]) {
    for (let x = 1; x < cols - 1; x++) {
      if ((x + (y ? 4 : 0)) % 7 !== 1 || x + 3 > cols - 1) continue
      deco.push({ type: 'pipes', x, y, len: 3 })
      for (let i = 0; i < 3; i++) used.add(x + i + ',' + y)
    }
  }
  const spots = []
  for (let x = 1; x < cols - 1; x++) spots.push([x, 0], [x, rows - 1])
  for (let y = 1; y < rows - 1; y++) spots.push([0, y], [cols - 1, y])
  spots.forEach(([x, y], i) => {
    if (tileAt(level, x, y) !== WALL || used.has(x + ',' + y)) return
    const k = (x * 7 + y * 13) % 9 // sorteio fixo pela posição: o mesmo mapa fica sempre igual
    if (k === 0) deco.push({ type: 'lamp', x, y, phase: i * 1.7 })
    else if (k === 2) deco.push({ type: 'sign', x, y })
    else if (k === 4) deco.push({ type: 'vent', x, y, next: rand(0.5, 3) })
    else if (k === 7 && deco.filter((d) => d.type === 'crack').length < 2) deco.push({ type: 'crack', x, y, next: rand(0.2, 1) })
  })
  // canos primeiro (ficam por trás do resto)
  return deco.sort((a, b) => (a.type === 'pipes' ? -1 : 0) - (b.type === 'pipes' ? -1 : 0))
}

// casco de navio antigo (fase 2): lampiões, escotilhas, portas de canhão e rachaduras com energia roxa nas
// paredes da borda (sorteio fixo pela posição, igual ao quartel)
function setupHull(level) {
  const { cols, rows } = level
  const deco = []
  const spots = []
  for (let x = 1; x < cols - 1; x++) spots.push([x, 0], [x, rows - 1])
  for (let y = 1; y < rows - 1; y++) spots.push([0, y], [cols - 1, y])
  spots.forEach(([x, y], i) => {
    if (tileAt(level, x, y) !== WALL) return
    const k = (x * 7 + y * 13) % 9
    if (k === 0 || k === 5) deco.push({ type: 'lantern', x, y, phase: i * 1.3 })
    else if (k === 2) deco.push({ type: 'porthole', x, y, phase: i * 0.9 })
    else if (k === 4) deco.push({ type: 'cannon', x, y })
    else if (k === 7 && deco.filter((d) => d.type === 'leak').length < 3) deco.push({ type: 'leak', x, y, next: rand(0.2, 1) })
  })
  return deco
}

const TAVERN_WINDOWS = false // janelas redondas na parede: desligadas por enquanto (não pareciam janela); a arte e o código ficam guardados

// decoração da taverna (levels.js decor: 'tavern'): lampiões, janelas pro mar, prateleiras, cartazes, âncoras e redes nas paredes da borda
function setupTavern(level) {
  const { cols, rows } = level
  const deco = []
  const spots = []
  for (let x = 1; x < cols - 1; x++) spots.push([x, 0], [x, rows - 1])
  for (let y = 1; y < rows - 1; y++) spots.push([0, y], [cols - 1, y])
  const count = (t) => deco.filter((d) => d.type === t).length
  spots.forEach(([x, y], i) => {
    if (tileAt(level, x, y) !== WALL) return
    const k = (x * 7 + y * 13) % 9
    const put1 = (type) => deco.push({ type, set: 'tavern', x, y, phase: i * 1.3 })
    if (k === 0 || k === 5) put1('lantern')
    else if (k === 2 && TAVERN_WINDOWS) put1('window')
    else if (k === 4) put1('shelf')
    else if (k === 1 && count('anchor') < 2) put1('anchor')
    else if (k === 7) { const t = (x + y) % 2 ? 'poster' : 'net'; if (count(t) < 3) put1(t) }
  })
  return deco
}

export function update(s, dt) {
  if (ambientLevel !== s.level) { ambient = setupAmbient(s.level, s.tileset, s.decor); ambientLevel = s.level }
  flash = Math.max(0, flash - dt)
  for (const m of scorch) m.t += dt
  for (let i = scorch.length - 1; i >= 0; i--) if (scorch[i].t > SCORCH_TIME) scorch.splice(i, 1)

  // neblina passando devagar pelas bordas (só onde tem decoração: o quartel)
  if (ambient.length && Math.random() < dt * 1.6) {
    const { cols, rows } = s.level
    const side = Math.floor(Math.random() * 4)
    const t = Math.random()
    const [x, y] = [[t * cols, 0.4], [t * cols, rows - 0.4], [0.4, t * rows], [cols - 0.4, t * rows]][side]
    add({ kind: 'fog', x, y, life: rand(3, 4.5), vx: rand(-0.12, 0.12), vy: rand(-0.1, 0.05), size: rand(0.6, 1) })
  }
  for (const d of ambient) {
    if (d.type === 'vent' && (d.next -= dt) <= 0) {
      d.next = rand(1.2, 3.2)
      for (let i = 0; i < 3; i++) add({ kind: 'steam', x: d.x + 0.5 + rand(-0.15, 0.15), y: d.y + 0.35, life: rand(0.9, 1.4), vx: rand(-0.1, 0.1), vy: -rand(0.25, 0.45), size: rand(0.12, 0.2) })
    }
    if ((d.type === 'crack' || d.type === 'leak') && (d.next -= dt) <= 0) {
      d.next = rand(0.25, 0.7)
      add({ kind: 'mote', x: d.x + 0.5 + rand(-0.2, 0.2), y: d.y + 0.5, life: rand(0.8, 1.3), vx: rand(-0.15, 0.15), vy: -rand(0.3, 0.6), size: rand(0.03, 0.06) })
    }
    if ((d.type === 'lamp' || d.type === 'lantern') && Math.random() < dt * 0.15) {
      for (let i = 0; i < 4; i++) add({ kind: 'spark', x: d.x + 0.5, y: d.y + 0.4, life: rand(0.2, 0.4), vx: rand(-1.2, 1.2), vy: rand(-0.4, 1.4), color: '255, 220, 120' })
    }
  }

  for (const p of parts) {
    p.age += dt
    p.x += (p.vx ?? 0) * dt
    p.y += (p.vy ?? 0) * dt
    p.rot += p.vr * dt
    if (p.kind === 'chunk') { p.vz -= 9 * dt; p.z = Math.max(0, p.z + p.vz * dt); p.vx *= 0.96; p.vy *= 0.96 }
    if (p.kind === 'spark') { p.vx *= 0.9; p.vy *= 0.9 }
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].age >= parts[i].life) parts.splice(i, 1)
}

const SCORCH_TIME = 2.5

// luzes e rachaduras desenhadas nas paredes da borda (fica embaixo dos personagens),
// e as marcas de queimado no chão
export function drawAmbient(ctx, time, mood) {
  for (const m of scorch) {
    const a = 0.45 * (1 - m.t / SCORCH_TIME)
    const g = ctx.createRadialGradient(m.x + 0.5, m.y + 0.5, 0, m.x + 0.5, m.y + 0.5, m.r)
    g.addColorStop(0, `rgba(20, 10, 30, ${a})`)
    g.addColorStop(1, 'rgba(20, 10, 30, 0)')
    ctx.fillStyle = g
    ctx.fillRect(m.x, m.y, 1, 1)
  }
  if (!ambient) return
  for (const d of ambient) {
    const cx = d.x + 0.5, cy = d.y + 0.5
    if (d.type === 'lamp') {
      // luz de alerta amarela que pisca; de vez em quando uma pisca roxo (a Pyth chegando)
      const purple = d.phase % 5 < 1
      const on = Math.sin(time * 3 + d.phase) > -0.2
      // Bear Market: as luzes de alerta ficam vermelhas (a roxa continua aparecendo de vez em quando)
      const col = purple ? '190, 110, 255' : mood === 'bear' ? '255, 70, 70' : '255, 196, 60'
      if (on) {
        // poça de luz que "vaza" pro chão em volta
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 1.5)
        g.addColorStop(0, `rgba(${col}, 0.5)`)
        g.addColorStop(0.35, `rgba(${col}, 0.18)`)
        g.addColorStop(1, `rgba(${col}, 0)`)
        ctx.fillStyle = g
        ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3)
        ctx.restore()
      }
      ctx.fillStyle = '#2a2a30'
      ctx.beginPath(); ctx.roundRect(cx - 0.13, cy - 0.13, 0.26, 0.26, 0.06); ctx.fill()
      ctx.fillStyle = on ? `rgb(${col})` : '#5a4a2a'
      ctx.beginPath(); ctx.arc(cx, cy, 0.085, 0, Math.PI * 2); ctx.fill()
    } else if (d.type === 'lantern' || d.type === 'porthole' || d.type === 'cannon' || d.type === 'leak' || d.set === 'tavern') {
      // decoração do casco: um brilho que muda por tipo + o desenho em pixel (no tamanho nativo)
      let glow = null // [cor 'r, g, b', força, raio]
      if (d.type === 'lantern') glow = ['255, 150, 50', (0.85 + 0.15 * Math.sin(time * 9 + d.phase) + 0.08 * Math.sin(time * 23 + d.phase * 2)) * 0.42, 1.5] // chama tremendo
      else if (d.type === 'porthole') glow = ['80, 230, 220', 0.16 + 0.05 * Math.sin(time * 1.4 + d.phase), 1.1] // luz do mar
      else if (d.type === 'window') glow = ['90, 150, 255', 0.14 + 0.04 * Math.sin(time * 1.1 + d.phase), 1.1] // luar da janela
      else if (d.type === 'leak') glow = ['170, 90, 255', (0.5 + 0.3 * Math.sin(time * 4 + d.x)) * 0.55, 0.7] // energia roxa
      if (glow) {
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, glow[2])
        g.addColorStop(0, `rgba(${glow[0]}, ${glow[1]})`)
        g.addColorStop(1, `rgba(${glow[0]}, 0)`)
        ctx.fillStyle = g
        ctx.fillRect(cx - glow[2], cy - glow[2], glow[2] * 2, glow[2] * 2)
        ctx.restore()
      }
      const img = decoSprite(`${d.set ?? 'hull'}_${d.type}`)
      if (img) { const [w, h] = decoSize(img, 0.6); put(ctx, img, cx - w / 2, cy - h / 2 - 0.02, w, h) }
    } else if (d.type === 'pipes') {
      // o trecho inteiro em 2 pedaços longos (menos emendas que um por casa)
      const img = decoSprite('pipes')
      if (img) {
        if (isPixel(img)) {
          // pixel: repete o pedaço de cano no tamanho nativo até cobrir o trecho
          const [w, h] = decoSize(img, 1)
          for (let x = d.x; x < d.x + d.len - 0.01; x += w) {
            const part = Math.min(w, d.x + d.len - x)
            const smooth = ctx.imageSmoothingEnabled
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(img, 0, 0, img.naturalWidth * (part / w), img.naturalHeight, x, cy - h / 2 - 0.06, part, h)
            ctx.imageSmoothingEnabled = smooth
          }
        } else {
          const seg = d.len / 2, h = 0.36
          for (let i = 0; i < 2; i++) ctx.drawImage(img, d.x + i * seg, cy - h / 2 - 0.06, seg + 0.01, h)
        }
      }
    } else if (d.type === 'sign') {
      const img = decoSprite('sign')
      if (img) { const [w, h] = decoSize(img, 0.62); put(ctx, img, cx - w / 2, cy - h / 2 - 0.06, w, h) }
    } else if (d.type === 'vent' && decoSprite('vent')) {
      const img = decoSprite('vent'), [w, h] = decoSize(img, 0.68)
      put(ctx, img, cx - w / 2, cy - h / 2 - 0.06, w, h)
    } else if (d.type === 'vent') {
      ctx.fillStyle = '#1d2128'
      ctx.beginPath(); ctx.roundRect(cx - 0.22, cy - 0.15, 0.44, 0.3, 0.05); ctx.fill()
      ctx.strokeStyle = '#4a5260'
      ctx.lineWidth = 0.035
      ctx.beginPath()
      for (let i = 0; i < 4; i++) { const yy = cy - 0.1 + i * 0.065; ctx.moveTo(cx - 0.17, yy); ctx.lineTo(cx + 0.17, yy) }
      ctx.stroke()
    } else if (d.type === 'crack') {
      // rachadura soltando energia roxa
      const glow = 0.5 + 0.3 * Math.sin(time * 4 + d.x)
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 0.6)
      g.addColorStop(0, `rgba(170, 90, 255, ${0.55 * glow})`)
      g.addColorStop(1, 'rgba(170, 90, 255, 0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - 0.6, cy - 0.6, 1.2, 1.2)
      const img = decoSprite('crack')
      if (img) {
        const [w, h] = decoSize(img, 0.74)
        put(ctx, img, cx - w / 2, cy - h / 2 - 0.05, w, h)
        continue
      }
      ctx.strokeStyle = `rgba(230, 200, 255, ${0.6 + 0.4 * glow})`
      ctx.lineWidth = 0.04
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx - 0.25, cy - 0.2); ctx.lineTo(cx - 0.05, cy - 0.02); ctx.lineTo(cx - 0.12, cy + 0.12)
      ctx.lineTo(cx + 0.08, cy + 0.25)
      ctx.moveTo(cx - 0.05, cy - 0.02); ctx.lineTo(cx + 0.2, cy - 0.12)
      ctx.stroke()
    }
  }
}

// partículas e clarão (ficam por cima de tudo)
export function drawParticles(ctx, cols, rows) {
  for (const p of parts) {
    const k = p.age / p.life // 0 = nasceu, 1 = sumindo
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(${p.color}, ${1 - k})`
      ctx.beginPath(); ctx.arc(p.x, p.y, 0.045 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'chunk') {
      ctx.save()
      ctx.translate(p.x, p.y - p.z)
      ctx.rotate(p.rot)
      ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4
      ctx.fillStyle = p.color
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
      ctx.restore()
    } else if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(200, 190, 170, ${0.4 * (1 - k)})`
      ctx.beginPath(); ctx.arc(p.x, p.y - k * 0.15, p.size * (0.6 + k), 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'steam') {
      ctx.fillStyle = `rgba(210, 215, 225, ${0.35 * (1 - k)})`
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + k * 1.2), 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'fog') {
      const a = 0.06 * Math.sin(Math.PI * k) // aparece e some devagar (bem sutil, pra não apagar as paredes)
      ctx.fillStyle = `rgba(170, 160, 200, ${a})`
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.8 + k * 0.5), 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(120, 100, 140, ${0.4 * (1 - k)})`
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.7 + k * 1.3), 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'burst') {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - k)})`
      ctx.beginPath(); ctx.arc(p.x, p.y, 0.45 + k * 0.5, 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'mote') {
      ctx.fillStyle = `rgba(200, 140, 255, ${1 - k})`
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill()
    } else if (p.kind === 'text') {
      const pop = Math.min(1, p.age / 0.12)              // cresce rápido ao nascer
      const size = (p.big ? 0.5 : 0.3) * (0.7 + 0.3 * pop) // altura da letra, em casas
      ctx.save()
      ctx.font = TEXT_FONT
      const half = (ctx.measureText(p.text).width * size) / 32 / 2
      // não deixa o texto sair pela borda da fase
      ctx.translate(Math.max(half + 0.1, Math.min(cols - half - 0.1, p.x)), Math.max(0.4, p.y))
      ctx.scale(size / 32, size / 32)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
      ctx.lineJoin = 'round'
      ctx.lineWidth = 9
      ctx.strokeStyle = 'rgba(20, 8, 40, 0.92)'
      ctx.strokeText(p.text, 0, 0)
      ctx.fillStyle = p.color
      ctx.fillText(p.text, 0, 0)
      ctx.restore()
    } else if (p.kind === 'ring') {
      const r = (p.big ? 0.9 : 0.45) * (0.3 + k)
      ctx.strokeStyle = `rgba(${p.color}, ${0.7 * (1 - k)})`
      ctx.lineWidth = 0.06 * (1 - k) + 0.01
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * (p.big ? 1 : 0.45), 0, 0, Math.PI * 2); ctx.stroke()
    }
  }
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 235, 245, ${Math.min(0.6, flash * 3.5)})`
    ctx.fillRect(0, 0, cols, rows)
  }
}

// nova corrida/fase: limpa o que estava voando
export function reset() {
  parts.length = 0
  scorch.length = 0
  flash = 0
}
