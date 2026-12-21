import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Board } from '../../shared/jogo'
import { sound } from '../som/efeitos'
import { advancePlayback, receive, type Playback } from './reproducao'
import { battleBoard } from './sequencia'

export function useEffects(incoming: Board, me: number) {
  const [frame, setFrame] = useState<Playback>({ latest: incoming })
  const { battle, stage, latest } = frame
  const event = battle ? undefined : frame.event
  const board = battle && stage ? battleBoard(battle, stage) : latest

  useLayoutEffect(() => {
    if (document.hidden) setFrame({ latest: incoming })
    else setFrame((current) => receive(current, incoming))
  }, [incoming])

  useEffect(() => {
    const leave = () => {
      if (document.hidden) setFrame((current) => ({ latest: current.latest }))
    }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [])

  useLayoutEffect(() => {
    if (!battle) return
    const timers: ReturnType<typeof setTimeout>[] = []
    function after(ms: number, run: () => void) {
      timers.push(setTimeout(run, ms))
    }
    const show = (step: 'impact' | 'score' | 'end') =>
      setFrame((current) => advancePlayback(current, battle, step))
    if (battle.e.trap !== undefined) sound('trap')
    if (battle.e.result !== 'cancel') after(battle.hit - 220, () => sound('attack'))
    after(battle.hit + 90, () => show('impact'))
    if (battle.winner !== undefined) {
      after(battle.landing, () => {
        sound('capture')
        show('score')
      })
    }
    after(battle.end, () => show('end'))
    return () => timers.forEach(clearTimeout)
  }, [battle])

  useEffect(() => {
    if (!event) return
    sound(event.type)
    const timer = setTimeout(
      () =>
        setFrame((current) => (current.event === event ? { ...current, event: undefined } : current)),
      1450,
    )
    return () => clearTimeout(timer)
  }, [event])

  const active = useRef(board.active)
  useEffect(() => {
    if (battle) return
    const changed = active.current !== board.active
    active.current = board.active
    if (!changed || board.active !== me || board.winners || document.hidden) return
    const timer = setTimeout(() => sound('turn'), 400)
    return () => clearTimeout(timer)
  }, [battle, board.active, board.winners, me])

  return { board, event, battle, stage }
}
