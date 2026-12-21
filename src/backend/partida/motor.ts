import { randomInt } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { GameError } from '../erros.ts'
import { resolveAttack } from '../../shared/combate.ts'
import { catalog, clampStat, isFruit } from '../../shared/cartas.ts'
import {
  freeForAll,
  waitingToAttack,
  modes,
  team,
  type Board,
  type Mode,
  type Fruit,
  type Card,
  type Event,
  type Move,
  type Phase,
} from '../../shared/jogo.ts'

type Player = { hand: Card[]; field: Fruit[]; trap?: Card }
export type Match = {
  mode: Mode
  deck: Card[]
  players: Player[]
  active: number
  turn: number
  phase: Phase
  score: number[]
  history: Event[]
  seq: number
  winners: number[] | null
  names: string[]
}

const current = (g: Match) => g.players[g.active]
const side = (g: Match, i: number) => team(g.mode, i)
const rival = (g: Match, i: number) => side(g, i) !== side(g, g.active)
const opponents = (g: Match) => g.players.flatMap((p, i) => (rival(g, i) ? p.field : []))
function log(g: Match, e: Event) {
  g.history.push(e)
  g.seq++
  if (g.history.length > 80) g.history.shift()
}
function draw(g: Match, seat: number) {
  const c = g.deck.pop()
  if (c) g.players[seat].hand.push(c)
}

export function startMatch(
  mode: Mode,
  names: string[],
  pick: (max: number) => number = randomInt,
): Match {
  if (names.length !== modes[mode].size) throw new GameError('Ainda há lugares livres.')
  const kinds = catalog.flatMap((c, k) => Array<number>(c.copies).fill(k))
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = pick(i + 1)
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  const g: Match = {
    mode,
    names,
    deck: kinds.map((kind, id) => ({ kind, id })),
    active: pick(names.length),
    turn: 1,
    phase: 'place',
    players: names.map(() => ({ hand: [], field: [] })),
    score: Array(mode === 'pairs' ? 2 : names.length).fill(0),
    history: [],
    seq: 0,
    winners: null,
  }
  for (let i = 0; i < names.length; i++) for (let j = 0; j < 5; j++) draw(g, i)
  draw(g, g.active)
  settle(g)
  return g
}

export function legal(g: Match): Move[] {
  if (g.winners) return []
  const p = current(g),
    moves: Move[] = []
  if (g.phase === 'place') {
    for (const c of p.hand)
      if (isFruit(c.kind)) {
        if (p.field.length < 3) moves.push({ type: 'place', id: c.id })
        else for (const f of p.field) moves.push({ type: 'place', id: c.id, replace: f.id })
      }
  } else if (freeForAll(g.mode) || g.turn > g.players.length) {
    if (g.phase === 'use') {
      for (const c of p.hand) {
        const card = catalog[c.kind]
        if (card.type === 'Fruta') continue
        if (card.type === 'Geleia' || card.effect === 'drawTwo') {
          if (card.type !== 'Geleia' || !p.trap) moves.push({ type: 'use', id: c.id })
        } else
          for (const f of card.type === 'Suco' ? opponents(g) : p.field)
            moves.push({ type: 'use', id: c.id, target: f.id })
      }
    } else
      for (const f of p.field) {
        if (!f.atk || waitingToAttack(g.mode, g.turn, f)) continue
        for (const t of opponents(g)) moves.push({ type: 'attack', id: f.id, target: t.id })
      }
  }
  return [...moves, { type: 'skip' }]
}

function place(g: Match, c: Card, rescue = false) {
  const p = current(g),
    k = c.kind,
    card = catalog[k],
    own = g.score[side(g, g.active)]
  const bonus = Number(
    (card.effect === 'comeback' && Math.max(...g.score) > own) ||
      (card.effect === 'first' && !p.field.length),
  )
  p.field.push({ ...c, atk: card.atk + bonus, def: card.def + bonus, entered: g.turn })
  const extra = card.effect === 'draw'
  const drew = extra && g.deck.length > 0
  if (extra) draw(g, g.active)
  log(g, {
    type: 'place',
    seat: g.active,
    id: c.id,
    kind: k,
    text:
      g.names[g.active] +
      (rescue ? ' repôs ' : ' colocou ') +
      card.name +
      (bonus ? ' (+1/+1)' : '') +
      (drew ? ' e comprou uma carta' : '') +
      '.',
  })
}

