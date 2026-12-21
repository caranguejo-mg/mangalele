import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, FastForward, Layers3, X } from 'lucide-react'
import { catalog } from '../../shared/cartas'
import {
  modes,
  type Card,
  type Move,
  type Board,
  type Snapshot,
  type Command,
} from '../../shared/jogo'
import { Carta } from '../cartas/Carta'
import { Mini } from '../cartas/Mini'
import { Modal } from '../ui/dialog'
import { Button } from '../ui/button'
import { Combate, CombatLayer } from './Combate'
import { useEffects } from './useEffects'
import { Ausentes } from './Ausentes'
import { Cestas, Result } from './Placar'
import { Campo } from './Campo'
import { Confirmar, targetOf, type CardMove } from './Confirmar'

export type TableProps = { room: Snapshot; b: Board; send: (cmd: Command) => void; exit: () => void }
function actionLabel(move: CardMove, kind: number) {
  if (move.type === 'place') return move.replace === undefined ? 'Colocar no campo' : 'Escolher troca'
  if (move.target !== undefined) return 'Escolher alvo'
  return catalog[kind].type === 'Geleia' ? 'Preparar geleia' : 'Usar apoio'
}
const names = { place: 'Coloque uma fruta', use: 'Use um apoio', attack: 'Escolha quem ataca' }
const phaseNames = { place: 'Fruta', use: 'Apoio', attack: 'Ataque' }

