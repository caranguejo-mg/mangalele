import { Bot, Layers3, ShieldQuestion, Sprout, ShoppingBasket } from 'lucide-react'
import { modes, team, type Board, type Fruit, type Snapshot } from '../../shared/jogo'
import { art } from '../cartas/Carta'
import { catalog } from '../../shared/cartas'
import type { Battle } from './sequencia'
import { Mini } from '../cartas/Mini'

type Props = {
  room: Snapshot
  b: Board
  i: number
  battle?: Battle
  choice?: number
  entered?: number
  highlight: (id: number) => boolean
  tap: (fruit: Fruit) => void
  onScore: () => void
  onJam: () => void
}

export function Campo({
  room,
  b,
  i,
  battle,
  choice,
  entered,
  highlight,
  tap,
  onScore,
  onJam,
}: Props) {
  const me = room.seat,
    p = b.players[i],
    m = room.members[i],
    ally = team(room.mode, me) === team(room.mode, i)
  const jam = battle?.defender === i ? battle.e.trap : undefined
  return (
    <section
      inert={!!battle}
      className={'side ' + (i === me ? 'own' : 'rival') + (i === b.active ? ' current' : '')}
      aria-label={'Campo de ' + m.name}
    >
      <div className="side-top">
        <div className="person">
          {m.bot ? <Bot size={16} /> : <i />}
          <strong>{i === me ? 'Você' : m.name}</strong>
          {ally && i !== me && <small>Dupla</small>}
        </div>
        <button className="basket" data-seat={i} onClick={onScore} aria-label={'Placar de ' + m.name}>
          <ShoppingBasket />
          {b.score[team(b.mode, i)]}/{modes[b.mode].goal}
        </button>
        <span className="count" aria-label="Cartas na mão">
          <Layers3 />
          {p.cards}
        </span>
      </div>
      <div className="slots">
        {[0, 1, 2].map((j) => {
          const f = p.field[j]
          return f ? (
            <Mini
              key={f.id}
              card={f}
              active={highlight(f.id)}
              selected={choice === f.id}
              enter={entered === f.id}
              fighter={
                battle?.e.source.id === f.id
                  ? 'attacker'
                  : battle?.e.target.id === f.id
                    ? 'defender'
                    : undefined
              }
              onClick={() => tap(f)}
            />
          ) : (
            <span className="empty" key={'slot' + j}>
              <Sprout aria-hidden="true" />
            </span>
          )
        })}
        {jam !== undefined ? (
          <span className="hidden-jam jam-reveal">
            <img src={art(jam)} alt={catalog[jam].name} />
          </span>
        ) : (
          <button
            className={'hidden-jam ' + (p.trap ? 'prepared' : '')}
            aria-label={p.trap ? 'Geleia preparada' : 'Lugar da geleia'}
            disabled={!p.trap}
            onClick={onJam}
          >
            <ShieldQuestion />
            <span>{p.trap ? '?' : 'Geleia'}</span>
          </button>
        )}
      </div>
    </section>
  )
}