function use(g: Match, c: Card, target?: number) {
  const k = c.kind,
    p = current(g)
  const f = g.players.flatMap((v) => v.field).find((v) => v.id === target)
  const card = catalog[k]
  if (card.type === 'Geleia') {
    p.trap = c
    log(g, { type: 'trap', seat: g.active, text: g.names[g.active] + ' preparou uma geleia.' })
    return
  }
  if (card.effect === 'drawTwo') {
    draw(g, g.active)
    draw(g, g.active)
  } else if (f) {
    switch (card.effect) {
      case 'weakenAttack':
        f.atk = clampStat(f.atk - 2)
        break
      case 'weakenDefense':
        f.def = clampStat(f.def - 2)
        break
      case 'boostAttack':
        f.atk = clampStat(f.atk + 2)
        break
      case 'boostDefense':
        f.def = clampStat(f.def + 2)
        break
      case 'boostBoth':
        f.atk = clampStat(f.atk + 1)
        f.def = clampStat(f.def + 1)
    }
  }
  log(g, {
    type: 'use',
    seat: g.active,
    kind: k,
    id: target,
    text:
      g.names[g.active] + ' usou ' + catalog[k].name + (f ? ' em ' + catalog[f.kind].name : '') + '.',
  })
}

export function fight(g: Match, source: Fruit, target: Fruit) {
  const i = g.active,
    j = g.players.findIndex((p) => p.field.includes(target)),
    defender = g.players[j]
  const trap = defender.trap?.kind
  delete defender.trap
  const { result, final, spikes } = resolveAttack(source, target, trap)
  const event = {
    result,
    final,
    type: 'attack' as const,
    seat: i,
    source: { ...source },
    target: { ...target },
    trap,
  }
  const lead = trap === undefined ? '' : catalog[trap].name + '! '
  if (result === 'cancel') {
    log(g, {
      ...event,
      text: lead + 'Ataque de ' + catalog[source.kind].name + ' cancelado.',
    })
    return
  }
  if (result === 'tie') {
    source.atk = 0
    target.def = 0
    log(g, {
      ...event,
      text:
        lead +
        catalog[source.kind].name +
        ' e ' +
        catalog[target.kind].name +
        ' empataram. Ataque e defesa usados zerados.',
    })
    return
  }
  const [winner, loser, lost, won] =
    result === 'win' ? ([i, j, target, source] as const) : ([j, i, source, target] as const)
  if (result === 'win') source.atk = final
  else target.def = final
  g.players[loser].field = g.players[loser].field.filter((c) => c.id !== lost.id)
  g.score[side(g, winner)]++
  log(g, {
    ...event,
    text:
      lead +
      g.names[winner] +
      ' capturou ' +
      catalog[lost.kind].name +
      ' com ' +
      catalog[won.kind].name +
      (spikes ? ' (espinhos)' : '') +
      '. Restou ' +
      final +
      (result === 'win' ? ' ATQ.' : ' DEF.'),
  })
}

function advance(g: Match) {
  const p = current(g)
  if (g.phase === 'place') {
    if (!p.field.length)
      while (g.deck.length) {
        const c = g.deck.pop()!
        if (isFruit(c.kind)) {
          place(g, c, true)
          break
        }
      }
    g.phase = 'use'
  } else if (g.phase === 'use') g.phase = 'attack'
  else {
    const high = Math.max(...g.score)
    if (high >= modes[g.mode].goal || (!g.deck.length && g.turn % g.players.length === 0)) {
      g.winners = g.score.flatMap((s, i) => (s === high ? [i] : []))
      return
    }
    g.turn++
    g.active = (g.active + 1) % g.players.length
    g.phase = 'place'
    draw(g, g.active)
  }
}

// O servidor pula apenas etapas sem nenhuma decisão possível.
function settle(g: Match) {
  while (!g.winners && legal(g).length === 1) advance(g)
}

export function play(g: Match, seat: number, input: Move) {
  if (g.winners || seat !== g.active) throw new GameError('Não é a sua vez.')
  const move = legal(g).find((candidate) => isDeepStrictEqual(candidate, input))
  if (!move) throw new GameError('Essa jogada não está disponível.')
  const p = current(g)
  if (move.type === 'place' || move.type === 'use') {
    const [c] = p.hand.splice(
      p.hand.findIndex((v) => v.id === move.id),
      1,
    )
    if (move.type === 'place') {
      if (move.replace !== undefined) p.field = p.field.filter((f) => f.id !== move.replace)
      place(g, c)
    } else use(g, c, move.target)
  } else if (move.type === 'attack') {
    fight(
      g,
      p.field.find((c) => c.id === move.id)!,
      opponents(g).find((c) => c.id === move.target)!,
    )
  } else if (g.phase === 'attack')
    log(g, { type: 'skip', seat, text: g.names[seat] + ' passou a vez.' })
  advance(g)
  settle(g)
}

export function view(g: Match, seat: number): Board {
  return {
    mode: g.mode,
    active: g.active,
    turn: g.turn,
    phase: g.phase,
    deck: g.deck.length,
    seq: g.seq,
    history: g.history,
    score: g.score,
    winners: g.winners,
    hand: g.players[seat].hand,
    trap: g.players[seat].trap,
    players: g.players.map((p) => ({ cards: p.hand.length, field: p.field, trap: !!p.trap })),
    legal: g.active === seat ? legal(g) : [],
  }
}
