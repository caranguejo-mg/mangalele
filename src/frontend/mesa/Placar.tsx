import { useEffect } from 'react'
import { Crown, ShoppingBasket, Trophy } from 'lucide-react'
import { team, modes } from '../../shared/jogo'
import { Modal } from '../ui/dialog'
import { Ausentes } from './Ausentes'
import { Button } from '../ui/button'
import { sound } from '../som/efeitos'

import type { TableProps } from './Mesa'

export function Cestas({ room, b }: Pick<TableProps, 'room' | 'b'>) {
  return (
    <div className="stack">
      {b.score.map((n, i) => (
        <div className="seat" key={i}>
          {b.winners?.includes(i) ? (
            <Crown fill="#ffda48" stroke="currentColor" />
          ) : (
            <ShoppingBasket />
          )}
          <span>
            {room.members
              .filter((_, j) => team(b.mode, j) === i)
              .map((m) => m.name)
              .join(' + ')}
          </span>
          <b>
            {n} / {modes[b.mode].goal}
          </b>
        </div>
      ))}
    </div>
  )
}
export function Result({ room, b, send, exit }: TableProps) {
  const win = b.winners!.includes(team(room.mode, room.seat))
  const title = win
    ? b.winners!.length > 1
      ? 'Vitória compartilhada'
      : 'Você venceu!'
    : 'Fim da partida'
  useEffect(() => {
    const t = setTimeout(() => sound(win ? 'win' : 'lose'), 200)
    return () => clearTimeout(t)
  }, [])
  const ready = room.members[room.seat].again
  return (
    <Modal
      title={
        <>
          <Trophy fill="#ffda48" stroke="currentColor" size={52} className="mx-auto mb-3" />
          {title}
        </>
      }
    >
      <div className="stack center">
        <p>
          {b.turn} turnos ·{' '}
          {Math.max(...b.score) >= modes[b.mode].goal ? 'Cesta completa' : 'Fim do monte'}
        </p>
        <Cestas room={room} b={b} />
        <Ausentes room={room} send={send} />
        <Button disabled={ready} onClick={() => send({ action: 'again' })}>
          {ready ? 'Aguardando os outros…' : 'Jogar novamente'}
        </Button>
        <Button variant="secondary" onClick={exit}>
          Voltar ao início
        </Button>
      </div>
    </Modal>
  )
}
