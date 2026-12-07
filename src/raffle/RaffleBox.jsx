// Cartãozinho da ROLETA (aparece no mapa do Solo): entrar com nick + senha, quantos já entraram, se você está dentro.
import { useState } from 'react'
import './raffle.css'

const WINNERS = 5

function endsIn(iso) {
  const m = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m % 60}m` : `${m % 60}m`
}

// raffle = useRaffle(...); atStart = está no mapa antes da fase 1 (entrar agora já vale pra esta corrida)
export default function RaffleBox({ raffle, atStart, levelsLabel = 'all 3 levels' }) {
  const { acct, info, st, run, note } = raffle
  if (!info) return null
  const inIt = st?.me || run === 'entered'
  const count = st?.count ?? 0
  return (
    <div className={`rf-box${inIt ? ' is-in' : ''}`} onKeyDown={(e) => e.stopPropagation()}>
      <p className="rf-head"><span>🎟️ Christmas raffle</span><small>{WINNERS} winners · ends in {endsIn(info.ends)}</small></p>
      {inIt ? (
        <p className="rf-in">✅ <b>You're in the raffle!</b> Good luck, {acct?.nick}.</p>
      ) : !acct ? (
        <>
          <p className="rf-text">Beat <b>{levelsLabel}</b> to enter the draw. Sign in with your <b>Gift Rush</b> nick, or pick a new one.</p>
          <SignIn raffle={raffle} />
        </>
      ) : run === 'on' ? (
        <p className="rf-text">This run counts! Beat {levelsLabel} to enter.</p>
      ) : run === 'broken' ? (
        <p className="rf-text rf-warn">{note || 'This run does not count.'} {atStart ? '' : 'Press R to start a new run.'}</p>
      ) : (
        <p className="rf-text rf-warn">{atStart ? 'Getting your ticket ready…' : 'This run started before you signed in. Press R to start a new run that counts.'}</p>
      )}
      <p className="rf-foot">
        <span>{count} {count === 1 ? 'player' : 'players'} in</span>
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
