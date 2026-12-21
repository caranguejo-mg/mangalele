import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Board, Event } from '../../shared/jogo'
import { sound } from '../som/efeitos'
import { battleBoard, planBattle, type Battle, type Stage } from './sequencia'

type Frame = {
  board: Board
  event?: Event
  battle?: Battle
  stage?: Stage
}

export function useEffects(incoming: Board, me: number) {
  const latest = useRef(incoming)
  const [frame, setFrame] = useState<Frame>({ board: incoming })
  const { battle, board, event } = frame

  useLayoutEffect(() => {
    const previous = latest.current
    if (previous === incoming) return
    latest.current = incoming
    const count = incoming.seq - previous.seq
    const fresh = count > 0 ? incoming.history.slice(-count) : []
    const attack = fresh.findLast((e) => e.type === 'attack')
    const next = attack && planBattle(previous, attack)
    if (next) {
      setFrame({ board: battleBoard(next, 'guard'), battle: next, stage: 'guard' })
      return
    }
    // Uma atualização de presença ou uma jogada rápida não corta o voo da carta.
    setFrame((current) =>
      current.battle ? current : { board: incoming, event: fresh.at(-1) ?? current.event },
    )
  }, [incoming])

  useLayoutEffect(() => {
    if (!battle) return
    const timers: ReturnType<typeof setTimeout>[] = []
    function after(ms: number, run: () => void) {
      timers.push(setTimeout(run, ms))
    }
    function show(stage: Stage) {
      if (battle) setFrame({ battle, stage, board: battleBoard(battle, stage) })
    }
    if (battle.e.trap !== undefined) sound('trap')
    if (battle.e.result !== 'cancel') after(battle.hit - 220, () => sound('attack'))
    after(battle.hit + 90, () => show('impact'))
    if (battle.winner !== undefined) {
      after(battle.landing - 290, () => sound('capture'))
      after(battle.landing, () => show('score'))
    }
    after(battle.end, () => setFrame({ board: latest.current }))
    return () => timers.forEach(clearTimeout)
  }, [battle])

  useEffect(() => {
    if (!event) return
    sound(event.type)
    const timer = setTimeout(() => setFrame((current) => ({ ...current, event: undefined })), 1450)
    return () => clearTimeout(timer)
  }, [event])

  const active = useRef(board.active)
  useEffect(() => {
    const changed = active.current !== board.active
    active.current = board.active
    if (!changed || board.active !== me || board.winners) return
    const timer = setTimeout(() => sound('turn'), 400)
    return () => clearTimeout(timer)
  }, [board.active, board.winners, me])

  return frame
}
