import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { canReplace, replacementDelay } from '../../shared/jogo'
import type { TableProps } from './Mesa'

export function Ausentes({ room, send }: Pick<TableProps, 'room' | 'send'>) {
  // O relógio do aparelho pode estar adiantado ou atrasado em relação ao servidor.
  const [clock, setClock] = useState({ start: room.serverTime, elapsed: 0 })
  const now = room.serverTime + (clock.start === room.serverTime ? clock.elapsed : 0)
  const missing = room.members.flatMap((member, seat) => (member.online ? [] : [{ member, seat }]))
  const waiting = missing.some(({ member }) => !canReplace(member, now))
  useEffect(() => {
    if (!waiting) return
    const received = performance.now()
    const timer = setInterval(() => {
      setClock({ start: room.serverTime, elapsed: performance.now() - received })
    }, 1000)
    return () => clearInterval(timer)
  }, [waiting, room.serverTime])
  if (!missing.length) return null
  return (
    <aside className="offline" aria-label="Jogadores desconectados">
      {missing.map(({ member, seat }) => {
        const remaining = Math.ceil(((member.awaySince ?? now) + replacementDelay - now) / 1000)
        return (
          <div key={seat}>
            <WifiOff size={16} />
            <span>{member.name} desconectou</span>
            {canReplace(member, now) ? (
              <button
                aria-label={'Substituir ' + member.name + ' por bot'}
                onClick={() => send({ action: 'remove', seat, version: room.version })}
              >
                Substituir por bot
              </button>
            ) : (
              <span>Aguardando {remaining}s</span>
            )}
          </div>
        )
      })}
    </aside>
  )
}
