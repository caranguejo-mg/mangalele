import { catalog } from '../../shared/cartas.ts'
import { team, waitingToAttack, type Board, type Move } from '../../shared/jogo.ts'

// O bot recebe a mesma projeção pública que o navegador desse assento.
export function decide(b: Board): Move {
  const field = b.players[b.active].field
  const enemies = b.players.flatMap((p, i) =>
    team(b.mode, i) === team(b.mode, b.active) ? [] : p.field,
  )
  const available = field.filter((f) => !waitingToAttack(b.mode, b.turn, f))
  const value = (m: Move) => {
    if (m.type === 'skip') return 0
    if (m.type === 'attack') {
      const a = field.find((f) => f.id === m.id)!,
        d = enemies.find((f) => f.id === m.target)!
      const risk = b.players.find((p) => p.field.includes(d))!.trap
      const diff = a.atk - d.def
      return (
        (diff > 0 ? 12 : diff === 0 ? 3 : -10) +
        d.atk * 0.35 -
        a.atk * 0.13 -
        (risk && diff <= 1 ? 4 : 0)
      )
    }
    const card = catalog[b.hand.find((c) => c.id === m.id)!.kind]
    if (m.type === 'place') {
      const old = field.find((f) => f.id === m.replace)
      return (
        2 * card.atk +
        card.def +
        (card.effect === 'draw' ? 2 : 0) -
        (old ? 2 * old.atk + old.def + 0.5 : 0)
      )
    }
    if (card.effect === 'drawTwo') return b.deck ? 10 : 0
    if (card.type === 'Geleia') return 8
    const f = (card.type === 'Suco' ? enemies : field).find((f) => f.id === m.target)!
    if (card.effect === 'weakenDefense')
      return f.def
        ? 4 + Number(available.some((v) => v.atk <= f.def && v.atk > f.def - 2 && v.atk > 0)) * 5
        : 0
    if (card.effect === 'weakenAttack') return f.atk
    if (card.effect === 'boostDefense') return f.def === 6 ? 0 : 4
    if (f.atk === 6) return card.effect === 'boostBoth' && f.def < 6 ? 2 : 0
    const gain = card.effect === 'boostAttack' ? 2 : 1
    const boosted = Math.min(6, f.atk + gain)
    const enablesCapture =
      available.includes(f) && enemies.some((d) => f.atk <= d.def && d.def < boosted)
    return enablesCapture ? 9 : 5
  }
  // Empates em zero favorecem passar. Nos demais, preserve a ordem da mão.
  let best: Move = { type: 'skip' }
  let bestScore = 0
  for (const move of b.legal) {
    const score = value(move)
    if (score > bestScore) {
      bestScore = score
      best = move
    }
  }
  return best
}
