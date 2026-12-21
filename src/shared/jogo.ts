export const modes = {
  duel: { name: 'Duelo', size: 2, goal: 6, short: '1 × 1' },
  three: { name: 'Todos contra todos', size: 3, goal: 5, short: '3 pessoas' },
  four: { name: 'Todos contra todos', size: 4, goal: 4, short: '4 pessoas' },
  pairs: { name: 'Duplas', size: 4, goal: 7, short: '2 × 2' },
} as const
export type Mode = keyof typeof modes
export const team = (mode: Mode, seat: number) => (mode === 'pairs' ? seat % 2 : seat)
export const freeForAll = (mode: Mode) => mode === 'three' || mode === 'four'
export const waitingToAttack = (mode: Mode, turn: number, fruit: Fruit) =>
  freeForAll(mode) && fruit.entered === turn
export type Card = { id: number; kind: number }
export type Fruit = Card & { atk: number; def: number; entered: number }
export type Move =
  | { type: 'place'; id: number; replace?: number }
  | { type: 'use'; id: number; target?: number }
  | { type: 'attack'; id: number; target: number }
  | { type: 'skip' }
export type Phase = 'place' | 'use' | 'attack'
export type Event =
  | {
      type: 'place' | 'use' | 'trap' | 'skip'
      text: string
      seat: number
      kind?: number
      id?: number
    }
  | {
      type: 'attack'
      text: string
      seat: number
      source: Fruit
      target: Fruit
      trap?: number
      result: 'win' | 'loss' | 'tie' | 'cancel'
      final: number
    }
export type PlayerView = { field: Fruit[]; cards: number; trap: boolean }
export type Board = {
  mode: Mode
  turn: number
  active: number
  phase: Phase
  deck: number
  players: PlayerView[]
  hand: Card[]
  trap?: Card
  legal: Move[]
  score: number[]
  winners: number[] | null
  history: Event[]
  seq: number
}
export type Member = {
  name: string
  bot: boolean
  online: boolean
  awaySince?: number
  again: boolean
}
export const replacementDelay = 60_000
export function canReplace(member: Member, now: number) {
  return (
    !member.bot &&
    !member.online &&
    member.awaySince !== undefined &&
    now - member.awaySince >= replacementDelay
  )
}
export type Snapshot = {
  serverTime: number
  code: string
  mode: Mode
  owner: number
  seat: number
  members: Member[]
  board: Board | null
  match: number
  version: number
}
export type Session = { code: string; token: string; invite: string }
export type Command =
  | { action: 'exit' | 'again' }
  | { action: 'ready' | 'bot'; version: number }
  | { action: 'remove' | 'swap'; seat: number; version: number }
  | { action: 'play'; move: Move; version: number }
export type Packet =
  | { type: 'pong' }
  | { type: 'state'; room: Snapshot }
  | { type: 'error'; message: string; fatal?: boolean }
