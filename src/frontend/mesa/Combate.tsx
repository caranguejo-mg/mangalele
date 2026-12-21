import { useLayoutEffect, useRef } from 'react'
import { ShieldCheck, Sparkle, Star } from 'lucide-react'
import { catalog } from '../../shared/cartas'
import { animateBattle } from './animar'
import type { Battle, Stage } from './sequencia'

const results = { win: 'Captura!', loss: 'Defesa!', tie: 'Empate!', cancel: 'Bloqueio!' }

export function Combate({ battle, stage }: { battle: Battle; stage?: Stage }) {
  const { e, attack, defense } = battle
  const attacker = catalog[e.source.kind].name
  const defender = catalog[e.target.kind].name
  const jam = e.trap === undefined ? undefined : catalog[e.trap]
  const adjustment =
    jam?.effect === 'protect' && defense > e.target.def
      ? ' · +' + (defense - e.target.def) + ' DEF'
      : jam?.effect === 'stick'
        ? ' · −' + (e.source.atk - attack) + ' ATQ'
        : ''
  return (
    <div className="decision combat-info" role="status" aria-atomic="true">
      <div>
        <h2>{stage === 'guard' ? 'Ataque!' : results[e.result]}</h2>
        <p>
          {jam ? jam.name + adjustment : attacker + ' contra ' + defender}
          {battle.spikes && ' · Espinhos'}
        </p>
        {stage !== 'guard' && <span className="sr-only">{e.text}</span>}
      </div>
      <div className="comparison">
        <b>
          <img src="/sword.svg" alt="Ataque" />
          {attack}
        </b>
        ×
        <b>
          <img src="/shield.svg" alt="Defesa" />
          {defense}
        </b>
      </div>
    </div>
  )
}

function Points({
  value,
  effect,
  icon,
}: {
  value: number
  effect: string
  icon: 'sword' | 'shield'
}) {
  if (!value) return null
  return (
    <span className={'points ' + icon} data-fx={effect}>
      <img src={'/' + icon + '.svg'} alt="" />
      {value > 0 ? '+' : '−'}
      {Math.abs(value)}
    </span>
  )
}

export function CombatLayer({ battle }: { battle: Battle }) {
  const layer = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (layer.current) return animateBattle(layer.current, battle)
  }, [battle])
  const { e, attack, defense, atkLoss, defLoss, captured } = battle
  return (
    <div className="battle-layer" aria-hidden="true" ref={layer}>
      {e.result === 'cancel' ? (
        <ShieldCheck className="block-badge" strokeWidth={2.6} />
      ) : (
        <div className="burst">
          <i />
          {Array.from({ length: 8 }, (_, i) => {
            const Icon = i % 2 ? Sparkle : Star
            return <Icon key={i} strokeWidth={2} />
          })}
        </div>
      )}
      <Points value={attack - e.source.atk} effect="stick" icon="sword" />
      <Points value={defense - e.target.def} effect="protect" icon="shield" />
      <Points value={-atkLoss} effect="attack" icon="sword" />
      <Points value={-defLoss} effect="defense" icon="shield" />
      {captured !== undefined && (
        <span className="points prize" data-fx="capture">
          +1
        </span>
      )}
    </div>
  )
}
