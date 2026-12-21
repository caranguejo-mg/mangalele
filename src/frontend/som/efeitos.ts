import { save } from '../armazenamento'

type Cue =
  'tap' | 'win' | 'start' | 'place' | 'use' | 'trap' | 'turn' | 'attack' | 'capture' | 'lose' | 'skip'
let audio: AudioContext | undefined,
  muted = false
export function mute(v: boolean) {
  muted = v
  save('mgl.som', v ? 'off' : 'on')
  if (!v) {
    unlock()
    sound('start')
  }
}
export function unlock() {
  if (muted || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    /* O navegador pode bloquear áudio até o próximo gesto. */
  }
}
export function sound(cue: Cue) {
  if (!audio || muted || audio.state !== 'running') return
  const ac = audio
  function note(
    freq: number,
    time = 0,
    len = 0.13,
    wave: OscillatorType = 'sine',
    end = freq,
    strength = 0.08,
  ) {
    const osc = ac.createOscillator(),
      amp = ac.createGain(),
      at = ac.currentTime + time
    osc.type = wave
    osc.frequency.setValueAtTime(freq, at)
    osc.frequency.exponentialRampToValueAtTime(end, at + len)
    amp.gain.setValueAtTime(0.0001, at)
    amp.gain.exponentialRampToValueAtTime(strength, at + 0.01)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + len)
    osc.connect(amp).connect(ac.destination)
    osc.start(at)
    osc.stop(at + len + 0.01)
  }
  function melody(list: number[], gap = 0.08, len = 0.25, time = 0) {
    list.forEach((n, i) => {
      note(n, i * gap + time, len, 'triangle', n, 0.12)
      note(n * 2, i * gap + time, len * 0.67, 'sine', n * 2, 0.025)
    })
  }
  switch (cue) {
    case 'attack':
      note(660, 0, 0.21, 'triangle', 65)
      note(240, 0.22, 0.28, 'sine', 36, 0.3)
      note(115, 0.23, 0.18, 'sawtooth', 35, 0.07)
      break
    case 'capture':
      melody([554, 740, 1109], 0.067, 0.32, 0.29)
      break
    case 'trap':
      melody([880, 660, 493, 440], 0.057, 0.17)
      break
    case 'use':
      melody([523, 659, 784, 1046], 0.05)
      break
    case 'place':
      note(340, 0, 0.18, 'sine', 78, 0.18)
      note(440, 0.065, 0.12, 'sine', 660)
      break
    case 'win':
      melody([523, 659, 784, 1046, 784, 1046, 1318, 1568], 0.115, 0.43)
      break
    case 'turn':
      melody([660, 880], 0.1, 0.22)
      break
    case 'lose':
      melody([440, 392, 330, 262], 0.18, 0.36)
      break
    case 'start':
      melody([392, 523, 659, 784], 0.09)
      break
    default:
      note(530, 0, 0.092, 'sine', 320)
  }
}
