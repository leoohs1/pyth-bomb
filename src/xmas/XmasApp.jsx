// GIFT RUSH — jogo de Natal do Pyth Bomb (dezembro de 2026). Endereço: /christmas (card no menu de modos).
// O PIRB voa no trenó PEGANDO os presentes que flutuam no ar e desviando de prédios, casas, árvores, pássaros,
// nuvens e fogos. Infinito: a cada trecho, uma noite nova (mais rápido + mais obstáculos). Cada batida custa um coração.
// Teclado: ↑ ↓ (ou W S, ou Espaço pra subir) pra voar, Esc volta pro menu. Celular: ▲ ▼ (ou arrastar o dedo na tela).
import { useEffect, useRef, useState } from 'react'
import { createGame, step, MAX_LIVES, multOf } from './engine.js'
import { drawGame, loadArt, viewOf } from './render.js'
import { startJingle, stopJingle } from './jingle.js'
import { play, unlock, setSoundTheme } from '../sound.js'
import { setMusicSilenced } from '../music.js'
import SoundToggle from '../SoundToggle.jsx'
import './xmas.css'

const DT = 1 / 120
const TOUCH = (() => {
  const v = new URLSearchParams(window.location.search).get('touch')
  if (v === '1') return true
  if (v === '0') return false
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches
})()
const SFX = {
  gift: 'solo_pickup', gold: 'xmas_gold', combo: 'solo_door', hit: 'solo_hurt', gameover: 'solo_gameover',
  heart: 'solo_shield', star: 'solo_shield', magnet: 'solo_shield', night: 'solo_clear', firework: 'solo_boom',
}
const BEST_KEY = 'pb_xmas_best'
function getBest() { try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 } }
function saveBest(n) { try { localStorage.setItem(BEST_KEY, String(n)) } catch { /* sem localStorage */ } }

export default function XmasApp() {
  const [screen, setScreen] = useState('menu') // 'menu' | 'play'
  const [run, setRun] = useState(0)
  const [best, setBest] = useState(getBest)
  useEffect(() => {
    loadArt()
    const old = document.title; document.title = 'Gift Rush · Pyth Bomb'
    setSoundTheme('solo') // efeitos 8 bits do Solo
    setMusicSilenced(true) // a música do Pyth Bomb dá lugar ao Jingle Bells
    return () => { document.title = old; setSoundTheme(null); setMusicSilenced(false); stopJingle() }
  }, [])
  const start = () => { unlock(); startJingle(); setRun((r) => r + 1); setScreen('play') }
  const onOver = (score) => { if (score > getBest()) { saveBest(score); setBest(score) } }
  return (
    <div className="xm-page">
      <SoundToggle className="sound-fixed" />
      {screen === 'menu' && <XmasMenu best={best} onStart={start} />}
      {screen === 'play' && <XmasPlay key={run} best={best} onOver={onOver} onAgain={start} onMenu={() => setScreen('menu')} />}
    </div>
  )
}

const ART = (n) => `/xmas/art/${n}.png`
// fio de luzinhas de Natal piscando (enfeite em cima dos cartões)
function Lights({ n = 16 }) {
  return (
    <div className="xm-lights" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <i key={i} style={{ '--c': ['#ff4d4d', '#ffd84d', '#4dff88', '#4dc3ff', '#ff9a3c'][i % 5], animationDelay: `${(i % 4) * 0.35}s` }} />)}
    </div>
  )
}

