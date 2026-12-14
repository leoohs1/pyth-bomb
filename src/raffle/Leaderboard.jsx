// PLACAR da roleta de Natal (/leaderboard): o melhor tempo de cada um zerando as 3 fases, um quadro por jogo.
// Sem prêmio (Halls, 14/12): é só pra galera acompanhar os tempos. Dados: supabase/050_raffle_times.sql (raffle_board).
// Semana nova = trocar GAMES (id = o id do evento em server/raffle.js, não o pool) e ENDS.
import { useEffect, useState } from 'react'
import { board, fmtTime } from './raffle.js'
import { getAcct } from '../xmas/event.js'
import './leaderboard.css'

const ENDS = '2026-12-21T00:00:00Z'
const GAMES = [
  { id: 'hell-xmas', title: 'Inferno Run', img: '/modes/inferno.webp', href: '/solo?world=3' },
  { id: 'odyssey-xmas', title: 'Pyth Odyssey', img: '/modes/odyssey.webp', href: '/odyssey' },
]
const MEDAL = ['🥇', '🥈', '🥉']

function endsIn(iso) {
  const m = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m % 60}m` : `${m % 60}m`
}

export default function Leaderboard() {
  const [acct] = useState(getAcct)
  const [data, setData] = useState({})
  const [, tick] = useState(0)
  useEffect(() => {
    document.title = 'Leaderboard · Pyth Bomb'
    let alive = true
    const load = () => GAMES.forEach((g) => board(g.id, acct?.token).then((d) => alive && setData((o) => ({ ...o, [g.id]: d ?? { error: true } }))))
    load()
    const t = setInterval(() => { load(); tick((n) => n + 1) }, 30000)
    return () => { alive = false; clearInterval(t) }
  }, [acct])
  const over = Date.now() >= Date.parse(ENDS)

  return (
    <div className="lb-page">
      <header className="lb-head">
        <h1>🏆 Leaderboard</h1>
        <p>Fastest clear of the 3 levels, from the start of level 1 to the end of level 3.</p>
        <p className="lb-sub">{over ? 'Final times · the event is over' : `Ends in ${endsIn(ENDS)}`} · No prize, just bragging rights 🤗</p>
      </header>
      <div className="lb-grid">
        {GAMES.map((g) => <Board key={g.id} game={g} d={data[g.id]} me={acct?.nick} />)}
      </div>
      <p className="lb-foot">
        Only signed-in runs that start from level 1 count. Your best time stays on the board.
        <br /><a href="/play">← Back to the games</a>
      </p>
    </div>
  )
}

function Board({ game, d, me }) {
  const rows = d?.rows ?? []
  const meIn = me && rows.some((r) => r.nick === me)
  return (
    <section className="lb-card">
      <div className="lb-card-head">
        <img src={game.img} alt="" width="48" height="48" />
        <h2>{game.title}</h2>
        <a className="lb-play" href={game.href}>Play</a>
      </div>
      {!d ? <p className="lb-empty">Loading…</p>
        : d.error ? <p className="lb-empty">Could not load the times. Try again in a moment.</p>
        : rows.length === 0 ? <p className="lb-empty">No times yet. Be the first!</p>
        : (
          <ol className="lb-list">
            {rows.map((r, i) => (
              <li key={r.nick} className={r.nick === me ? 'is-me' : ''}>
                <span className="lb-rank">{MEDAL[i] ?? `#${i + 1}`}</span>
                <span className="lb-nick">{r.nick}</span>
                <span className="lb-runs" title="Finished runs">{r.runs} {r.runs === 1 ? 'run' : 'runs'}</span>
                <span className="lb-time">{fmtTime(r.ms)}</span>
              </li>
            ))}
          </ol>
        )}
      {d?.me && !meIn && (
        <p className="lb-mine">You: <b>#{d.me.rank}</b> · {fmtTime(d.me.ms)}</p>
      )}
    </section>
  )
}
