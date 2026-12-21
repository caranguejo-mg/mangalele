import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog } from '../src/shared/cartas'
import { modes, team, type Fruit, type Mode } from '../src/shared/jogo'
import { startMatch, play, view, fight, legal } from '../src/backend/partida/motor'
import { decide } from '../src/backend/partida/bot'

function rng(seed: number) {
  return (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
}
const names = ['A', 'B', 'C', 'D']
const fruit = (id: number, kind: number, atk = 3, def = 3): Fruit => ({
  id,
  kind,
  atk,
  def,
  entered: 0,
})
function duel() {
  const g = startMatch('duel', names.slice(0, 2), rng(42))
  g.active = 0
  g.turn = 3
  g.players[0].field = [fruit(101, 2)]
  g.players[1].field = [fruit(102, 1)]
  return g
}
test('72 cartas, efeitos e valores do catálogo original', () => {
  const csv = readFileSync('simulacao/cartas.csv', 'utf8').trim().split(/\r?\n/).slice(1)
  assert.equal(
    catalog.reduce((n, c) => n + c.copies, 0),
    72,
  )
  assert.equal(catalog.length, csv.length)
  for (const [i, c] of catalog.entries()) {
    const [type, n, a, d, ...effect] = csv[i].split(',')
    assert.equal(c.type, type)
    assert.equal(c.atk, Number(a))
    assert.equal(c.def, Number(d))
    assert.equal(c.text, effect.join(',').replaceAll('"', ''))
    assert(c.name.endsWith(n))
  }
})

test('Desgaste e espinhos nas duas direções, empate e 3 geleias (672 casos)', () => {
  for (const spikes of [false, true])
    for (const trap of [-1, 18, 19, 20])
      for (let x = 1; x <= 6; x++)
        for (let y = 0; y <= 6; y++) {
          const g = duel(),
            a = g.players[0].field[0],
            b = g.players[1].field[0]
          if (spikes) {
            a.kind = 6
            b.kind = 7
          }
          if (trap !== -1) g.players[1].trap = { kind: trap, id: 105 }
          a.atk = x
          b.def = y
          const delta =
            Math.max(0, x - (trap === 20 ? 2 : 0)) - Math.min(6, y + (trap === 19 ? 2 : 0))
          fight(g, a, b)
          assert.equal(g.players[1].trap, undefined)
          assert.equal(a.def, 3)
          assert.equal(b.atk, 3)
          if (trap === 18) {
            assert.deepEqual(g.score, [0, 0])
            assert.equal(a.atk, x)
            assert.equal(b.def, y)
            continue
          }
          assert.equal(g.players[0].field.length, Number(delta >= 0))
          assert.equal(g.players[1].field.length, Number(delta <= 0))
          assert.deepEqual(g.score, [Number(delta > 0), Number(delta < 0)])
          const rest = Math.max(0, Math.abs(delta) - (spikes ? 2 : 0))
          if (delta >= 0) assert.equal(a.atk, rest)
          if (delta <= 0) assert.equal(b.def, rest)
        }
})
test('Colocação, troca com campo cheio, recuperação, compra e meta na defesa', () => {
  for (let kind = 0; kind < 12; kind++) {
    const g = duel(),
      p = g.players[0]
    p.hand = [{ id: 100, kind }]
    p.field = []
    g.score = [0, 1]
    const n = g.deck.length
    play(g, 0, { type: 'place', id: 100 })
    const f = p.field[0]
    assert.equal(f.atk, catalog[kind].atk + Number(kind >= 8))
    assert.equal(f.def, catalog[kind].def + Number(kind >= 8))
    assert.equal(g.deck.length, n - Number(kind === 4 || kind === 5))
  }
  const g = duel(),
    p = g.players[0]
  p.field.push(fruit(104, 0), fruit(105, 1))
  p.hand = [{ kind: 0, id: 100 }]
  assert.throws(() => play(g, 0, { type: 'place', id: 100 }))
  play(g, 0, { type: 'place', id: 100, replace: 104 })
  assert.equal(p.field.length, 3)
  assert(!p.field.some((f) => f.id === 104))
  assert.deepEqual(g.score, [0, 0])
  g.score = [0, 5]
  g.players[1].field[0].def = 6
  play(g, 0, { type: 'attack', id: 101, target: 102 })
  assert.deepEqual(g.winners, [1])
})
test('Apoios, mão reservada e geleia secreta', () => {
  for (let kind = 12; kind <= 20; kind++) {
    const g = duel(),
      p = g.players[0]
    g.phase = 'use'
    p.hand = [{ id: 103, kind }]
    play(g, 0, {
      type: 'use',
      id: 103,
      ...(kind <= 13 ? { target: 102 } : kind >= 15 && kind < 18 ? { target: 101 } : {}),
    })
    if (kind === 14) assert.equal(p.hand.length, 2)
    if (kind === 12) assert.equal(g.players[1].field[0].def, 1)
    if (kind === 13) assert.equal(g.players[1].field[0].atk, 1)
    if (kind >= 15 && kind <= 17)
      assert.deepEqual(
        [p.field[0].atk, p.field[0].def],
        [
          [5, 3],
          [3, 5],
          [4, 4],
        ][kind - 15],
      )
    if (kind >= 18) {
      const rival = view(g, 1)
      assert.equal(rival.trap, undefined)
      assert.equal(rival.players[0].trap, true)
      assert.deepEqual(rival.legal, [])
      assert(!('hand' in rival.players[0]))
      assert.equal(typeof rival.deck, 'number')
      assert(!JSON.stringify(rival).includes('"id":103'))
      assert.equal(view(g, 0).trap?.kind, kind)
    }
  }
})
test('Primeira rodada, reposição, turno indevido, movimento falso e empate por fim do monte', () => {
  const g = duel()
  g.turn = 1
  g.players[0].field = []
  g.deck = [
    { kind: 11, id: 200 },
    { kind: 14, id: 201 },
  ]
  assert.throws(() => play(g, 1, { type: 'skip' }))
  assert.throws(() => play(g, 0, { type: 'place', id: 888 }))
  play(g, 0, { type: 'skip' })
  assert.equal(g.players[0].field[0].atk, 5)
  assert.equal(g.active, 1)
  assert.equal(g.phase, 'place')
  play(g, 1, { type: 'skip' })
  assert.deepEqual(g.winners, [0, 1])
})

for (const mode of Object.keys(modes) as Mode[])
  test('500 partidas completas de ' + mode, () => {
    const turns: number[] = []
    for (let i = 1; i <= 500; i++) {
      const g = startMatch(mode, names.slice(0, modes[mode].size), rng(i * 7877))
      let count = 0
      while (!g.winners) {
        assert(++count < 230)
        const b = view(g, g.active)
        const m = decide(b)
        if (mode === 'pairs' || mode === 'duel') {
          if (b.turn <= b.players.length) assert.equal(b.phase, 'place')
        }
        if (m.type === 'attack') {
          const t = b.players.findIndex((p) => p.field.some((f) => f.id === m.target))
          assert.notEqual(team(mode, t), team(mode, g.active))
          if (mode === 'three' || mode === 'four')
            assert.notEqual(b.players[b.active].field.find((f) => f.id === m.id)?.entered, b.turn)
        }
        play(g, g.active, m)
        for (const p of g.players) {
          assert(p.field.length <= 3)
          assert(p.field.every((f) => Math.min(f.atk, f.def) >= 0 && Math.max(f.atk, f.def) <= 6))
        }
      }
      assert(g.winners.length)
      assert.deepEqual(legal(g), [])
      assert(
        Math.max(...g.score) === modes[mode].goal ||
          (!g.deck.length && g.turn % g.players.length === 0),
      )
      turns.push(g.turn)
    }
    turns.sort((a, b) => a - b)
    console.log(mode, 'P10, mediana, P90', turns[50], turns[250], turns[450])
  })

test('Bot em duplas escolhe o doce pelo campo rival, sem contar o parceiro como alvo', () => {
  const g = startMatch('pairs', names, rng(7))
  g.turn = 6
  g.phase = 'use'
  g.active = 0
  g.players[0].hand = [{ kind: 15, id: 100 }]
  g.players[0].field = [fruit(101, 1, 1), fruit(102, 0, 4)]
  g.players[1].field = [fruit(103, 1, 3, 5)]
  g.players[2].field = [fruit(104, 1, 3, 2)]
  assert.deepEqual(decide(view(g, 0)), { type: 'use', id: 100, target: 102 })
})

test('Ao escolher um apoio, o bot respeita o turno de espera em todos contra todos', () => {
  const g = startMatch('three', names.slice(0, 3), rng(7))
  g.turn = 6
  g.phase = 'use'
  g.active = 0
  g.players[0].hand = [{ kind: 15, id: 100 }]
  g.players[0].field = [{ ...fruit(101, 1, 4), entered: 6 }, fruit(102, 0, 4)]
  g.players[1].field = [fruit(103, 1, 3, 5)]
  assert.deepEqual(decide(view(g, 0)), { type: 'use', id: 100, target: 102 })
})

test('Os espinhos só causam desgaste extra quando a fruta espinhosa é capturada', () => {
  const g = duel()
  const a = fruit(101, 6, 5)
  const d = fruit(102, 0, 3, 2)
  g.players[0].field = [a]
  g.players[1].field = [d]
  fight(g, a, d)
  assert.equal(a.atk, 3)
  const next = fruit(103, 7, 2, 2)
  g.players[1].field = [next]
  fight(g, a, next)
  assert.equal(a.atk, 0)
  assert.deepEqual(g.score, [2, 0])
})

test('Uma jogada com alvo indevido é rejeitada sem alterar a mesa', () => {
  const g = duel()
  g.phase = 'attack'
  const before = structuredClone(g)
  assert.throws(() => play(g, 0, { type: 'attack', id: 101, target: 101 }), /disponível/)
  assert.deepEqual(g, before)
})
