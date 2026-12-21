import { Check } from 'lucide-react'
import { catalog } from '../../shared/cartas'
import { resolveAttack } from '../../shared/combate'
import type { Board, Card, Fruit, Move } from '../../shared/jogo'
import { Mini } from '../cartas/Mini'
import { Button } from '../ui/button'
import { Modal } from '../ui/dialog'

export type CardMove = Exclude<Move, { type: 'skip' }>
export const targetOf = (move: CardMove) => (move.type === 'place' ? move.replace : move.target)

function Preview({ attacker, target, hidden }: { attacker: Fruit; target: Fruit; hidden: boolean }) {
  const { result, final, spikes } = resolveAttack(attacker, target)
  const win = result === 'win'
  return (
    <>
      <b>
        {attacker.atk} de ataque contra {target.def} de defesa
      </b>
      {hidden ? (
        <p className="accent">Há uma geleia escondida. O resultado pode mudar.</p>
      ) : result === 'tie' ? (
        <p>Empate. Os dois atributos usados vão a zero.</p>
      ) : (
        <p>
          {win
            ? 'Você captura ' + catalog[target.kind].name
            : 'O rival captura ' + catalog[attacker.kind].name}
          . {win ? 'Seu ataque' : 'A defesa rival'} fica em <strong>{final}</strong>
          {spikes ? ' após os espinhos' : ''}.
        </p>
      )}
    </>
  )
}

const labels = {
  attack: ['Confirmar ataque', 'Atacar'],
  place: ['Confirmar troca', 'Trocar'],
  use: ['Usar apoio', 'Confirmar'],
}

type Props = {
  board: Board
  move: CardMove
  close: () => void
  inspect: (card: Card) => void
  play: (move: CardMove) => void
}

export function Confirmar({ board, move, close, inspect, play }: Props) {
  const attacker = board.players[board.active].field.find((f) => f.id === move.id)
  const source = move.type === 'attack' ? attacker : board.hand.find((c) => c.id === move.id)
  const targetId = targetOf(move)
  const player = board.players.find((p) => p.field.some((f) => f.id === targetId))
  const target = player?.field.find((f) => f.id === targetId)
  if (!source || !player || !target) return null
  const [title, action] = labels[move.type]
  return (
    <Modal title={title} close={close}>
      <div className="stack center">
        <div className="versus">
          <Mini card={source} onClick={() => inspect(source)} />
          <span>{move.type === 'attack' ? 'VS' : '→'}</span>
          <Mini card={target} onClick={() => inspect(target)} />
        </div>
        {attacker ? (
          <Preview attacker={attacker} target={target} hidden={player.trap} />
        ) : (
          <p>
            {move.type === 'place'
              ? 'Descarte ' +
                catalog[target.kind].name +
                ' para colocar ' +
                catalog[source.kind].name +
                '.'
              : catalog[source.kind].text}
          </p>
        )}
        <Button onClick={() => play(move)}>
          <Check />
          {action}
        </Button>
      </div>
    </Modal>
  )
}
