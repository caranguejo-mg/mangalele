type Box = { x: number; y: number; width: number; height: number }
type View = { left: number; top: number; right: number; bottom: number }

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))

// Após girar, os cantos podem passar do limite mesmo que o centro não passe.
// Reservamos a borda de três pixels da carta e um pixel para arredondamento.
export function fitMove(card: Box, view: View, x: number, y: number, angle: number, scale: number) {
  const radians = (Math.abs(angle) * Math.PI) / 180
  const c = Math.abs(Math.cos(radians)) * scale
  const s = Math.abs(Math.sin(radians)) * scale
  const halfX = (card.width * c + card.height * s) / 2 + 4
  const halfY = (card.height * c + card.width * s) / 2 + 4
  return {
    x: clamp(card.x + x, view.left + halfX, view.right - halfX) - card.x,
    y: clamp(card.y + y, view.top + halfY, view.bottom - halfY) - card.y,
  }
}
