import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Bot,
  Check,
  KeyRound,
  Plus,
  Swords,
  UsersRound,
  UserRound,
  Heart,
} from 'lucide-react'
import { load } from '../armazenamento'
import { art } from '../cartas/Carta'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Modal } from '../ui/dialog'
import type { Connection } from './conexao'
import { modes, type Mode } from '../../shared/jogo'

export function Inicio({ conn }: { conn: Connection }) {
  const [form, setForm] = useState<'create' | 'join' | 'practice' | null>(null)
  const [mode, setMode] = useState<Mode>('duel')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  useEffect(() => setName(load('mgl.nome') || ''), [])
  useEffect(() => {
    if (conn.invite) {
      setForm('join')
      setCode(conn.invite)
    }
  }, [conn.invite])
  function close() {
    setForm(null)
    conn.cancelEntry()
  }
  return (
    <main className="start">
      <div className="showcase">
        <h1 className="logo" aria-label="Mangalelê">
          <svg viewBox="0 0 654 156" aria-hidden="true">
            <g stroke="#592616" strokeLinejoin="round" strokeLinecap="round">
              <path
                d="M73 41 Q32 44 26 12 Q63 4 73 41Z M73 41 Q69 9 104 5 Q108 32 73 41Z"
                strokeWidth="7"
                fill="#85cf52"
              />
              <text
                x="327"
                y="124"
                style={{ textAnchor: 'middle', paintOrder: 'stroke fill' }}
                textLength="623"
                lengthAdjust="spacingAndGlyphs"
                strokeWidth="12"
                fill="#ffdc41"
              >
                Manga<tspan fill="#ff91a7">lelê</tspan>
              </text>
            </g>
          </svg>
        </h1>
        <div className="subtitle">
          <Heart size={16} aria-hidden="true" />
          Batalha de frutas
          <Heart size={16} aria-hidden="true" />
        </div>
        <div className="trio" aria-hidden="true">
          <div className="juice">
            <img src={art(12, 'vivo')} alt="" />
          </div>
          <div className="pine">
            <img src={art(6, 'vivo')} alt="" />
          </div>
          <div className="jam">
            <img src={art(18, 'vivo')} alt="" />
          </div>
          <svg className="sparkles" viewBox="0 0 640 250" fill="#ffc643">
            <path d="M19 40 Q20 56 35 60 Q20 62 19 80 Q16 63 3 60 Q16 56 19 40Z M625 111 Q626 125 640 129 Q626 131 625 146 Q622 131 610 129 Q623 125 625 111Z M451 19 Q453 30 463 33 Q453 35 451 46 Q449 36 439 33 Q450 30 451 19Z" />
            <circle cx="177" cy="58" r="5.5" fill="#ff98a0" />
            <circle cx="588" cy="47" r="5" fill="#ff98a0" />
            <path
              d="M7 154L18 160M16 142L25 150M609 75L617 64M616 84L630 77"
              stroke="#ec9561"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      <div className="actions">
        <Button size="lg" onClick={() => setForm('create')}>
          <Plus strokeWidth={3.5} />
          Criar sala
        </Button>
        <Button size="lg" variant="pink" onClick={() => setForm('join')}>
          <KeyRound />
          Entrar com código
        </Button>
        <Button variant="ghost" onClick={() => setForm('practice')}>
          <Bot />
          Treinar com bots
        </Button>
      </div>
      {form && (
        <Modal
          title={
            form === 'join'
              ? 'Entrar na sala'
              : form === 'practice'
                ? 'Treinar com bots'
                : 'Criar sala'
          }
          close={close}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void conn.enter(
                name.trim(),
                mode,
                form === 'practice',
                form === 'join' ? code : undefined,
              )
            }}
          >
            <label>
              Seu apelido
              <Input
                value={name}
                onChange={(e) => setName(e.currentTarget.value)}
                placeholder="Como te chamam?"
                required
                maxLength={16}
                autoComplete="nickname"
              />
            </label>
            {form === 'join' ? (
              <label>
                Código da sala
                <Input
                  className="code"
                  placeholder="ABCDE"
                  value={code}
                  required
                  minLength={5}
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={12}
                  onChange={(e) =>
                    setCode(
                      e.currentTarget.value
                        .replace(/[^a-zA-Z0-9]/g, '')
                        .toUpperCase()
                        .slice(0, 5),
                    )
                  }
                  autoComplete="off"
                />
              </label>
            ) : (
              <fieldset>
                <legend>Modo de jogo</legend>
                <div className="choices">
                  {(Object.keys(modes) as Mode[]).map((key) => {
                    const data = modes[key],
                      Icon = key === 'duel' ? Swords : key === 'pairs' ? UsersRound : UserRound
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={mode === key}
                        onClick={() => setMode(key)}
                      >
                        <Icon size={22} />
                        <span>
                          {data.name}
                          <small>
                            {data.short} · {data.goal} capturas
                          </small>
                        </span>
                        {mode === key && <Check size={22} />}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            )}
            {conn.formError && (
              <p role="alert" className="accent">
                {conn.formError}
              </p>
            )}
            <Button
              disabled={
                conn.status === 'request' || !name.trim() || (form === 'join' && code.length !== 5)
              }
              type="submit"
            >
              {conn.status === 'request'
                ? 'Conectando…'
                : form === 'join'
                  ? 'Entrar'
                  : form === 'practice'
                    ? 'Começar treino'
                    : 'Criar sala'}
              <ArrowRight />
            </Button>
          </form>
        </Modal>
      )}
    </main>
  )
}
