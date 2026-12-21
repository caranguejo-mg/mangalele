import type { Board, Event } from '../../shared/jogo'
import { planBattle, type Attack, type Battle, type Stage } from './sequencia'

export type Playback = {
  latest: Board
  battle?: Battle
  stage?: Stage
  queued?: Battle
  event?: Exclude<Event, Attack>
}

// Cada mensagem contém uma mesa completa. Mantemos a mais recente à parte
// para nunca habilitar uma jogada sobre a mesa intermediária da animação.
export function receive(current: Playback, latest: Board): Playback {
  const before = current.latest
  if (before === latest) return current
  const count = latest.seq - before.seq
  if (!count) return { ...current, latest }
  if (count < 0 || count > latest.history.length) return { latest }

  const fresh = latest.history.slice(-count)
  // Na reconexão, o histórico não inclui as posições intermediárias. Um
  // ataque após outra jogada no mesmo pacote não pode ser reconstituído.
  if (fresh.slice(1).some((e) => e.type === 'attack')) return { latest }
  const last = fresh.at(-1)
  const event = last?.type === 'attack' ? undefined : last
  if (fresh[0].type !== 'attack') return { ...current, latest, event }

  const battle = planBattle(before, fresh[0])
  // Limitamos a espera a um combate. Se o cliente ficou muito para trás,
  // retomamos a mesa atual em vez de prender os controles por vários turnos.
  if (!battle || current.queued) return { latest }
  if (current.battle) return { ...current, latest, queued: battle, event }
  return { latest, battle, stage: 'guard', event }
}

export function advancePlayback(
  current: Playback,
  battle: Battle,
  stage: 'impact' | 'score' | 'end',
): Playback {
  if (current.battle !== battle) return current
  if (stage !== 'end') return { ...current, stage }
  const { latest, event, queued } = current
  return queued ? { latest, event, battle: queued, stage: 'guard' } : { latest, event }
}