export function Mesa({ room, b: incoming, send, exit }: TableProps) {
  const me = room.seat
  const { board: b, event: effect, battle, stage } = useEffects(incoming, me)
  const myTurn = !battle && b.active === me && !b.winners
  const [inspectedId, setInspectedId] = useState<number>()
  const [choice, choose] = useState<number>()
  const [confirm, setConfirm] = useState<CardMove>()
  const [back, setBack] = useState(false)
  const [score, setScore] = useState(false)
  const handRef = useRef<HTMLDivElement>(null)
  const players = b.players
  const self = players[me]
  const other = players.map((_, i) => (me + 1 + i) % players.length).slice(0, -1)
  const selected = b.legal.filter((m): m is CardMove => m.type !== 'skip' && m.id === choice)
  const picking = choice !== undefined && selected.length > 0
  const cards = [...b.hand, ...players.flatMap((p) => p.field)]
  const inspect =
    b.trap && b.trap.id === inspectedId ? b.trap : cards.find((c) => c.id === inspectedId)
  function show(c?: Card) {
    setInspectedId(c?.id)
  }
  const first = b.legal.find((m): m is CardMove => m.type !== 'skip' && m.id === inspect?.id)
  const last = b.history.at(-1)
  function clear() {
    show(undefined)
    choose(undefined)
    setConfirm(undefined)
  }
  useEffect(() => {
    clear()
    if (battle) {
      setBack(false)
      setScore(false)
    }
    if (myTurn && handRef.current) {
      const el = handRef.current.querySelector<HTMLElement>('.playable')
      if (el) handRef.current.scrollLeft = Math.max(0, el.offsetLeft - 16)
    }
  }, [b.turn, b.phase, battle])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !inspect && !confirm) choose(undefined)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [inspect, confirm])
  function play(move: Move) {
    clear()
    send({ action: 'play', move, version: room.version })
  }
  function tap(c: Card) {
    const move = selected.find((m) => targetOf(m) === c.id)
    if (move) setConfirm(move)
    else if (picking && choice === c.id) choose(undefined)
    else show(c)
  }
  function highlight(id: number) {
    return picking
      ? selected.some((m) => targetOf(m) === id)
      : b.legal.some((m) => m.type !== 'skip' && m.id === id)
  }
  function field(i: number) {
    return (
      <Campo
        key={i}
        room={room}
        b={b}
        i={i}
        battle={battle}
        choice={choice}
        entered={effect?.type === 'place' ? effect.id : undefined}
        highlight={highlight}
        tap={tap}
        onScore={() => setScore(true)}
        onJam={() => (i === me && b.trap ? show(b.trap) : setBack(true))}
      />
    )
  }

  const hint = picking
    ? b.phase === 'place'
      ? 'Escolha a fruta que sai'
      : 'Toque na fruta alvo'
    : myTurn
      ? names[b.phase]
      : 'Vez de ' + room.members[b.active].name
  const selectedKind = cards.find((c) => c.id === choice)?.kind
  return (
    <main
      className={'board seats-' + players.length}
      data-turn={myTurn ? 'me' : 'other'}
      data-phase={b.phase}
      data-combat={battle?.e.result}
      data-stage={stage}
    >
      <div className="table-line">
        <span>Rodada {Math.ceil(b.turn / players.length)}</span>
        <div className="steps">
          {(['place', 'use', 'attack'] as const).map((p, i) => (
            <span key={p} className={p === b.phase ? 'lit' : ''}>
              {i + 1} {phaseNames[p]}
            </span>
          ))}
        </div>
        <span title="Monte">
          <Layers3 size={16} />
          {b.deck}
        </span>
      </div>
      {!b.winners && <Ausentes room={room} send={send} />}
      <div className="opponents">{other.map(field)}</div>
      {battle ? (
        <Combate battle={battle} stage={stage} />
      ) : (
        <div className={'decision ' + (myTurn ? 'your-turn' : '')}>
          <div>
            <h2 aria-live="polite">{hint}</h2>
            <p>
              {picking && selectedKind !== undefined
                ? catalog[selectedKind].name
                : last?.text || 'Complete a cesta com ' + modes[b.mode].goal + ' capturas.'}
            </p>
          </div>
          {myTurn &&
            (picking ? (
              <Button size="sm" variant="secondary" onClick={clear}>
                <X />
                Cancelar
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => play({ type: 'skip' })}>
                <FastForward />
                {b.phase === 'attack' ? 'Passar' : 'Pular'}
              </Button>
            ))}
          {!myTurn && <span className="waiting">•••</span>}
        </div>
      )}
      {field(me)}
      <div className="hand-zone" inert={!!battle}>
        <div className="hand-head">
          <b>
            Sua mão <span>· {self.cards}</span>
          </b>
          <button
            aria-label="Voltar cartas"
            onClick={() => handRef.current?.scrollBy({ left: -220, behavior: 'smooth' })}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Avançar cartas"
            onClick={() => handRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="hand" ref={handRef}>
          {b.hand.map((c) => (
            <Mini
              key={c.id}
              card={c}
              selected={choice === c.id}
              active={highlight(c.id)}
              onClick={() => tap(c)}
            />
          ))}
          {!b.hand.length && <p>Sem cartas na mão</p>}
        </div>
      </div>
      {inspect && (
        <Modal title={catalog[inspect.kind].name} close={() => show(undefined)} bare>
          <div className="stack center">
            <Carta card={inspect} />
            {first ? (
              <Button
                onClick={() => {
                  if (targetOf(first) !== undefined) {
                    choose(first.id)
                    show(undefined)
                  } else play(first)
                }}
              >
                {actionLabel(first, inspect.kind)}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => show(undefined)}>
                Voltar à mesa
              </Button>
            )}
          </div>
        </Modal>
      )}
      {confirm && (
        <Confirmar
          board={b}
          move={confirm}
          play={play}
          close={() => setConfirm(undefined)}
          inspect={(card) => {
            setConfirm(undefined)
            show(card)
          }}
        />
      )}
      {back && (
        <Modal title="Geleia escondida" close={() => setBack(false)}>
          <p>Ela será revelada no primeiro ataque contra esse jogador.</p>
        </Modal>
      )}
      {score && (
        <Modal title="Cestas" close={() => setScore(false)}>
          <Cestas b={b} room={room} />
        </Modal>
      )}
      {battle && <CombatLayer battle={battle} />}
      {b.winners && <Result b={b} room={room} send={send} exit={exit} />}
    </main>
  )
}