function XmasMenu({ best, onStart }) {
  useEffect(() => {
    const k = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); onStart() } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onStart])
  const [logoOk, setLogoOk] = useState(true)
  return (
    <div className="xm-menu">
      <div className="xm-menu-bg" aria-hidden="true" />
      <a className="xm-back" href="/play">← Back to Pyth Bomb</a>
      <MenuSnow />
      <div className="xm-menu-inner">
        {logoOk
          ? <img className="xm-logo" src="/xmas/title-logo.webp" alt="Gift Rush" onError={() => setLogoOk(false)} />
          : <h1 className="xm-title">GIFT <span>RUSH</span></h1>}
        <div className="xm-menu-card">
          <div className="xm-cap" aria-hidden="true" />
          <Lights />
          {!logoOk && <p className="xm-kicker">🎄 Merry Christmas! 🎄</p>}
          <p className="xm-sub">Fly PIRB's sleigh over the snowy town, catch the floating presents and dodge everything in the way!</p>
          <div className="xm-howto">
            <div><img src={ART('gift-1')} alt="" /><img src={ART('gift-gold')} alt="" /><span>Catch presents. <b>Golden</b> = 5x</span></div>
            <div><img src={ART('star')} alt="" /><span>Catch in a row: combo up to <b>x5</b></span></div>
            <div><img src={ART('crow-1')} alt="" /><img src={ART('cloud')} alt="" /><span>Crows, clouds, roofs: <b className="xm-red">-1 heart</b></span></div>
            <div><img src={ART('magnet')} alt="" /><img src={ART('cane')} alt="" /><span>Magnet pulls gifts, cane = <b className="xm-green">+1 heart</b></span></div>
          </div>
          <button type="button" className="xm-btn xm-btn-go" onClick={onStart}>▶ Play</button>
          <p className="xm-keys">{TOUCH ? 'Hold ▲ ▼ to fly, or drag your finger on the game' : '↑ ↓ or W S to fly (Space = up) · Esc = menu'}</p>
          {best > 0 && <p className="xm-best">🏆 Your best: <b>{best.toLocaleString('en-US')}</b></p>}
        </div>
      </div>
    </div>
  )
}

