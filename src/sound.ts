let context: AudioContext | null = null
export const sound = { on: false }

function tone(from: number, to: number, start: number, length: number, volume: number, type: OscillatorType = 'square') {
  if (!sound.on) return
  context ??= new AudioContext()
  void context.resume()
  const at = context.currentTime + start
  const wave = context.createOscillator(), gain = context.createGain()
  wave.type = type
  wave.frequency.setValueAtTime(from, at)
  wave.frequency.exponentialRampToValueAtTime(to, at + length)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  wave.connect(gain).connect(context.destination)
  wave.start(at)
  wave.stop(at + length)
}
export const siren = () => [0, 0.5].forEach((t) => { tone(660, 640, t, 0.25, 0.025); tone(495, 480, t + 0.25, 0.25, 0.025) })
export const meow = () => { tone(520, 880, 0, 0.14, 0.05, 'triangle'); tone(880, 430, 0.14, 0.3, 0.05, 'triangle') }
export const purr = () => { for (let i = 0; i < 6; i++) tone(70, 55, i * 0.09, 0.08, 0.08, 'sawtooth') }
export const cheer = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, i * 0.09, 0.16, 0.035))
export const click = (height: number) => tone(180 + height * 4, 180 + height * 4, 0, 0.03, 0.02)
