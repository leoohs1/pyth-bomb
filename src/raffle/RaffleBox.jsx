// Cartãozinho da ROLETA (aparece no mapa do Solo): entrar com nick + senha, quantos já entraram, se você está dentro.
import { useState } from 'react'
import { fmtTime } from './raffle.js'
import './raffle.css'

const WINNERS = 5

function endsIn(iso) {
  const m = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m % 60}m` : `${m % 60}m`
}

// raffle = useRaffle(...); atStart = está no mapa antes da fase 1 (entrar agora já vale pra esta corrida)
// hint = texto fixo pra quem já entrou na conta e ainda não está no sorteio (ex.: menu do Odyssey); restart = como recomeçar
export default function RaffleBox({ raffle, atStart, levelsLabel = 'all 3 levels', hint = null, restart = 'Press R to start a new run.', className = '' }) {
  const { acct, info, st, run, note, last } = raffle
  if (!info) return null
  const inIt = st?.me || run === 'entered'
  const count = st?.count ?? 0
  return (
    <div className={`rf-box${inIt ? ' is-in' : ''}${className ? ' ' + className : ''}`} onKeyDown={(e) => e.stopPropagation()}>
      <p className="rf-head"><span>🎟️ Christmas raffle</span><small>{WINNERS} winners · ends in {endsIn(info.ends)}</small></p>
      {inIt ? (
        <>
          <p className="rf-in">✅ <b>You're in the raffle!</b> Good luck, {acct?.nick}.</p>
          {last && (
            <p className="rf-time">⏱️ This run: <b>{fmtTime(last.ms)}</b>
              {last.best ? <> · Best: <b>{fmtTime(last.best)}</b>{last.rank ? ` (#${last.rank})` : ''}{last.record && last.best === last.ms ? ' 🎉' : ''}</> : null}
            </p>
          )}
        </>
      ) : !acct ? (
        <>
          <p className="rf-text">Beat <b>{levelsLabel}</b> to enter the draw. Sign in with your <b>Gift Rush</b> nick, or pick a new one.</p>
          <SignIn raffle={raffle} />
        </>
      ) : hint ? (
        <p className="rf-text">{hint}</p>
      ) : run === 'on' ? (
        <p className="rf-text">This run counts! Beat {levelsLabel} to enter.</p>
      ) : run === 'broken' ? (
        <p className="rf-text rf-warn">{note || 'This run does not count.'} {atStart ? '' : restart}</p>
      ) : (
        <p className="rf-text rf-warn">{atStart ? 'Getting your ticket ready…' : `This run does not count (it started before you signed in, or not from the first level). ${restart}`}</p>
      )}
      <p className="rf-foot">
        <span>{count} {count === 1 ? 'player' : 'players'} in · <a className="rf-link" href="/leaderboard" target="_blank" rel="noopener">🏆 Leaderboard</a></span>
        {acct && <span>Playing as <b>{acct.nick}</b> · <button type="button" className="rf-link" onClick={raffle.signOut}>Sign out</button></span>}
      </p>
    </div>
  )
}

function SignIn({ raffle }) {
  const [nick, setNick] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const go = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setMsg(null)
    try {
      await raffle.signIn(nick.trim(), pass)
      setPass('') // no mapa da fase 1, o SoloGame já pega o bilhete desta corrida
    } catch (er) { setMsg(er.message) } finally { setBusy(false) }
  }
  return (
    <form className="rf-signin" onSubmit={go}>
      <div className="rf-row">
        <input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Nick" maxLength={16} autoComplete="username" autoCapitalize="off" spellCheck="false" aria-label="Nick" />
        <input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Password" type="password" maxLength={64} autoComplete="current-password" aria-label="Password" />
        <button type="submit" className="rf-btn" disabled={busy || nick.trim().length < 3 || pass.length < 6}>{busy ? '…' : 'Sign in'}</button>
      </div>
      {msg && <p className="rf-err">{msg}</p>}
      <p className="rf-note">New nick? It's created with your password. No e-mail and no reset, so don't forget it.</p>
    </form>
  )
}
