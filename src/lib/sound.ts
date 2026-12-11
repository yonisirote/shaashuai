/**
 * Tiny sound engine: synthesised WebAudio effects plus the recorded cue played
 * when a piece of chametz is found. Sound never blocks the game.
 */

import chametzRecordingUrl from '../assets/chametz.m4a'

let ctx: AudioContext | null = null
let chametzRecording: HTMLAudioElement | null = null
let chametzDone: (() => void) | null = null
let chametzFallback: number | null = null
let muted = false
const shabbatSources = new Set<AudioScheduledSourceNode>()

export function isSoundMuted() {
  return muted
}

/** Stop scheduled runner tones as well as sounds that have already started. */
export function stopShabbatSounds() {
  for (const source of shabbatSources) {
    try {
      source.stop()
    } catch {
      // A source that has already ended needs no further cleanup.
    }
  }
  shabbatSources.clear()
}

/** Let the game know the cue is over, however it ended. */
function settleChametz() {
  if (chametzFallback !== null) {
    window.clearTimeout(chametzFallback)
    chametzFallback = null
  }
  const done = chametzDone
  chametzDone = null
  done?.()
}

/** Stop the recording and release the room waiting on it. */
export function stopChametz() {
  if (!chametzRecording) {
    settleChametz()
    return
  }
  try {
    chametzRecording.pause()
    chametzRecording.currentTime = 0
  } catch {
    // A media interruption should never interrupt the game.
  }
  settleChametz()
}

export function setMuted(next: boolean) {
  muted = next
  if (muted) {
    stopChametz()
    stopShabbatSounds()
  }
}

/** Creating the audio device can stall the very tap that makes the first
 *  sound by tens of milliseconds. Build it in an idle moment instead: the
 *  context stays silent and asleep until a real gesture wakes it. If a browser
 *  refuses the early creation, the next real sound simply builds it as before. */
export function warmAudio() {
  if (muted || ctx) return
  const warm = () => {
    if (!muted && !ctx) ctx = makeContext()
  }
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warm, { timeout: 2500 })
  } else {
    window.setTimeout(warm, 1200)
  }
}

function makeContext(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    return new Ctor()
  } catch {
    // Audio can be unavailable (autoplay policy, too many contexts). Sound is
    // a nice-to-have: never let it break the game.
    return null
  }
}

function audio(): AudioContext | null {
  if (muted) return null
  if (!ctx) ctx = makeContext()
  if (!ctx) return null
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  return ctx
}

interface ToneOptions {
  freq: number
  at: number
  dur: number
  type?: OscillatorType
  vol?: number
  slideTo?: number
  channel?: 'shabbat'
}

function trackShabbatSource(source: AudioScheduledSourceNode, channel?: 'shabbat') {
  if (channel !== 'shabbat') return
  shabbatSources.add(source)
  source.addEventListener('ended', () => shabbatSources.delete(source), { once: true })
}

function tone({ freq, at, dur, type = 'sine', vol = 0.15, slideTo, channel }: ToneOptions) {
  const c = audio()
  if (!c) return
  try {
    const t0 = c.currentTime + at
    const osc = c.createOscillator()
    const gain = c.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)

    // Quick attack, exponential tail: reads as "chime" rather than "beep".
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)

    osc.connect(gain).connect(c.destination)
    trackShabbatSource(osc, channel)
    osc.start(t0)
    osc.stop(t0 + dur + 0.05)
  } catch {
    // Never let a sound glitch interrupt gameplay.
  }
}

interface NoiseOptions {
  at: number
  dur: number
  vol?: number
  /** Band-pass centre frequency: high reads as a scratch, low as a whoosh. */
  freq?: number
  q?: number
  channel?: 'shabbat'
}

