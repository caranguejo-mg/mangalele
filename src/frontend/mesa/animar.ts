import { clamp, fitMove } from './limites'
import type { Battle } from './sequencia'

function center(el: Element, origin: DOMRect) {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { x: left - origin.left + width / 2, y: top - origin.top + height / 2, width, height }
}

function pose(x = 0, y = 0, angle = 0, scale = 1) {
  return { transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})` }
}

function anchor(el: HTMLElement | SVGElement, x: number, y: number) {
  el.style.left = x + 'px'
  el.style.top = y + 'px'
}

export function animateBattle(layer: HTMLElement, battle: Battle) {
  const { e, hit, landing, winner } = battle
  const board = layer.closest('.board')
  const source = board?.querySelector<HTMLElement>('[data-fighter="attacker"]')
  const target = board?.querySelector<HTMLElement>('[data-fighter="defender"]')
  const basket =
    winner === undefined ? null : board?.querySelector<HTMLElement>(`.basket[data-seat="${winner}"]`)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (!board || !source || !target || !source.animate) return

  const animations: Animation[] = []
  function tween(
    el: Element,
    frames: Keyframe[],
    delay: number,
    duration: number,
    fill: FillMode = 'none',
  ) {
    animations.push(el.animate(frames, { delay, duration, fill }))
  }

  function points(name: string, x: number, y: number, delay: number, duration: number) {
    const el = layer.querySelector<HTMLElement>(`[data-fx="${name}"]`)
    if (!el) return
    const margin = el.offsetWidth * 0.57 + 6
    anchor(el, clamp(x, margin, layer.clientWidth - margin), Math.max(45, y))
    tween(
      el,
      [
        { ...pose(0, 8, -6, 0.55), opacity: 0 },
        { ...pose(0, -5, -5, 1.13), opacity: 1, offset: 0.17 },
        { ...pose(0, -10, 2), opacity: 1, offset: 0.32 },
        { ...pose(0, -21), opacity: 1, offset: 0.76 },
        { ...pose(0, -33, -2, 0.92), opacity: 0 },
      ],
      delay,
      duration,
    )
  }

  function burst(x: number, y: number, size: number) {
    const shield = layer.querySelector<SVGElement>('.block-badge')
    if (shield) {
      anchor(shield, x, y)
      tween(
        shield,
        [
          { ...pose(0, 0, -12, 0.1), opacity: 0 },
          { ...pose(0, 0, 4, 1.18), opacity: 1, offset: 0.19 },
          { ...pose(), opacity: 1, offset: 0.75 },
          { ...pose(0, -12, 0, 0.8), opacity: 0 },
        ],
        hit - 185,
        840,
      )
      return
    }
    const flash = layer.querySelector<HTMLElement>('.burst')
    if (!flash) return
    anchor(flash, x, y)
    tween(
      flash.querySelector('i')!,
      [
        { ...pose(0, 0, 0, 0.18), opacity: 1 },
        { ...pose(0, 0, 0, 1.3), opacity: 0 },
      ],
      hit,
      310,
    )
    flash.querySelectorAll('svg').forEach((star, i) => {
      const angle = Math.PI * (i / 4 + 0.07)
      const radius = size * (i % 2 ? 0.85 : 1.14)
      const dx = Math.cos(angle) * radius
      const dy = Math.sin(angle) * radius
      const spin = i % 3 ? 45 : -45
      tween(
        star,
        [
          { ...pose(0, 0, -spin, 0.25), opacity: 0 },
          { ...pose(dx * 0.57, dy * 0.57, 0, 1.1), offset: 0.23, opacity: 1 },
          { ...pose(dx * 0.9, dy * 0.9, spin * 0.7), offset: 0.6, opacity: 1 },
          { ...pose(dx, dy + 10, spin, 0.44), opacity: 0 },
        ],
        hit,
        420 + (i % 3) * 45,
      )
    })
  }

  function play(attacker: HTMLElement, defender: HTMLElement) {
    const origin = layer.getBoundingClientRect()
    const a = center(attacker, origin)
    const b = center(defender, origin)
    if (!a.width || !b.width) return
    const view = {
      left: -origin.left,
      top: -origin.top,
      right: Math.min(origin.right, document.documentElement.clientWidth) - origin.left,
      bottom: Math.min(origin.bottom, window.innerHeight) - origin.top,
    }
    const move =
      (card: typeof a) =>
      (x: number, y: number, angle: number, scale = 1) => {
        const offset = fitMove(card, view, x, y, angle, scale)
        return pose(offset.x, offset.y, angle, scale)
      }
    const charge = move(a)
    const recoil = move(b)
    const goal = basket && center(basket.querySelector('svg') ?? basket, origin)
    const dx = b.x - a.x,
      dy = b.y - a.y
    const distance = Math.hypot(dx, dy) || 1
    const ux = dx / distance,
      uy = dy / distance
    const blocked = e.result === 'cancel'
    // A distância até a borda depende dos dois tamanhos. Em duplas, duas
    // cartas rivais podem se enfrentar na horizontal ou na vertical.
    const gap = Math.min((a.width + b.width) / Math.abs(dx), (a.height + b.height) / Math.abs(dy))
    const travel = 1 - Math.min(0.8, gap * (blocked ? 0.56 : 0.4))
    const tilt = dx < 0 ? -1 : 1
    const duration = hit + 345
    tween(
      attacker,
      [
        pose(),
        { ...charge(-ux * 6, -uy * 6, -tilt * 3, 1.05), offset: (hit - 310) / duration },
        {
          ...charge(-ux * 12, -uy * 12, -tilt * 6, 1.09),
          offset: (hit - 190) / duration,
          easing: 'ease-in',
        },
        {
          ...charge(dx * travel, dy * travel, tilt * 5, 1.05),
          offset: hit / duration,
          easing: 'ease-out',
        },
        { ...charge(-ux * 5, -uy * 5, -tilt * 3), offset: (hit + 240) / duration },
        pose(),
      ],
      0,
      duration,
    )

    const size = Math.max(46, Math.min(98, (a.width + b.width) / 2))
    const contact = travel + ((1 - travel) * a.width) / (a.width + b.width)
    burst(a.x + dx * contact, a.y + dy * contact, size)
    if (!blocked) {
      tween(
        defender,
        [
          pose(),
          recoil(ux * 8, uy * 8, 6, 0.95),
          recoil(-5, 0, -5),
          recoil(4, 0, 3),
          recoil(-3, 0, -2),
          recoil(2, 0, 1),
          pose(),
        ],
        hit,
        310,
      )
      tween(
        defender,
        [
          { filter: 'none' },
          { filter: 'brightness(1.45) saturate(0.55)', offset: 0.3 },
          { filter: 'none' },
        ],
        hit,
        230,
      )
    }
    const attackY = a.y - a.height * 0.32
    const defenseY = b.y - b.height * 0.32
    points('stick', a.x, attackY, 0, hit - 75)
    points('protect', b.x, defenseY, 0, hit - 75)
    points('attack', a.x, attackY, hit + 265, 835)
    points('defense', b.x, defenseY, hit + 125, 840)

    if (!basket || !goal) return
    const [loser, from] = e.result === 'win' ? [defender, b] : [attacker, a]
    const x = goal.x - from.x,
      y = goal.y - from.y
    const fly = move(from)
    const arc = Math.min(80, from.y * 0.35, size * 0.8)
    const bend = x > 0 ? -1 : 1
    const launch = hit + 410
    tween(
      loser,
      [
        pose(),
        { ...fly(x * 0.08, y * 0.08 - arc * 0.46, bend * 10, 1.06), offset: 0.19 },
        { ...fly(x * 0.44 + bend * arc * 0.46, y * 0.44 - arc, bend * 23, 0.72), offset: 0.53 },
        {
          ...fly(x * 0.84 + bend * arc * 0.25, y * 0.84 - arc * 0.45, bend * 8, 0.36),
          opacity: 1,
          offset: 0.84,
        },
        { ...pose(x, y, 0, 0.06), opacity: 0 },
      ],
      launch,
      landing - launch,
      'forwards',
    )
    tween(basket, [pose(), pose(0, -3, -7, 1.23), pose(0, 1, 5, 0.97), pose()], landing - 50, 360)
    points('capture', goal.x, goal.y - 10, landing - 60, 510)
  }

  const start = performance.now()
  function clear() {
    animations.splice(0).forEach((animation) => animation.cancel())
  }
  // Avisos de desconexão, fontes e rotação do celular podem mover o campo.
  // Recalcular a partir das cartas em repouso evita somar o movimento anterior.
  const resize = () => {
    clear()
    if (reduced.matches) return
    play(source, target)
    const elapsed = performance.now() - start
    animations.forEach((animation) => {
      animation.currentTime = elapsed
    })
  }
  // A primeira notificação também inicia a animação, antes da pintura.
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
  if (observer) {
    for (const child of board.children) observer.observe(child)
  } else {
    resize()
    window.addEventListener('resize', resize)
  }
  reduced.addEventListener?.('change', resize)
  return () => {
    observer?.disconnect()
    window.removeEventListener('resize', resize)
    reduced.removeEventListener?.('change', resize)
    clear()
  }
}
