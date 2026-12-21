import test from 'node:test'
import assert from 'node:assert/strict'
import { fitMove } from '../src/frontend/mesa/limites'
import { fight, startMatch, view } from '../src/backend/partida/motor'
import { battleBoard, planBattle } from '../src/frontend/mesa/sequencia'
import { modes, type Mode } from '../src/shared/jogo'

function combat(
  atk: number,
  def: number,
  options: { mode?: Mode; seat?: number; defender?: number; jam?: number; spikes?: boolean } = {},
) {
  const { mode = 'duel', seat = 0, defender = 1, jam, spikes } = options
  const g = startMatch(mode, ['A', 'B', 'C', 'D'].slice(0, modes[mode].size), () => 0)
  g.active = seat
  g.phase = 'attack'
  const source = { id: 0, kind: spikes ? 6 : 0, atk, def: 2, entered: 1 }
  const target = { id: 1, kind: spikes ? 7 : 1, atk: 3, def, entered: 1 }
  g.players[seat].field = [source]
  g.players[defender].field = [target, { ...target, id: 2 }]
  if (jam !== undefined) g.players[defender].trap = { kind: jam, id: 3 }
  const before = structuredClone(view(g, 0))
  fight(g, source, target)
  const event = g.history.at(-1)
  assert(event?.type === 'attack')
  const battle = planBattle(before, event)
  assert(battle)
  return { battle, before, after: view(g, 0) }
}

test('Captura com 4 contra 3 mantém o alvo no lugar e só soma na chegada', () => {
  const { battle, before, after } = combat(4, 3)
  const initial = structuredClone(before)
  assert.equal(battle.captured, 1)
  assert.equal(battle.winner, 0)
  assert.equal(battle.atkLoss, 3)
  const impact = battleBoard(battle, 'impact')
  assert.deepEqual(
    impact.players[1].field.map((f) => f.id),
    [1, 2],
  )
  assert.equal(impact.players[0].field[0].atk, 1)
  assert.deepEqual(impact.legal, [])
  assert.deepEqual(impact.score, before.score)
  assert.deepEqual(battleBoard(battle, 'score').score, after.score)
  assert.deepEqual(before, initial)
  assert.equal(planBattle(after, battle.e), undefined)
})

test('Defesa de 5 contra 3 captura o atacante e fica com 2 de defesa', () => {
  const { battle, after } = combat(3, 5)
  assert.equal(battle.captured, 0)
  assert.equal(battle.winner, 1)
  assert.equal(battle.defLoss, 3)
  assert.equal(battle.atkLoss, 0)
  const frame = battleBoard(battle, 'score')
  assert.equal(frame.players[1].field[0].def, 2)
  assert.deepEqual(frame.score, after.score)
  assert.equal(planBattle(after, battle.e), undefined)
})

test('Empate zera os dois atributos usados e bloqueio preserva a mesa', () => {
  for (const jam of [undefined, 18]) {
    const { battle, after } = combat(4, 4, { jam })
    assert.equal(battle.captured, undefined)
    assert.equal(battle.winner, undefined)
    assert.equal(battle.atkLoss, jam ? 0 : 4)
    assert.equal(battle.defLoss, jam ? 0 : 4)
    const frame = battleBoard(battle, 'impact')
    assert.deepEqual(
      frame.players.map((p) => p.field),
      after.players.map((p) => p.field),
    )
    assert.deepEqual(frame.score, after.score)
  }
})

test('Ajustes de geleia precedem o choque e o desgaste inclui espinhos sem ficar negativo', () => {
  const protect = combat(4, 5, { jam: 19, spikes: true }).battle
  assert.equal(battleBoard(protect, 'guard').players[1].field[0].def, 6)
  assert.equal(protect.defLoss, 6)
  const stick = combat(5, 2, { jam: 20, spikes: true }).battle
  assert.equal(battleBoard(stick, 'guard').players[0].field[0].atk, 3)
  assert.equal(stick.atkLoss, 3)
  assert.equal(battleBoard(stick, 'impact').players[0].field[0].atk, 0)
})

test('Voo para o jogador certo e placar por equipe, inclusive entre dois rivais', () => {
  for (const mode of ['duel', 'three', 'four', 'pairs'] as const) {
    const defender = modes[mode].size - 1
    const seat = defender - 1
    for (const atk of [2, 5]) {
      const { battle, after } = combat(atk, 3, { mode, seat, defender })
      assert.equal(battle.winner, atk > 3 ? seat : defender)
      assert.deepEqual(battleBoard(battle, 'score').score, after.score)
      assert(battle.end < 2300 && battle.landing < battle.end)
    }
  }
})

test('Os atributos na tela e a cesta coincidem com o motor em 672 combinações', () => {
  for (const spikes of [false, true])
    for (const jam of [undefined, 18, 19, 20])
      for (let atk = 1; atk <= 6; atk++)
        for (let def = 0; def <= 6; def++) {
          const { before, battle, after } = combat(atk, def, { spikes, jam })
          const guard = battleBoard(battle, 'guard')
          const impact = battleBoard(battle, 'impact')
          const score = battleBoard(battle, 'score')
          assert.deepEqual(guard.score, before.score)
          assert.deepEqual(impact.score, before.score)
          assert.deepEqual(score.score, after.score)
          for (const frame of [guard, impact, score]) assert.deepEqual(frame.legal, [])
          assert.equal(guard.players[0].field[0].atk - impact.players[0].field[0].atk, battle.atkLoss)
          assert.equal(guard.players[1].field[0].def - impact.players[1].field[0].def, battle.defLoss)
          assert(battle.atkLoss >= 0 && battle.defLoss >= 0)
          assert.deepEqual(
            score.players.map((p) => p.field.filter((c) => c.id !== battle.captured)),
            after.players.map((p) => p.field),
          )
        }
})

test('O recuo em paisagem e o tremor junto à margem cabem na tela', () => {
  const view = { left: 0, top: 0, right: 568, bottom: 320 }
  const attacker = { x: 109, y: 272.5, width: 50, height: 69 }
  const defender = { x: 23, y: 102.5, width: 36, height: 49 }
  // Inclui o aumento, a inclinação e o contorno durante o recuo.
  const windup = fitMove(attacker, view, -6, 11, -6, 1.09)
  assert(windup.y < 11 && windup.y > 0)
  const impact = fitMove(defender, view, -8, 0, 6, 0.95)
  assert(impact.x > -8)
  assert.deepEqual(fitMove(attacker, view, 90, -110, 5, 1.05), { x: 90, y: -110 })
})
