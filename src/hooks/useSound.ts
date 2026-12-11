import { useCallback, useEffect, useRef, useState } from 'react'
import type { SoundCue } from '../types/portfolio'

const storageKey = 'wl-sound'
const motionQuery = '(prefers-reduced-motion: reduce)'
type Tone = readonly [offset: number, hz: number, duration: number, gain: number]

const tones: Record<SoundCue, readonly Tone[]> = {
  tick: [[0, 950, 0.010, 0.018]],
  shutter: [],
  rep: [[0, 880, 0.034, 0.025], [0.034, 1320, 0.041, 0.021]],
  toggleOn: [[0, 520, 0.023, 0.025], [0.023, 780, 0.026, 0.019]],
  toggleOff: [[0, 680, 0.022, 0.024], [0.022, 440, 0.027, 0.018]],
}

function transient(audio: AudioContext, start: number, duration: number, peak: number) {
  const envelope = audio.createGain()
  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(peak, start + 0.001)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  envelope.connect(audio.destination)
  return envelope
}

function impulse(audio: AudioContext, start: number, duration: number, peak: number, cutoff: number) {
  const source = audio.createBufferSource()
  source.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate)
  const samples = source.buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * 0.6

  const filter = audio.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = cutoff
  filter.Q.value = 0.4
  const envelope = transient(audio, start, duration, peak)
  source.connect(filter).connect(envelope)
  source.onended = () => {
    try { envelope.disconnect() } catch { /* Audio may already be closed. */ }
  }
  source.start(start)
  source.stop(start + duration)
}

export function useSound(): {
  soundEnabled: boolean
  toggleSound: () => void
  playSound: (cue: SoundCue) => void
} {
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try { return window.localStorage.getItem(storageKey) === 'on' } catch { return false }
  })
  const enabled = useRef(soundEnabled)
  const context = useRef<AudioContext | null>(null)
  const busyUntil = useRef(0)

  const toggleSound = useCallback(() => {
    const next = !enabled.current
    enabled.current = next
    setSoundEnabled(next)
    try {
      if (next) window.localStorage.setItem(storageKey, 'on')
      else window.localStorage.removeItem(storageKey)
    } catch {
      // Sound still works in this session if storage is unavailable.
    }
  }, [])

  const playSound = useCallback((cue: SoundCue) => {
    if (!enabled.current) return
    try {
      const motion = window.matchMedia(motionQuery)
      if (motion.matches) return
      const audio = context.current ??= new AudioContext()

      function play() {
        try {
          if (!enabled.current || motion.matches || context.current !== audio) return
          if (audio.currentTime < busyUntil.current) return
          const start = audio.currentTime + 0.002
          let end = start
          if (cue === 'tick') impulse(audio, start, 0.010, 0.016, 1100)
          if (cue === 'shutter') {
            impulse(audio, start, 0.009, 0.026, 820)
            impulse(audio, start + 0.010, 0.012, 0.017, 580)
            end = start + 0.022
          }
          for (const [offset, hz, duration, peak] of tones[cue]) {
            const at = start + offset
            const oscillator = audio.createOscillator()
            const envelope = transient(audio, at, duration, peak)
            oscillator.frequency.value = hz
            oscillator.connect(envelope)
            oscillator.onended = () => {
              try { envelope.disconnect() } catch { /* Audio may already be closed. */ }
            }
            oscillator.start(at)
            oscillator.stop(at + duration)
            end = Math.max(end, at + duration)
          }
          busyUntil.current = end
        } catch {
          // A blocked or unavailable audio device should never affect the interaction.
        }
      }

      if (audio.state === 'running') play()
      else void audio.resume().then(play).catch(() => {})
    } catch {
      // Web Audio can be unavailable even in a browser that normally supports it.
    }
  }, [])

  useEffect(() => () => {
    const audio = context.current
    context.current = null
    busyUntil.current = 0
    try { void audio?.close().catch(() => {}) } catch { /* Audio may already be closed. */ }
  }, [])

  return { soundEnabled, toggleSound, playSound }
}