/** Filtered white noise — used for the match strike and the flame's crackle. */
function noise({ at, dur, vol = 0.12, freq = 1200, q = 1, channel }: NoiseOptions) {
  const c = audio()
  if (!c) return
  try {
    const t0 = c.currentTime + at
    const frames = Math.max(1, Math.floor(c.sampleRate * dur))
    const buf = c.createBuffer(1, frames, c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = buf
    const filter = c.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = c.createGain()
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    src.connect(filter).connect(gain).connect(c.destination)
    trackShabbatSource(src, channel)
    src.start(t0)
    src.stop(t0 + dur + 0.05)
  } catch {
    // Never let a sound glitch interrupt gameplay.
  }
}

export const sfx = {
  /** Soft tick when an object is picked up. */
  pick() {
    tone({ freq: 900, at: 0, dur: 0.06, vol: 0.05 })
  },
  /** Rising major arpeggio — the "you got it" sound. */
  correct() {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      tone({ freq, at: i * 0.065, dur: 0.3, vol: 0.16 })
    })
  },
  /** Gentle descending two-note "nope" — never harsh, never a buzzer. */
  wrong() {
    tone({ freq: 262, at: 0, dur: 0.18, type: 'triangle', vol: 0.14, slideTo: 196 })
    tone({ freq: 175, at: 0.14, dur: 0.28, type: 'triangle', vol: 0.11 })
  },
  /** Neutral "not there" hint. */
  hint() {
    tone({ freq: 587, at: 0, dur: 0.12, vol: 0.1 })
    tone({ freq: 698, at: 0.1, dur: 0.16, vol: 0.09 })
  },
  win() {
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      tone({ freq, at: i * 0.11, dur: 0.55, vol: 0.15 })
    })
  },

  // ------------------------------------------------------------ Hanukkah

  /** A candle drops into its socket: a soft wooden "tok". */
  candleSeat() {
    tone({ freq: 340, at: 0, dur: 0.07, type: 'triangle', vol: 0.12 })
    tone({ freq: 1200, at: 0.04, dur: 0.09, vol: 0.06 })
  },
  /** The match scrapes and flares as you pick it up. */
  matchStrike() {
    noise({ freq: 2400, at: 0, dur: 0.16, vol: 0.18, q: 0.8 })
    tone({ freq: 780, at: 0.05, dur: 0.06, type: 'square', vol: 0.04 })
  },
  /** A wick catches: a soft "foom" and a crackle. */
  flameCatch() {
    tone({ freq: 420, at: 0, dur: 0.3, vol: 0.09, slideTo: 150 })
    noise({ freq: 700, at: 0.04, dur: 0.28, vol: 0.05, q: 0.6 })
  },
  /** One night's candles are all lit: a short happy climb. */
  nightDone() {
    ;[587.33, 659.25, 739.99, 880].forEach((freq, i) => {
      tone({ freq, at: i * 0.09, dur: 0.4, vol: 0.12, type: 'triangle' })
    })
  },

  // ------------------------------------------------------------ Shabbat

  /** A light shoe lift rather than a scoring sound. */
  shabbatJump() {
    tone({ freq: 310, at: 0, dur: 0.12, type: 'triangle', vol: 0.055, slideTo: 470, channel: 'shabbat' })
  },
  /** A short warm sparkle; the arrival, not a points combo, is the reward. */
  shabbatCollect() {
    tone({ freq: 739.99, at: 0, dur: 0.24, vol: 0.1, channel: 'shabbat' })
    tone({ freq: 987.77, at: 0.07, dur: 0.32, vol: 0.09, channel: 'shabbat' })
  },
  /** Soft shoe scuff: a stumble is physical feedback, never a red-X rejection. */
  shabbatStumble() {
    noise({ freq: 480, at: 0, dur: 0.18, vol: 0.05, q: 0.7, channel: 'shabbat' })
    tone({ freq: 220, at: 0, dur: 0.18, type: 'triangle', vol: 0.06, slideTo: 175, channel: 'shabbat' })
  },
  /** The shul doors open onto a quiet, unresolved-into-warm major chord. */
  shabbatArrive() {
    ;[392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      tone({ freq, at: i * 0.13, dur: 1.4, type: 'triangle', vol: 0.1, channel: 'shabbat' })
    })
    tone({ freq: 196, at: 0.15, dur: 1.8, type: 'sine', vol: 0.05, channel: 'shabbat' })
  },

  // ------------------------------------------------------------ Pesach

  /**
   * A hiding place is moved. Fabric rustles; wood and metal knock and creak.
   * The kind is passed as a plain string so the sound engine stays independent
   * of the Pesach layout.
   */
  openCover(kind: string) {
    const soft = [
      'cushion',
      'pillow',
      'blanket',
      'clothes',
      'coat',
      'shoe',
      'backpack',
      'cloth',
      'basket',
      'rug',
    ].includes(kind)
    if (soft) {
      noise({ freq: 950, at: 0, dur: 0.2, vol: 0.09, q: 0.7 })
      tone({ freq: 210, at: 0, dur: 0.09, type: 'triangle', vol: 0.05, slideTo: 160 })
      return
    }
    tone({ freq: 190, at: 0, dur: 0.09, type: 'triangle', vol: 0.12, slideTo: 130 })
    noise({ freq: 1700, at: 0.02, dur: 0.08, vol: 0.05, q: 1.4 })
    tone({ freq: 430, at: 0.07, dur: 0.16, vol: 0.03, slideTo: 620 })
  },
  /** Lifting a cover and finding only dust: a soft empty tap. */
  nothing() {
    tone({ freq: 260, at: 0, dur: 0.1, type: 'triangle', vol: 0.06, slideTo: 200 })
    noise({ freq: 550, at: 0.01, dur: 0.12, vol: 0.025, q: 0.6 })
  },
  /** The feather brushes the piece off its shelf and into the bag. */
  sweep() {
    noise({ freq: 2900, at: 0, dur: 0.22, vol: 0.1, q: 0.8 })
    noise({ freq: 1500, at: 0.06, dur: 0.16, vol: 0.05, q: 0.9 })
    tone({ freq: 660, at: 0.12, dur: 0.14, vol: 0.05, slideTo: 990 })
  },
  /**
   * The supplied recording celebrates each piece found. Resolves when it has
   * finished, so the room can stay put until the cue is over. Muted, blocked,
   * failed or interrupted playback resolves at once and never stalls the game.
   */
  chametz(): Promise<void> {
    if (muted) return Promise.resolve()
    try {
      let recording = chametzRecording
      if (!recording) {
        recording = new Audio(chametzRecordingUrl)
        recording.preload = 'auto'
        recording.addEventListener('ended', settleChametz)
        recording.addEventListener('error', settleChametz)
        chametzRecording = recording
      }
      // Reuse one element so rapid finds never layer copies of the recording.
      settleChametz()
      recording.pause()
      recording.currentTime = 0

      return new Promise<void>((resolve) => {
        chametzDone = resolve
        // `ended` is the normal path; this only rescues a stalled element.
        const seconds = Number.isFinite(recording.duration) ? recording.duration : 6
        chametzFallback = window.setTimeout(settleChametz, Math.min(30_000, seconds * 1000 + 2_000))
        const playback = recording.play()
        if (playback) playback.catch(settleChametz)
      })
    } catch {
      // Audio is optional feedback; the game continues without it.
      return Promise.resolve()
    }
  },
  /** Morning: the ten pieces are burned. A low fire, crackles, a warm chord. */
  biur() {
    noise({ freq: 460, at: 0, dur: 1.4, vol: 0.09, q: 0.4 })
    for (let i = 0; i < 14; i++) {
      noise({
        freq: 1500 + ((i * 397) % 2400),
        at: 0.12 + i * 0.17,
        dur: 0.05 + (i % 3) * 0.025,
        vol: 0.045,
        q: 1.6,
      })
    }
    // A quiet, open major chord — daylight rather than a fanfare.
    ;[261.63, 329.63, 392, 523.25].forEach((freq, i) => {
      tone({ freq, at: 0.35 + i * 0.12, dur: 2.1, type: 'triangle', vol: 0.07 })
    })
    tone({ freq: 130.81, at: 0.35, dur: 2.6, type: 'sine', vol: 0.05 })
  },

  /**
   * Maoz Tzur, the traditional Ashkenazi melody — the whole first verse,
   * synthesised. Notes and rhythm transcribed from a published score (D major,
   * 4/4). The full verse runs ~40s of gentle music while the street looks in.
   */
  maozTzur() {
    const D5 = 587.33
    const A4 = 440
    const G5 = 783.99
    const FS5 = 739.99
    const E5 = 659.25
    const A5 = 880
    const B5 = 987.77
    const CS5 = 554.37
    const CS6 = 1108.73
    const D6 = 1174.66
    const D3 = 146.83
    const A2 = 110

    const beat = 0.5
    // [freq, startBeat, beats]
    const phrase: [number, number, number][] = [
      // "Ma-oz tzur ye-shu-a-ti" — the famous octave dip on "Ma-oz"
      [D5, 0, 1], [A4, 1, 1], [D5, 2, 1], [G5, 3, 1], [FS5, 4, 1], [E5, 5, 1], [D5, 6, 1.9],
      // "le-cha na-eh le-sha-bei-ach"
      [A5, 8, 1], [B5, 9, 1], [E5, 10, 1], [FS5, 11, 1], [G5, 11.5, 0.5], [FS5, 12, 1], [E5, 13, 1], [D5, 14, 1.9],
    ]
    const melody: [number, number, number][] = [
      ...phrase,
      // "Ti-kon beit te-fi-la-ti / v'sham to-da n'za-bei-ach" — same tune
      ...phrase.map(([f, t, d]) => [f, t + 16, d] as [number, number, number]),
      // "L'eit ta-chin mat-bei-ach" — the climb to the top
      [D5, 32, 1.5], [A5, 33.5, 0.5], [B5, 34, 1], [CS6, 35, 1], [D6, 36, 2], [A5, 38, 2],
      [D6, 40, 1], [CS6, 41, 1], [B5, 42, 1], [A5, 43, 1],
      // "A-z eg-mor b'shir miz-mor" (and its repeat)
      [A5, 44, 0.5], [G5, 44.5, 0.5], [FS5, 45, 0.5], [G5, 45.5, 0.5], [E5, 46, 2],
      [FS5, 48, 1.5], [G5, 49.5, 0.5], [A5, 50, 1.5], [E5, 52, 1.5],
      [FS5, 53.5, 0.5], [G5, 54, 1.5], [G5, 55.5, 0.5], [FS5, 56, 1], [CS5, 57, 1],
      [D5, 58, 1], [G5, 59, 1], [FS5, 60, 1], [G5, 61, 1], [A5, 62, 2],
      [FS5, 64, 1.5], [G5, 65.5, 0.5], [A5, 66, 1.5], [E5, 68, 1.5],
      [FS5, 69.5, 0.5], [G5, 70, 1.5], [G5, 71.5, 0.5], [FS5, 72, 1], [CS5, 73, 1],
      [D5, 74, 1], [G5, 75, 1], [FS5, 76, 1], [E5, 77, 1], [D5, 78, 3],
    ]
    melody.forEach(([f, t, d]) => {
      tone({ freq: f, at: t * beat, dur: d * beat * 0.92, type: 'triangle', vol: 0.12 })
    })
    // A soft drone under the phrase starts and the final cadence.
    ;[D3, A2, D3, A2, D3, D3].forEach((f, i) => {
      const t = [0, 8, 16, 24, 32, 74][i]
      tone({ freq: f, at: t * beat, dur: 3.4, type: 'triangle', vol: 0.05 })
    })
  },
}
