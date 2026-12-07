import { useEffect } from 'react'
import { HEROES } from './pvp/heroes.js'
import './HeroPicker.css'

// ESCOLHA DE HERÓI (Solo e Odyssey): um botão que mostra o herói atual e abre uma janela com todos em grade.
// Cada jogo diz onde o botão fica (className) e o que fazer quando escolhem (onPick).

export function HeroButton({ current, onOpen, className = '' }) {
  const me = HEROES.find((h) => h.id === current) ?? HEROES[0]
  return (
    <button type="button" className={`hero-btn ${className}`} onClick={onOpen} title="Choose your hero">
      <img src={me.img} alt="" />
      <span><small>Hero</small>{me.label}</span>
      <b>Change</b>
    </button>
  )
}

// Esc, o X ou clicar fora fecham sem trocar. Enquanto está aberta, o jogo não recebe as teclas.
export function HeroPicker({ current, onPick, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose() }
      if (e.key !== 'Tab') e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="hero-pick" onClick={onClose}>
      <div className="hero-pick-panel" role="dialog" aria-label="Choose your hero" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="hero-pick-x" onClick={onClose} aria-label="Close">✕</button>
        <h3>Choose your hero</h3>
        <div className="hero-pick-grid">
          {HEROES.map((h) => (
            <button type="button" key={h.id} className={`hero-pick-card${h.id === current ? ' is-on' : ''}`}
              onClick={() => (h.id === current ? onClose() : onPick(h.id))}>
              <img src={h.img} alt="" />
              <span>{h.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
