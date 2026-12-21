import { Candy, CupSoda, Leaf, Milk } from 'lucide-react'
import type { Card, Fruit } from '../../shared/jogo'
import { catalog, isFruit } from '../../shared/cartas'

export const art = (k: number, motion = '', seq = 0) =>
  '/cartas/' + k + '.svg' + (motion ? '?m=' + motion + seq + '#' + motion : '')

const typeIcons = { Fruta: Leaf, Suco: CupSoda, Doce: Candy, Geleia: Milk }

export function Carta({ card }: { card: Card | Fruit }) {
  const c = catalog[card.kind]
  const v = 'atk' in card ? card : c
  const Icon = typeIcons[c.type]
  return (
    <div className={'full-card ' + c.type}>
      <article className="carta">
        <header className="cabecalho">
          <span className="tipo">
            <Icon aria-hidden="true" />
            {c.type}
          </span>
          <h2 className="cardname" style={{ fontSize: Math.min(9.6, 146 / c.name.length) + 'cqw' }}>
            {c.name}
          </h2>
        </header>
        <div className="janela">
          <img className="arte" src={art(card.kind, 'vivo')} alt="" />
        </div>
        <section className="descricao">
          <h3 className="cardtitle">{c.title}</h3>
          <p className="cardcopy">{c.text}</p>
        </section>
        {isFruit(card.kind) ? (
          <footer className="atributos">
            <div className="ataque">
              <img src="/sword.svg" alt="" />
              Ataque <strong>{v.atk}</strong>
            </div>
            <div className="defesa">
              <img src="/shield.svg" alt="" />
              Defesa <strong>{v.def}</strong>
            </div>
          </footer>
        ) : (
          <footer className="support-band">
            {c.type === 'Geleia' ? 'Virada para baixo' : 'Uso imediato'}
          </footer>
        )}
      </article>
    </div>
  )
}
