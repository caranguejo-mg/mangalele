import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Board, Event } from '../../shared/jogo'
import { resolveAttack } from '../../shared/combate'
import { catalog } from '../../shared/cartas'
import { sound } from '../som/efeitos'
import { art } from '../cartas/Carta'

export function useEffects(b: Board, me: number) {
  const last = useRef(b.seq)
  const active = useRef(b.active)
  const [event, setEvent] = useState<Event>()
  useLayoutEffect(() => {
    if (last.current === b.seq) return
    const fresh = b.history.slice(last.current - b.seq)
    last.current = b.seq
    const e = fresh.find((x) => x.type === 'attack') ?? fresh.at(-1)
    if (!e) return
    setEvent(e)
    sound(e.type)
    if (e.type === 'attack' && (e.result === 'win' || e.result === 'loss')) sound('capture')
    const t = setTimeout(() => setEvent(undefined), e.type === 'attack' ? 2100 : 1450)
    return () => clearTimeout(t)
  }, [b.seq])
  useEffect(() => {
    if (active.current !== b.active && b.active === me && !b.winners) {
      const t = setTimeout(() => sound('turn'), 400)
      active.current = b.active
      return () => clearTimeout(t)
    }
    active.current = b.active
  }, [b.active])
  return event
}
export function Combate({ e }: { e: Extract<Event, { type: 'attack' }> }) {
  const { attack, defense } = resolveAttack(e.source, e.target, e.trap)
  const trap = e.trap === undefined ? undefined : catalog[e.trap]
  return (
    <div className="impact" role="status">
      <div className="hit">
        <img src={art(e.source.kind, 'golpe', e.source.id)} alt="" />
        <b>{e.result === 'cancel' ? '✕' : attack + ' × ' + defense}</b>
        <img src={art(e.target.kind)} alt="" />
      </div>
      {e.trap !== undefined && (
        <div className="reveal">
          <img src={art(e.trap)} alt={catalog[e.trap].name} />
          {e.result === 'cancel'
            ? 'Ataque cancelado'
            : trap?.effect === 'protect'
              ? '+' + (defense - e.target.def) + ' de defesa'
              : '−' + (e.source.atk - attack) + ' de ataque'}
        </div>
      )}
      <strong>
        {e.result === 'cancel'
          ? 'Bloqueio!'
          : e.result === 'tie'
            ? 'Empate!'
            : e.result === 'win'
              ? 'Captura!'
              : 'Defesa!'}
      </strong>
      <p>{e.text}</p>
    </div>
  )
}
