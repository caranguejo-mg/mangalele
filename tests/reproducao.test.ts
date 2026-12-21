import test from 'node:test'
import assert from 'node:assert/strict'
import { play, startMatch, view } from '../src/backend/partida/motor'
import { advancePlayback, receive } from '../src/frontend/mesa/reproducao'
import { battleBoard } from '../src/frontend/mesa/sequencia'

function duel() {
  const g = startMatch('duel', ['Luna', 'Sol'], () => 0)
  g.active = 0
  g.turn = 5
  g.phase = 'attack'
  for (const [i, p] of g.players.entries()) {
    p.hand = [{ kind: 2, id: 90 + i }]
    p.field = [0, 1].map((j) => ({ id: 100 + 2 * i + j, kind: 0, atk: 4, def: 3, entered: 1 }))
  }
  const snapshot = () => structuredClone(view(g, 0))
  const before = snapshot()
  play(g, 0, { type: 'attack', id: 100, target: 102 })
  return { g, before, first: snapshot(), snapshot }
}

function consecutive() {
  const state = duel()
  const { g, snapshot } = state
  while (g.phase !== 'attack') play(g, 1, { type: 'skip' })
  play(g, 1, { type: 'attack', id: 103, target: 101 })
  return { ...state, second: snapshot() }
}

test('Dois ataques seguidos mantêm as duas capturas e ignoram temporizadores antigos', () => {
  const { before, first, second } = consecutive()
  const start = receive({ latest: before }, first)
  const one = start.battle
  assert(one)
  const pending = receive(start, second)
  assert.equal(pending.battle, one)
  const two = pending.queued
  assert(two)
  assert.deepEqual(battleBoard(one, 'score').score, [1, 0])
  const next = advancePlayback(pending, one, 'end')
  assert.equal(next.battle, two)
  assert.equal(next.stage, 'guard')
  assert.deepEqual(battleBoard(two, 'guard').score, [1, 0])
  assert.deepEqual(battleBoard(two, 'score').score, [1, 1])
  assert.equal(advancePlayback(next, one, 'impact'), next)
  assert.equal(advancePlayback(next, one, 'end'), next)
  const done = advancePlayback(next, two, 'end')
  assert.equal(done.latest, second)
  assert(!done.battle)
  assert(!done.queued)
})

test('Uma atualização de presença não reinicia a animação nem duplica o ponto', () => {
  const { before, first } = duel()
  const start = receive({ latest: before }, first)
  const battle = start.battle
  assert(battle)
  const hit = advancePlayback(start, battle, 'impact')
  const duplicate = receive(hit, structuredClone(first))
  assert.equal(duplicate.battle, battle)
  assert.equal(duplicate.stage, 'impact')
  assert(!duplicate.queued)
  const done = advancePlayback(duplicate, battle, 'end')
  assert(!receive(done, structuredClone(first)).battle)
})

test('A próxima fruta pode entrar enquanto a captura ainda está no ar', () => {
  const { g, before, first, snapshot } = duel()
  const start = receive({ latest: before }, first)
  const battle = start.battle
  assert(battle)
  play(g, 1, { type: 'place', id: 91 })
  const placed = snapshot()
  const pending = receive(start, placed)
  assert.equal(pending.battle, battle)
  const done = advancePlayback(pending, battle, 'end')
  assert.equal(done.latest, placed)
  assert.equal(done.event?.type, 'place')
  assert.equal(done.event?.id, 91)
  assert(!done.battle)
  const together = receive({ latest: before }, placed)
  assert(together.battle)
  assert.equal(together.event?.id, 91)
})

test('Reconexão com duas capturas ou histórico truncado vai direto ao placar atual', () => {
  const { before, first, second } = consecutive()
  assert.deepEqual(receive({ latest: before }, second), { latest: second })
  const truncated = { ...second, history: second.history.slice(-1) }
  assert.deepEqual(receive({ latest: before }, truncated), { latest: truncated })
  const unavailable = { ...before, players: before.players.map((p) => ({ ...p, field: [] })) }
  assert.deepEqual(receive({ latest: unavailable }, first), { latest: first })
})
