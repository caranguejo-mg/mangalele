import { catalog, isFruit } from '../../shared/cartas'
import type { Card, Fruit } from '../../shared/jogo'
import { art } from './Carta'
export function Mini({
  card,
  onClick,
  active = false,
  selected = false,
  enter = false,
  fighter,
}: {
  card: Card | Fruit
  onClick: () => void
  active?: boolean
  selected?: boolean
  enter?: boolean
  fighter?: 'attacker' | 'defender'
}) {
  const c = catalog[card.kind],
    v = 'atk' in card ? card : c
  return (
    <button
      className={
        'mini ' +
        c.type +
        (active ? ' playable' : '') +
        (selected ? ' picked' : '') +
        (enter ? ' pop' : '')
      }
      data-id={card.id}
      data-fighter={fighter}
      aria-label={c.name + (isFruit(card.kind) ? ', ataque ' + v.atk + ', defesa ' + v.def : '')}
      onClick={onClick}
    >
      <span className="mini-inner">
        <span className="mini-name">{c.name.replace(/^(Suco|Geleia) de /, '')}</span>
        <img
          draggable="false"
          className="fig"
          src={art(card.kind, fighter === 'attacker' ? 'golpe' : enter ? 'entrar' : '', card.id)}
          alt=""
        />
        {isFruit(card.kind) ? (
          <span className="mini-values">
            <span>
              <img src="/sword.svg" alt="" />
              {v.atk}
            </span>
            <span>
              <img src="/shield.svg" alt="" />
              {v.def}
            </span>
          </span>
        ) : (
          <span className="mini-type">{c.type}</span>
        )}
      </span>
    </button>
  )
}
