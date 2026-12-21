import { catalog, clampStat } from './cartas.ts'
import type { Fruit } from './jogo.ts'

// A prévia, a animação e o servidor usam a mesma conta. Uma geleia só entra
// no cálculo no servidor ou depois de revelada pelo evento de combate.
export function resolveAttack(source: Fruit, target: Fruit, trap?: number) {
  const effect = trap === undefined ? undefined : catalog[trap].effect
  const attack = clampStat(source.atk - (effect === 'stick' ? 2 : 0))
  const defense = clampStat(target.def + (effect === 'protect' ? 2 : 0))
  const diff = attack - defense
  const result = effect === 'cancel' ? 'cancel' : diff > 0 ? 'win' : diff < 0 ? 'loss' : 'tie'
  const captured = diff > 0 ? target : source
  const spikes = result !== 'cancel' && diff !== 0 && catalog[captured.kind].effect === 'spikes'
  const final = result === 'cancel' ? source.atk : clampStat(Math.abs(diff) - (spikes ? 2 : 0))
  return { attack, defense, result, final, spikes } as const
}
