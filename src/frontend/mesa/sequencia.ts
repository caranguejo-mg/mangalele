import { resolveAttack } from '../../shared/combate'
import { team, type Board, type Event } from '../../shared/jogo'

export type Attack = Extract<Event, { type: 'attack' }>
export type Battle = NonNullable<ReturnType<typeof planBattle>>

// O servidor já resolveu o combate. Os lugares e as cartas para a animação
// vêm da última mesa visível, antes de a captura compactar o campo.
export function planBattle(before: Board, e: Attack) {
  const defender = before.players.findIndex((p) => p.field.some((f) => f.id === e.target.id))
  if (defender < 0 || !before.players[e.seat]?.field.some((f) => f.id === e.source.id)) return

  const { attack, defense, spikes } = resolveAttack(e.source, e.target, e.trap)
  const winner = e.result === 'win' ? e.seat : e.result === 'loss' ? defender : undefined
  const captured = e.result === 'win' ? e.target.id : e.result === 'loss' ? e.source.id : undefined
  const hit = e.trap === undefined ? 520 : 700
  const landing = hit + 980
  return {
    e,
    before,
    defender,
    winner,
    captured,
    attack,
    defense,
    spikes,
    atkLoss: e.result === 'win' || e.result === 'tie' ? attack - e.final : 0,
    defLoss: e.result === 'loss' || e.result === 'tie' ? defense - e.final : 0,
    hit,
    landing,
    end: hit + (winner === undefined ? 1150 : 1450),
  }
}

export type Stage = 'guard' | 'impact' | 'score'

export function battleBoard(battle: Battle, stage: Stage): Board {
  const { before, e, attack, defense, atkLoss, defLoss, winner } = battle
  const hit = stage !== 'guard'
  return {
    ...before,
    phase: 'attack',
    active: e.seat,
    legal: [],
    score: before.score.map((score, i) =>
      stage === 'score' && winner !== undefined && team(before.mode, winner) === i
        ? score + 1
        : score,
    ),
    players: before.players.map((p) => ({
      ...p,
      field: p.field.map((f) => {
        if (f.id === e.source.id) return { ...e.source, atk: attack - (hit ? atkLoss : 0) }
        if (f.id === e.target.id) return { ...e.target, def: defense - (hit ? defLoss : 0) }
        return f
      }),
    })),
  }
}
