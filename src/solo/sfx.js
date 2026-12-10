import { play } from '../sound.js'
import { doorOpen } from './engine/game.js'

// Sons do Solo. Só ESCUTA o jogo (state.events + mudanças de estado) e toca o som certo: não muda nenhuma regra.
// Chamar uma vez por quadro, ANTES de FX.consumeEvents (que limpa os avisos).
// Os sons ficam em src/sound.js (SOLO_SOUNDS) e, quando existirem, em public/sounds/solo/<nome>.mp3.

const STATUS_SOUND = { dead: 'solo_dead', gameover: 'solo_gameover', cleared: 'solo_clear', won: 'solo_win' }
const DELAY = { solo_gameover: 0.75 } // a risada entra depois do dano (igual ao Classic: senão um abafa o outro)
const MIN_GAP = { solo_bomb: 0.06, solo_kick: 0.1, solo_jet: 0.25, solo_vent: 0.4, solo_boom: 0.09, solo_hit: 0.08, solo_enemy_die: 0.08, solo_pickup: 0.08 } // segundos entre repetições

export function createSoloSfx() {
  let game = null // jogo que estou acompanhando (se trocar, recomeço sem tocar nada)
  let status = null
  let door = false
  let chest = null
  const lastAt = new Map()
  const timers = new Set()

  const say = (name, now) => {
    const gap = MIN_GAP[name] ?? 0
    if (gap && now - (lastAt.get(name) ?? -9) < gap) return
    lastAt.set(name, now)
    const delay = DELAY[name]
    if (!delay) return play(name)
    const id = setTimeout(() => { timers.delete(id); play(name) }, delay * 1000)
    timers.add(id)
  }

  const frame = function (g) {
    const now = performance.now() / 1000
    if (g !== game) { // fase nova / corrida nova / tentar de novo: só guarda o ponto de partida
      game = g; status = g.status; door = !!doorOpen(g); chest = g.chest?.state ?? null
      return
    }
    for (const ev of g.events) {
      if (ev.type === 'bombPlaced') say('solo_bomb', now)
      else if (ev.type === 'explode') say('solo_boom', now)
      else if (ev.type === 'powerup') say('solo_pickup', now)
      else if (ev.type === 'playerHit') say('solo_hurt', now)
      else if (ev.type === 'shieldBreak') say('solo_shield', now)
      else if (ev.type === 'kick') say('solo_kick', now)
      else if (ev.type === 'bossEnrage') say('solo_roar', now)
      else if (ev.type === 'bombhead') say('solo_bomb', now)
      else if (ev.type === 'bossIntro') say(ev.text === 'CHOP' ? 'solo_chop_intro' : 'solo_roar', now) // entrada (splash e risada) ou volta furioso (rugido)
      else if (ev.type === 'bossDive') say('solo_splash', now)
      else if (ev.type === 'frenzy') say('solo_chop_frenzy', now)
      else if (ev.type === 'jetBurst') say('solo_jet', now)
      else if (ev.type === 'rockHit') say('solo_rock_hit', now) // mundo 2: pedra de lava caindo (sem o "oioioh" de tontura, a Halls pediu)
      else if (ev.type === 'laserFire') say('solo_jet', now) // raio do monóculo do Planck
      else if (ev.type === 'timeStop') say('solo_roar', now) // orbe do tempo
      else if (ev.type === 'hatch') say('solo_hit', now) // ovo chocando
      else if (ev.type === 'trikeStomp') say('solo_trike_stomp', now) // tricerátops bate o pé (vai investir)
      else if (ev.type === 'trikeCharge') say('solo_trike_charge', now)
      else if (ev.type === 'trikeCrash') say('solo_chop_crash', now) // bateu: pancada e tontura
      else if (ev.type === 'tazWind') say('solo_trike_stomp', now) // snow devil começando a girar
      else if (ev.type === 'tazGo') say('solo_jet', now) // vira tornado
      else if (ev.type === 'tazBump') say(ev.last ? 'solo_chop_crash' : 'solo_kick', now) // ricochete / bateu de vez
      else if (ev.type === 'raptorScream') say('solo_raptor_screech', now)
      else if (ev.type === 'eggStrike') say('solo_enemy_die', now)
      else if (ev.type === 'impPoof' && !ev.arrive) say('solo_kick', now) // mundo 3: diabinho sumindo na fumaça
      else if (ev.type === 'ventBurst') say('solo_vent', now) // respiro de fogo (som próprio, mais baixo)
      else if (ev.type === 'giftWind') say('solo_roar', now) // Santan: HO HO HO
      else if (ev.type === 'giftLand') say('solo_bomb', now)
      else if (ev.type === 'bossCrash') say('solo_chop_crash', now)
      else if (ev.type === 'collectors') say('solo_door', now)
      else if (ev.type === 'itemDrop') say('solo_door', now)
      else if (ev.type === 'enemyHit') say(ev.boss ? (ev.killed ? 'solo_chop_die' : 'solo_chop_hurt') : ev.killed ? 'solo_enemy_die' : 'solo_hit', now)
    }
    // porta abriu (todos os inimigos derrotados)
    const d = !!doorOpen(g)
    if (d && !door && g.status === 'playing') say('solo_door', now)
    door = d
    // baú: clicou (fechado -> abrindo) e depois o resultado (abrindo -> aberto). Um baú que volta já aberto
    // depois de morrer (result.reopened) não toca nada.
    const c = g.chest?.state ?? null
    if (c === 'opening' && chest === 'closed') say('solo_chest_open', now)
    else if (c === 'opened' && chest !== 'opened' && g.chest.result && !g.chest.result.reopened) say(g.chest.result.win ? 'solo_chest_win' : 'solo_chest_empty', now)
    chest = c
    // morreu / fim de jogo / fase concluída / venceu
    if (g.status !== status) {
      const snd = STATUS_SOUND[g.status]
      if (snd) say(snd, now)
      status = g.status
    }
  }
  frame.stop = () => { timers.forEach(clearTimeout); timers.clear() } // ao sair do Solo, cancela sons que ainda iam tocar
  return frame
}