// flocos de neve no menu (CSS)
function MenuSnow() {
  return (
    <div className="xm-snow" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 0.73) % 9}s`, animationDuration: `${7 + (i % 5)}s`, fontSize: `${8 + (i % 4) * 4}px` }}>❄</i>)}
    </div>
  )
}

function XmasPlay({ best, onOver, onAgain, onMenu }) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const input = useRef({ up: false, down: false })
  const [hud, setHud] = useState(null)
  const [banner, setBanner] = useState(null)
  const overRef = useRef(onOver); useEffect(() => { overRef.current = onOver }, [onOver])
  const menuRef = useRef(onMenu); useEffect(() => { menuRef.current = onMenu }, [onMenu])

  useEffect(() => {
    const g = createGame()
    const canvas = canvasRef.current, ctx = canvas.getContext('2d')
    let raf = 0, last = performance.now(), acc = 0, hudKey = '', overSent = false, bannerT = null, lastGiftSfx = -1
    const fit = () => {
      const r = { width: wrapRef.current.clientWidth, height: wrapRef.current.clientHeight }
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr)
    }
    fit()
    const ro = new ResizeObserver(fit); ro.observe(wrapRef.current)
    const keys = { ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' }
    const down = (e) => {
      if (e.code === 'Escape') { menuRef.current(); return }
      const k = keys[e.code]; if (!k) return
      e.preventDefault(); if (!e.repeat) input.current[k] = true
    }
    const up = (e) => { const k = keys[e.code]; if (k) input.current[k] = false }
    const blur = () => { input.current = { up: false, down: false } }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    const showBanner = (b) => { setBanner(b); clearTimeout(bannerT); bannerT = setTimeout(() => setBanner(null), 2200) }
    showBanner({ big: 'Night 1', small: 'Catch the presents!' })

    const frame = (now) => {
      acc += Math.min(0.1, (now - last) / 1000); last = now
      // dedo arrastando na tela: vira uma altura no mundo
      const tgt = input.current.target
      if (tgt != null) { const v = viewOf(canvas.width, canvas.height); input.current.targetY = (tgt * canvas.height - v.offY) / v.ppt } else input.current.targetY = null
      while (acc >= DT) {
        step(g, input.current, DT)
        // um som só por vez: dourado ou combo no mesmo instante "engolem" o som do presente comum,
        // e dois presentes seguidos (ímã) não tocam um em cima do outro
        const evs = g.events
        const now2 = g.t
        for (const ev of evs) {
          if (ev === 'gift' && (evs.includes('gold') || evs.includes('combo') || now2 - lastGiftSfx < 0.09)) continue
          if (ev === 'gift' || ev === 'gold') lastGiftSfx = now2
          if (SFX[ev]) play(SFX[ev])
          if (ev === 'night') showBanner({ big: `Night ${g.night}`, small: g.night === 2 ? 'Faster! Storm clouds ahead' : g.night === 3 ? 'Fireworks in the sky!' : 'Even faster, even taller!' })
        }
        acc -= DT
      }
      drawGame(ctx, g, canvas.width, canvas.height)
      if (g.status === 'over' && !overSent) { overSent = true; overRef.current(g.score) }
      const h = { score: g.score, lives: g.lives, gifts: g.gifts, golden: g.golden, chain: g.chain, night: g.night, dist: Math.floor(g.dist), star: Math.ceil(g.star), magnet: Math.ceil(g.magnet), over: g.status === 'over' && g.statusT > 1.0, bestChain: g.bestChain }
      const key = JSON.stringify(h)
      if (key !== hudKey) { hudKey = key; setHud(h) }
      if (import.meta.env.DEV) window.__xmas = g // só no desenvolvimento: pros testes
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(bannerT)
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur)
    }
  }, [])

  const hold = (k) => ({
    onPointerDown: (e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ok */ } input.current[k] = true },
    onPointerUp: () => { input.current[k] = false },
    onPointerCancel: () => { input.current[k] = false },
    onPointerLeave: () => { input.current[k] = false },
    onContextMenu: (e) => e.preventDefault(),
  })
  // arrastar o dedo (ou o mouse) no jogo: o trenó sobe/desce até a altura do dedo
  const dragFly = {
    onPointerDown: (e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ok */ } input.current.target = e.nativeEvent.offsetY / e.currentTarget.clientHeight },
    onPointerMove: (e) => { if (input.current.target != null) input.current.target = e.nativeEvent.offsetY / e.currentTarget.clientHeight },
    onPointerUp: () => { input.current.target = null },
    onPointerCancel: () => { input.current.target = null },
  }
  const newBest = hud?.over && hud.score > 0 && hud.score >= best

  return (
    <div className={`xm-play${TOUCH ? ' is-touch' : ''}`}>
      <div className="xm-hud">
        <span className="xm-hud-night">🌙 {hud?.night ?? 1}</span>
        <span className="xm-hud-score">{(hud?.score ?? 0).toLocaleString('en-US')}</span>
        <span title="Presents caught">🎁 {hud?.gifts ?? 0}</span>
        <span className="xm-hud-hearts" title="Hearts">{'❤'.repeat(Math.max(0, hud?.lives ?? MAX_LIVES))}<i>{'❤'.repeat(Math.max(0, MAX_LIVES - (hud?.lives ?? MAX_LIVES)))}</i></span>
        {multOf(hud?.chain ?? 0) > 1 && <span className="xm-hud-combo">x{multOf(hud.chain)}</span>}
        {(hud?.star ?? 0) > 0 && <span className="xm-hud-star">⭐ x2 {hud.star}s</span>}
        {(hud?.magnet ?? 0) > 0 && <span className="xm-hud-magnet">🧲 {hud.magnet}s</span>}
        <button type="button" className="xm-hud-menu" onClick={onMenu}>Menu</button>
      </div>
      <div className="xm-stage" ref={wrapRef}>
        <canvas ref={canvasRef} className="xm-canvas" {...dragFly} />
        {banner && !hud?.over && (
          <div className="xm-banner" key={banner.big} aria-live="polite">
            <h2>{banner.big}</h2>
            <p>{banner.small}</p>
          </div>
        )}
        {hud?.over && (
          <div className={`xm-result${newBest ? ' is-best' : ''}`} role="dialog" aria-label="Game over">
            <div className="xm-cap" aria-hidden="true" />
            <Lights n={12} />
            <h2>{newBest ? '🏆 New best! 🏆' : '🎄 Merry Christmas! 🎄'}</h2>
            <p className="xm-result-score">{hud.score.toLocaleString('en-US')}</p>
            <p className="xm-result-label">points</p>
            <div className="xm-result-stats">
              <div><img src={ART('gift-1')} alt="" /><b>{hud.gifts}</b><span>presents{hud.golden ? <> · <em>{hud.golden} golden</em></> : null}</span></div>
              <div><img src={ART('sleigh')} alt="" className="is-wide" /><b>{hud.dist.toLocaleString('en-US')} m</b><span>night {hud.night}</span></div>
              <div><img src={ART('star')} alt="" /><b>{hud.bestChain}</b><span>best streak</span></div>
            </div>
            {!newBest && best > 0 && <p className="xm-result-best">🏆 Your best: {best.toLocaleString('en-US')}</p>}
            <div className="xm-result-btns">
              <button type="button" className="xm-btn xm-btn-go" onClick={onAgain}>↻ Play again</button>
              <button type="button" className="xm-btn" onClick={onMenu}>Menu</button>
            </div>
          </div>
        )}
      </div>
      {TOUCH && (
        <div className="xm-pad">
          <button type="button" className="xm-pad-btn" aria-label="Fly up" {...hold('up')}>▲</button>
          <button type="button" className="xm-pad-btn" aria-label="Fly down" {...hold('down')}>▼</button>
        </div>
      )}
    </div>
  )
}
