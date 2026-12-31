import chametzRecordingUrl from '../assets/chametz.m4a'
import hanukkahBgmUrl from '../assets/hanukkah-bgm.mp3'

export type AmbienceKind =
  | 'sukkah-day'
  | 'sukkah-night'
  | 'hanukkah'
  | 'pesach'
  | 'pesach-fire'
  | 'shabbat'

let ctx: AudioContext | null = null
let masterBus: GainNode | null = null
let muted = false
let lastGestureAt = 0

let chametzRecording: HTMLAudioElement | null = null
let chametzDone: (() => void) | null = null
let chametzFallback: number | null = null

const shabbatSources = new Set<AudioScheduledSourceNode>()
const hanukkahSources = new Set<AudioScheduledSourceNode>()
const havdalahSources = new Set<AudioScheduledSourceNode>()
const regalimSources = new Set<AudioScheduledSourceNode>()

type SoundChannel = 'shabbat' | 'hanukkah' | 'ambience' | 'havdalah' | 'regalim'

const HANUKKAH_BGM_VOLUME = 0.24
const HANUKKAH_BGM_FADE_IN_S = 1.2
const HANUKKAH_BGM_FADE_OUT_S = 0.85

let hanukkahBgmWanted = false
let hanukkahBgmToken = 0
let hanukkahBgmSource: AudioBufferSourceNode | null = null
let hanukkahBgmGain: GainNode | null = null
const fadingHanukkahBgm = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>()

let activeAmbience: AmbienceKind | null = null
let ambienceBus: GainNode | null = null
let ambienceTimer: number | null = null
const ambienceSources = new Set<AudioScheduledSourceNode>()

export function isSoundMuted(): boolean {
  return muted
}

function makeContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    return new Ctor()
  } catch {
    return null
  }
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

function canSchedule(c: AudioContext): boolean {
  if (muted) return false
  if (typeof document !== 'undefined' && document.hidden) return false
  if (c.state === 'running') return true
  return lastGestureAt > 0 && nowMs() - lastGestureAt < 500
}

function ensureMaster(): { c: AudioContext; bus: AudioNode } | null {
  if (muted) return null
  if (typeof document !== 'undefined' && document.hidden) return null
  if (!ctx) ctx = makeContext()
  if (!ctx) return null
  if (!canSchedule(ctx)) return null
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})

  if (!masterBus) {
    try {
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -16
      comp.knee.value = 18
      comp.ratio.value = 4
      comp.attack.value = 0.008
      comp.release.value = 0.2

      const warmth = ctx.createBiquadFilter()
      warmth.type = 'lowpass'
      warmth.frequency.value = 7600
      warmth.Q.value = 0.6

      const gain = ctx.createGain()
      gain.gain.value = 0.92

      gain.connect(warmth).connect(comp).connect(ctx.destination)
      masterBus = gain
    } catch {
      return { c: ctx, bus: ctx.destination }
    }
  }
  return { c: ctx, bus: masterBus }
}

export function warmAudio(): void {
  if (muted || ctx || typeof window === 'undefined') return
  const warm = () => {
    if (!muted && !ctx) ctx = makeContext()
  }
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warm, { timeout: 2500 })
  } else {
    window.setTimeout(warm, 1200)
  }
}

export function unlockAudio(): void {
  lastGestureAt = nowMs()
  if (muted) return
  if (!ctx) ctx = makeContext()
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }
}

const rawAudioCache = new Map<string, Promise<ArrayBuffer | null>>()
const decodedAudioCache = new Map<string, AudioBuffer>()

function fetchAudioBytes(url: string): Promise<ArrayBuffer | null> {
  const existing = rawAudioCache.get(url)
  if (existing) return existing
  const promise = fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .catch(() => {
      rawAudioCache.delete(url)
      return null
    })
  rawAudioCache.set(url, promise)
  return promise
}

export async function loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = decodedAudioCache.get(url)
  if (cached) return cached
  const bytes = await fetchAudioBytes(url)
  if (!bytes) return null
  if (!ctx) ctx = makeContext()
  if (!ctx) return null
  try {
    const buffer = await ctx.decodeAudioData(bytes.slice(0))
    decodedAudioCache.set(url, buffer)
    return buffer
  } catch {
    return null
  }
}

export function getCachedAudioBuffer(url: string): AudioBuffer | null {
  return decodedAudioCache.get(url) ?? null
}

/**
 * Play a decoded AudioBuffer through the shared unlocked AudioContext and masterBus.
 * Returns a stop function, or null if Web Audio is unavailable / muted.
 */
export function playAudioBuffer(
  buffer: AudioBuffer,
  opts?: { volume?: number; onEnd?: () => void },
): (() => void) | null {
  const env = ensureMaster()
  if (!env) return null
  try {
    const source = env.c.createBufferSource()
    source.buffer = buffer
    const gain = env.c.createGain()
    gain.gain.value = opts?.volume ?? 1
    source.connect(gain).connect(env.bus)

    let stopped = false
    const finish = () => {
      if (stopped) return
      stopped = true
      source.onended = null
      try {
        source.disconnect()
        gain.disconnect()
      } catch {
        // Ignore disconnect errors.
      }
      opts?.onEnd?.()
    }

    source.onended = finish
    source.start()

    return () => {
      if (stopped) return
      try {
        source.stop()
      } catch {
        // Ignore already stopped.
      }
      finish()
    }
  } catch {
    return null
  }
}

function trackSource(source: AudioScheduledSourceNode, channel?: SoundChannel): void {
  const set =
    channel === 'shabbat'
      ? shabbatSources
      : channel === 'hanukkah'
        ? hanukkahSources
        : channel === 'ambience'
          ? ambienceSources
          : channel === 'havdalah'
            ? havdalahSources
            : channel === 'regalim'
              ? regalimSources
              : null
  if (!set) return
  set.add(source)
  source.addEventListener('ended', () => set.delete(source), { once: true })
}

function stopChannel(set: Set<AudioScheduledSourceNode>): void {
  for (const src of set) {
    try {
      src.stop()
    } catch {
      // Ignore already ended.
    }
  }
  set.clear()
}

export function stopShabbatSounds(): void {
  stopChannel(shabbatSources)
}

export function stopHavdalahSounds(): void {
  stopChannel(havdalahSources)
}

export function stopRegalimSounds(): void {
  stopChannel(regalimSources)
}

function stopFadingHanukkahBgm(): void {
  for (const entry of fadingHanukkahBgm) {
    try {
      entry.source.stop()
    } catch {
      // Ignore already ended.
    }
    try {
      entry.source.disconnect()
      entry.gain.disconnect()
    } catch {
      // Ignore disconnect errors.
    }
  }
  fadingHanukkahBgm.clear()
}

function stopHanukkahBgmNode(immediate: boolean): void {
  hanukkahBgmWanted = false
  hanukkahBgmToken++

  if (immediate) stopFadingHanukkahBgm()

  const source = hanukkahBgmSource
  const gain = hanukkahBgmGain
  hanukkahBgmSource = null
  hanukkahBgmGain = null

  if (!source || !gain) return

  if (immediate || !ctx || ctx.state !== 'running') {
    try {
      source.stop()
    } catch {
      // Ignore already ended.
    }
    try {
      source.disconnect()
      gain.disconnect()
    } catch {
      // Ignore disconnect errors.
    }
    return
  }

  const entry = { source, gain }
  fadingHanukkahBgm.add(entry)
  try {
    const now = ctx.currentTime
    const current = Math.max(0.0001, gain.gain.value)
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(current, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + HANUKKAH_BGM_FADE_OUT_S)
    source.addEventListener(
      'ended',
      () => {
        fadingHanukkahBgm.delete(entry)
        try {
          source.disconnect()
          gain.disconnect()
        } catch {
          // Ignore disconnect errors.
        }
      },
      { once: true },
    )
    source.stop(now + HANUKKAH_BGM_FADE_OUT_S + 0.04)
  } catch {
    fadingHanukkahBgm.delete(entry)
    try {
      source.stop()
    } catch {
      // Ignore already ended.
    }
  }
}

export function startHanukkahBgm(): void {
  hanukkahBgmWanted = true
  if (muted) return
  if (hanukkahBgmSource) return
  const token = ++hanukkahBgmToken

  const playIfReady = (buffer: AudioBuffer) => {
    if (token !== hanukkahBgmToken || !hanukkahBgmWanted || muted) return
    if (hanukkahBgmSource) return
    const env = ensureMaster()
    if (!env) return
    try {
      const source = env.c.createBufferSource()
      source.buffer = buffer
      source.loop = true

      const gain = env.c.createGain()
      const now = env.c.currentTime
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(HANUKKAH_BGM_VOLUME, now + HANUKKAH_BGM_FADE_IN_S)

      source.connect(gain).connect(env.bus)
      source.addEventListener(
        'ended',
        () => {
          try {
            source.disconnect()
            gain.disconnect()
          } catch {
            // Ignore disconnect errors.
          }
          if (hanukkahBgmSource === source) {
            hanukkahBgmSource = null
            hanukkahBgmGain = null
          }
        },
        { once: true },
      )
      hanukkahBgmSource = source
      hanukkahBgmGain = gain
      source.start(now)
    } catch {
      hanukkahBgmSource = null
      hanukkahBgmGain = null
    }
  }

  const cached = getCachedAudioBuffer(hanukkahBgmUrl)
  if (cached) {
    playIfReady(cached)
    return
  }

  void loadAudioBuffer(hanukkahBgmUrl).then((buffer) => {
    if (buffer) playIfReady(buffer)
  })
}

export function stopHanukkahMusic(): void {
  stopHanukkahBgmNode(true)
  stopChannel(hanukkahSources)
}

function settleChametz(): void {
  if (chametzFallback !== null) {
    window.clearTimeout(chametzFallback)
    chametzFallback = null
  }
  const done = chametzDone
  chametzDone = null
  done?.()
}

export function stopChametz(): void {
  if (!chametzRecording) {
    settleChametz()
    return
  }
  try {
    chametzRecording.pause()
    chametzRecording.currentTime = 0
  } catch {
    // Ignore media interruption errors.
  }
  settleChametz()
}

export function stopAmbience(): void {
  activeAmbience = null
  if (ambienceTimer !== null) {
    window.clearTimeout(ambienceTimer)
    ambienceTimer = null
  }
  stopChannel(ambienceSources)
  if (ambienceBus && ctx) {
    try {
      ambienceBus.disconnect()
    } catch {
      // Ignore disconnect errors.
    }
  }
  ambienceBus = null
}

export function startAmbience(kind: AmbienceKind): void {
  if (muted) {
    activeAmbience = kind
    return
  }
  if (activeAmbience === kind && ambienceTimer !== null) return
  stopAmbience()
  activeAmbience = kind

  // Keep gameplay audio crisp with zero repeating background hiss or periodic sine chirps.
  if (kind !== 'pesach-fire') return

  const audio = ensureMaster()
  if (!audio) return
  const { c, bus } = audio

  try {
    const ab = c.createGain()
    ab.gain.setValueAtTime(0.0001, c.currentTime)
    ab.gain.linearRampToValueAtTime(1, c.currentTime + 0.8)
    ab.connect(bus)
    ambienceBus = ab
  } catch {
    return
  }

  const scheduleNext = () => {
    if (muted || activeAmbience !== kind || !ctx || !ambienceBus) return
    if (!canSchedule(ctx)) {
      ambienceTimer = window.setTimeout(scheduleNext, 1400)
      return
    }
    const now = ctx.currentTime

    try {
      for (let k = 0; k < 3; k++) {
        spawnNoiseTo(ctx, ambienceBus, {
          at: now + 0.1 + Math.random() * 1.1,
          dur: 0.038,
          vol: 0.016,
          freq: 1800 + Math.random() * 1800,
          q: 1.8,
          channel: 'ambience',
        })
      }
      ambienceTimer = window.setTimeout(scheduleNext, 1400)
    } catch {
      // Optional ambience.
    }
  }

  scheduleNext()
}

export function setMuted(next: boolean): void {
  muted = next
  if (muted) {
    const savedAmbience = activeAmbience
    const savedHanukkahBgm = hanukkahBgmWanted
    stopChametz()
    stopShabbatSounds()
    stopHanukkahMusic()
    stopHavdalahSounds()
    stopRegalimSounds()
    stopAmbience()
    activeAmbience = savedAmbience
    hanukkahBgmWanted = savedHanukkahBgm
  } else {
    if (activeAmbience) {
      const resumeKind = activeAmbience
      activeAmbience = null
      startAmbience(resumeKind)
    }
    if (hanukkahBgmWanted) {
      startHanukkahBgm()
    }
  }
}

interface ToneOpts {
  freq: number
  at: number
  dur: number
  type?: OscillatorType
  vol?: number
  slideTo?: number
  attack?: number
  channel?: SoundChannel
}

function spawnToneTo(c: AudioContext, dest: AudioNode, opts: ToneOpts): void {
  const t0 = opts.at
  const attack = Math.min(opts.attack ?? 0.012, opts.dur * 0.45)
  const osc = c.createOscillator()
  const gain = c.createGain()

  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(opts.freq, t0)
  if (opts.slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + opts.dur)
  }

  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.linearRampToValueAtTime(opts.vol ?? 0.14, t0 + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)

  osc.connect(gain).connect(dest)
  osc.addEventListener(
    'ended',
    () => {
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {
        // Ignore cleanup errors.
      }
    },
    { once: true },
  )
  trackSource(osc, opts.channel)
  osc.start(t0)
  osc.stop(t0 + opts.dur + 0.06)
}

function tone(opts: Omit<ToneOpts, 'at'> & { at: number }): void {
  const m = ensureMaster()
  if (!m) return
  try {
    spawnToneTo(m.c, m.bus, { ...opts, at: m.c.currentTime + opts.at })
  } catch {
    // Ignore audio errors.
  }
}

interface NoiseOpts {
  at: number
  dur: number
  attack?: number
  vol?: number
  freq?: number
  q?: number
  channel?: SoundChannel
}

function spawnNoiseTo(c: AudioContext, dest: AudioNode, opts: NoiseOpts): void {
  const t0 = opts.at
  const frames = Math.max(1, Math.floor(c.sampleRate * opts.dur))
  const buf = c.createBuffer(1, frames, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1

  const src = c.createBufferSource()
  src.buffer = buf

  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = opts.freq ?? 1200
  filter.Q.value = opts.q ?? 1

  const attack = Math.min(opts.attack ?? Math.min(0.02, opts.dur * 0.2), opts.dur * 0.48)
  const gain = c.createGain()
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.linearRampToValueAtTime(opts.vol ?? 0.1, t0 + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur)

  src.connect(filter).connect(gain).connect(dest)
  trackSource(src, opts.channel)
  src.start(t0)
  src.stop(t0 + opts.dur + 0.05)
}

function noise(opts: NoiseOpts): void {
  const m = ensureMaster()
  if (!m) return
  try {
    spawnNoiseTo(m.c, m.bus, { ...opts, at: m.c.currentTime + opts.at })
  } catch {
    // Ignore audio errors.
  }
}

function marimba(
  freq: number,
  at: number,
  dur = 0.28,
  vol = 0.13,
  channel?: SoundChannel,
): void {
  tone({ freq, at, dur, type: 'sine', vol, channel })
  tone({ freq: freq * 2, at, dur: dur * 0.38, type: 'triangle', vol: vol * 0.24, channel })
}

export const sfx = {
  uiTap() {
    tone({ freq: 720, at: 0, dur: 0.05, type: 'triangle', vol: 0.05 })
  },

  pick() {
    tone({ freq: 520, at: 0, dur: 0.06, type: 'sine', vol: 0.06, slideTo: 780 })
  },

  correct() {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      marimba(freq, i * 0.06, 0.34, 0.14)
    })
  },

  wrong() {
    tone({ freq: 262, at: 0, dur: 0.18, type: 'triangle', vol: 0.13, slideTo: 196 })
    tone({ freq: 175, at: 0.13, dur: 0.26, type: 'triangle', vol: 0.11 })
  },

  hint() {
    marimba(587.33, 0, 0.16, 0.1)
    marimba(698.46, 0.09, 0.2, 0.09)
  },

  win() {
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      marimba(freq, i * 0.095, 0.65, 0.13)
    })
    tone({ freq: 261.63, at: 0.1, dur: 1.5, type: 'triangle', vol: 0.07 })
  },

  placeWall(kind: 'wood' | 'stone' | 'bricks' | 'canvas' | 'metal') {
    if (kind === 'wood') {
      tone({ freq: 210, at: 0, dur: 0.09, type: 'triangle', vol: 0.14, slideTo: 150 })
      noise({ freq: 920, at: 0.01, dur: 0.06, vol: 0.05, q: 1.2 })
    } else if (kind === 'stone') {
      tone({ freq: 145, at: 0, dur: 0.12, type: 'sine', vol: 0.16, slideTo: 95 })
      noise({ freq: 620, at: 0, dur: 0.08, vol: 0.06, q: 0.9 })
    } else if (kind === 'canvas') {
      tone({ freq: 320, at: 0, dur: 0.1, type: 'sine', vol: 0.1, slideTo: 260 })
      tone({ freq: 480, at: 0.04, dur: 0.07, type: 'triangle', vol: 0.06, slideTo: 540 })
    } else if (kind === 'metal') {
      tone({ freq: 520, at: 0, dur: 0.11, type: 'triangle', vol: 0.11, slideTo: 420 })
      tone({ freq: 1040, at: 0, dur: 0.09, type: 'sine', vol: 0.05, slideTo: 880 })
    } else {
      tone({ freq: 290, at: 0, dur: 0.08, type: 'triangle', vol: 0.12, slideTo: 220 })
      noise({ freq: 1450, at: 0.01, dur: 0.05, vol: 0.05, q: 1.4 })
    }
    this.correct()
  },

  windGust() {
    // Playful breezy swoop for flimsy walls blowing away (pure tones, zero white-noise hiss)
    tone({ freq: 290, at: 0, dur: 0.28, type: 'sine', vol: 0.09, slideTo: 620, attack: 0.04 })
    tone({ freq: 540, at: 0.2, dur: 0.32, type: 'sine', vol: 0.08, slideTo: 240, attack: 0.03 })
    tone({ freq: 380, at: 0.1, dur: 0.22, type: 'triangle', vol: 0.04, slideTo: 520, attack: 0.04 })
  },

  placeSchach() {
    noise({ freq: 2100, at: 0, dur: 0.22, vol: 0.08, q: 0.7 })
    this.correct()
  },

  candleSeat() {
    tone({ freq: 340, at: 0, dur: 0.08, type: 'triangle', vol: 0.12, slideTo: 280 })
    tone({ freq: 1220, at: 0.03, dur: 0.11, type: 'sine', vol: 0.06 })
  },

  candleReject() {
    tone({ freq: 320, at: 0, dur: 0.11, type: 'triangle', vol: 0.09, slideTo: 240 })
    tone({ freq: 290, at: 0.09, dur: 0.12, type: 'triangle', vol: 0.07, slideTo: 220 })
  },

  matchStrike() {
    noise({ freq: 2450, at: 0, dur: 0.17, vol: 0.17, q: 0.85 })
    tone({ freq: 820, at: 0.05, dur: 0.07, type: 'triangle', vol: 0.05, slideTo: 420 })
  },

  flameCatch() {
    tone({ freq: 440, at: 0, dur: 0.3, vol: 0.09, slideTo: 165 })
    noise({ freq: 760, at: 0.03, dur: 0.26, vol: 0.05, q: 0.65 })
    marimba(880, 0.04, 0.2, 0.05, 'hanukkah')
  },

  smokePuff() {
    noise({ freq: 1100, at: 0, dur: 0.14, vol: 0.048, q: 0.85, channel: 'hanukkah' })
  },

  nightDone() {
    ;[587.33, 659.25, 739.99, 880, 1174.66].forEach((freq, i) => {
      marimba(freq, i * 0.085, 0.45, 0.11, 'hanukkah')
    })
  },

  maozTzur() {
    stopHanukkahBgmNode(false)
    stopChannel(hanukkahSources)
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

    const D4 = 293.66
    const G4 = 392.0
    const A3 = 220.0
    const D3 = 146.83
    const A2 = 110.0
    const G2 = 98.0

    const beat = 0.48
    const phrase: [number, number, number][] = [
      [D5, 0, 1], [A4, 1, 1], [D5, 2, 1], [G5, 3, 1], [FS5, 4, 1], [E5, 5, 1], [D5, 6, 1.9],
      [A5, 8, 1], [B5, 9, 1], [E5, 10, 1], [FS5, 11, 1], [G5, 11.5, 0.5], [FS5, 12, 1], [E5, 13, 1], [D5, 14, 1.9],
    ]
    const melody: [number, number, number][] = [
      ...phrase,
      ...phrase.map(([f, t, d]) => [f, t + 16, d] as [number, number, number]),
      [D5, 32, 1.5], [A5, 33.5, 0.5], [B5, 34, 1], [CS6, 35, 1], [D6, 36, 2], [A5, 38, 2],
      [D6, 40, 1], [CS6, 41, 1], [B5, 42, 1], [A5, 43, 1],
      [A5, 44, 0.5], [G5, 44.5, 0.5], [FS5, 45, 0.5], [G5, 45.5, 0.5], [E5, 46, 2],
      [FS5, 48, 1.5], [G5, 49.5, 0.5], [A5, 50, 1.5], [E5, 52, 1.5],
      [FS5, 53.5, 0.5], [G5, 54, 1.5], [G5, 55.5, 0.5], [FS5, 56, 1], [CS5, 57, 1],
      [D5, 58, 1], [G5, 59, 1], [FS5, 60, 1], [G5, 61, 1], [A5, 62, 2],
      [FS5, 64, 1.5], [G5, 65.5, 0.5], [A5, 66, 1.5], [E5, 68, 1.5],
      [FS5, 69.5, 0.5], [G5, 70, 1.5], [G5, 71.5, 0.5], [FS5, 72, 1], [CS5, 73, 1],
      [D5, 74, 1], [G5, 75, 1], [FS5, 76, 1], [E5, 77, 1], [D5, 78, 3.2],
    ]

    melody.forEach(([f, t, d]) => {
      const start = t * beat
      const len = d * beat * 0.94
      tone({ freq: f, at: start, dur: len, type: 'triangle', vol: 0.11, channel: 'hanukkah' })
      tone({ freq: f * 2, at: start, dur: Math.min(0.24, len * 0.6), type: 'sine', vol: 0.028, channel: 'hanukkah' })
    })

    const chords: [number, number, number, number][] = [
      [0, D3, A3, FS5 * 0.5],
      [3, G2, G4 * 0.5, D4],
      [6, D3, A3, FS5 * 0.5],
      [8, A2, A3, E5 * 0.5],
      [14, D3, A3, D4],
      [16, D3, A3, FS5 * 0.5],
      [19, G2, G4 * 0.5, D4],
      [22, D3, A3, FS5 * 0.5],
      [24, A2, A3, E5 * 0.5],
      [30, D3, A3, D4],
      [32, D3, D4, A4],
      [36, G2, D4, G4],
      [44, A2, A3, E5 * 0.5],
      [48, D3, A3, FS5 * 0.5],
      [52, A2, A3, E5 * 0.5],
      [58, D3, G4, D4],
      [64, D3, A3, FS5 * 0.5],
      [68, A2, A3, E5 * 0.5],
      [74, D3, A3, D4],
      [78, D3, A3, FS5 * 0.5],
    ]
    chords.forEach(([b, bass, mid, top]) => {
      const start = b * beat
      tone({ freq: bass, at: start, dur: 2.2, type: 'sine', vol: 0.05, attack: 0.04, channel: 'hanukkah' })
      tone({ freq: mid, at: start + 0.05, dur: 1.5, type: 'triangle', vol: 0.032, attack: 0.03, channel: 'hanukkah' })
      tone({ freq: top, at: start + 0.1, dur: 1.3, type: 'sine', vol: 0.028, attack: 0.02, channel: 'hanukkah' })
    })
  },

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
      'beanbag',
      'benchcushion',
      'slipper',
      'seat',
      'armrest',
    ].includes(kind)
    if (soft) {
      noise({ freq: 920, at: 0, dur: 0.22, vol: 0.09, q: 0.65 })
      tone({ freq: 205, at: 0, dur: 0.1, type: 'triangle', vol: 0.05, slideTo: 155 })
      return
    }
    tone({ freq: 195, at: 0, dur: 0.09, type: 'triangle', vol: 0.11, slideTo: 130 })
    noise({ freq: 1680, at: 0.02, dur: 0.08, vol: 0.05, q: 1.3 })
  },

  nothing() {
    tone({ freq: 255, at: 0, dur: 0.11, type: 'triangle', vol: 0.06, slideTo: 195 })
    noise({ freq: 560, at: 0.01, dur: 0.13, vol: 0.028, q: 0.6 })
  },

  snackNudge() {
    tone({ freq: 310, at: 0, dur: 0.065, type: 'triangle', vol: 0.045, slideTo: 370 })
  },

  sweep() {
    noise({ freq: 2850, at: 0, dur: 0.24, vol: 0.1, q: 0.8 })
    noise({ freq: 1450, at: 0.06, dur: 0.18, vol: 0.05, q: 0.9 })
    marimba(659.25, 0.1, 0.18, 0.07)
    marimba(987.77, 0.17, 0.24, 0.06)
  },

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
      settleChametz()
      recording.pause()
      recording.currentTime = 0

      return new Promise<void>((resolve) => {
        chametzDone = resolve
        const seconds = Number.isFinite(recording.duration) ? recording.duration : 6
        chametzFallback = window.setTimeout(settleChametz, Math.min(30_000, seconds * 1000 + 2_000))
        const playback = recording.play()
        if (playback) playback.catch(settleChametz)
      })
    } catch {
      return Promise.resolve()
    }
  },

  biur() {
    noise({ freq: 460, at: 0, dur: 1.5, vol: 0.08, q: 0.4 })
    for (let i = 0; i < 14; i++) {
      noise({
        freq: 1500 + ((i * 397) % 2400),
        at: 0.12 + i * 0.17,
        dur: 0.05 + (i % 3) * 0.025,
        vol: 0.045,
        q: 1.6,
      })
    }
    ;[261.63, 329.63, 392, 523.25].forEach((freq, i) => {
      tone({ freq, at: 0.35 + i * 0.12, dur: 2.2, type: 'triangle', vol: 0.075 })
    })
    tone({ freq: 130.81, at: 0.35, dur: 2.7, type: 'sine', vol: 0.055 })
  },

  shabbatJump() {
    tone({ freq: 310, at: 0, dur: 0.13, type: 'triangle', vol: 0.06, slideTo: 480, channel: 'shabbat' })
  },

  shabbatStep() {
    tone({
      freq: 165,
      slideTo: 92,
      at: 0,
      dur: 0.032,
      attack: 0.004,
      type: 'sine',
      vol: 0.028,
      channel: 'shabbat',
    })
  },

  shabbatCollect() {
    marimba(739.99, 0, 0.24, 0.1, 'shabbat')
    marimba(987.77, 0.07, 0.34, 0.095, 'shabbat')
  },

  shabbatStumble() {
    noise({ freq: 480, at: 0, dur: 0.18, vol: 0.05, q: 0.7, channel: 'shabbat' })
    tone({ freq: 220, at: 0, dur: 0.18, type: 'triangle', vol: 0.065, slideTo: 175, channel: 'shabbat' })
  },

  shabbatArrive() {
    ;[392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((freq, i) => {
      marimba(freq, i * 0.1, 0.72, 0.11, 'shabbat')
    })
    tone({ freq: 196, at: 0.12, dur: 1.8, type: 'sine', vol: 0.06, channel: 'shabbat' })
  },

  brachaCorrect() {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      marimba(freq, i * 0.055, 0.34, 0.11)
    })
  },

  brachaPop() {
    tone({ freq: 440, at: 0, dur: 0.1, type: 'sine', vol: 0.06, slideTo: 660 })
  },

  starChime(index: number) {
    const notes = [783.99, 987.77, 1174.66]
    const i = Math.max(0, Math.min(notes.length - 1, Math.round(index)))
    const freq = notes[i]
    tone({ freq, at: 0, dur: 1.05, type: 'sine', vol: 0.115, attack: 0.008, channel: 'havdalah' })
    tone({ freq: freq * 2, at: 0.015, dur: 0.6, type: 'sine', vol: 0.045, attack: 0.006, channel: 'havdalah' })
    tone({ freq: freq * 3, at: 0.03, dur: 0.34, type: 'sine', vol: 0.018, attack: 0.004, channel: 'havdalah' })
    tone({
      freq: freq * 0.5,
      at: 0,
      dur: 0.55,
      type: 'triangle',
      vol: 0.028,
      attack: 0.015,
      channel: 'havdalah',
    })
  },

  winePourTick(progress: number) {
    const p = Math.max(0, Math.min(1, progress))
    const base = 230 + p * 330
    tone({
      freq: base,
      at: 0,
      dur: 0.13,
      type: 'sine',
      vol: 0.075,
      slideTo: base * 1.65,
      attack: 0.012,
      channel: 'havdalah',
    })
    tone({
      freq: base * 1.5,
      at: 0.055,
      dur: 0.09,
      type: 'sine',
      vol: 0.035,
      slideTo: base * 2,
      attack: 0.01,
      channel: 'havdalah',
    })
    noise({
      freq: 900 + p * 600,
      at: 0,
      dur: 0.08,
      vol: 0.016,
      q: 1.4,
      channel: 'havdalah',
    })
  },

  cupOverflow() {
    ;[523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      marimba(freq, i * 0.075, 0.5, 0.1, 'havdalah')
    })
    tone({ freq: 196, at: 0.06, dur: 0.9, type: 'sine', vol: 0.045, attack: 0.03, channel: 'havdalah' })
  },

  besamimSniff() {
    noise({ freq: 2600, at: 0, dur: 0.28, vol: 0.055, q: 0.55, attack: 0.07, channel: 'havdalah' })
    noise({ freq: 3450, at: 0.06, dur: 0.22, vol: 0.034, q: 0.7, attack: 0.05, channel: 'havdalah' })
    ;[880, 1174.66, 1318.51].forEach((freq, i) => {
      marimba(freq, 0.04 + i * 0.075, 0.4, 0.07, 'havdalah')
    })
    tone({ freq: 659.25, at: 0.02, dur: 0.45, type: 'sine', vol: 0.04, attack: 0.03, channel: 'havdalah' })
  },

  candleInspect() {
    ;[261.63, 329.63, 392, 523.25].forEach((freq, i) => {
      tone({
        freq,
        at: i * 0.05,
        dur: 1.05,
        type: 'triangle',
        vol: 0.05,
        attack: 0.08,
        channel: 'havdalah',
      })
    })
    tone({ freq: 783.99, at: 0.2, dur: 0.8, type: 'sine', vol: 0.03, attack: 0.1, channel: 'havdalah' })
  },

  candleExtinguish() {
    noise({ freq: 2900, at: 0, dur: 0.55, vol: 0.075, q: 0.55, attack: 0.015, channel: 'havdalah' })
    noise({ freq: 1800, at: 0.05, dur: 0.45, vol: 0.05, q: 0.7, attack: 0.03, channel: 'havdalah' })
    noise({ freq: 4300, at: 0.02, dur: 0.28, vol: 0.028, q: 0.9, channel: 'havdalah' })
    tone({
      freq: 220,
      at: 0,
      dur: 0.22,
      type: 'sine',
      vol: 0.03,
      slideTo: 150,
      channel: 'havdalah',
    })
    marimba(587.33, 0.42, 0.55, 0.075, 'havdalah')
    marimba(440, 0.54, 0.6, 0.065, 'havdalah')
    tone({ freq: 293.66, at: 0.62, dur: 1, type: 'sine', vol: 0.045, attack: 0.04, channel: 'havdalah' })
  },

  stinkyBoing() {
    ;[0, 1, 2, 3].forEach((i) => {
      const freq = 360 - i * 55
      tone({
        freq,
        at: i * 0.06,
        dur: 0.14,
        type: 'sine',
        vol: 0.06 - i * 0.005,
        slideTo: Math.max(90, freq - 110),
        attack: 0.012,
        channel: 'havdalah',
      })
      tone({
        freq: freq * 0.5,
        at: i * 0.06,
        dur: 0.1,
        type: 'triangle',
        vol: 0.022,
        slideTo: Math.max(70, freq * 0.5 - 50),
        channel: 'havdalah',
      })
    })
  },

  flashlightClick() {
    noise({ freq: 3600, at: 0, dur: 0.028, vol: 0.11, q: 2.2, channel: 'havdalah' })
    tone({
      freq: 1350,
      at: 0,
      dur: 0.035,
      type: 'triangle',
      vol: 0.06,
      slideTo: 700,
      attack: 0.002,
      channel: 'havdalah',
    })
    noise({ freq: 2300, at: 0.07, dur: 0.024, vol: 0.06, q: 2.4, channel: 'havdalah' })
  },

  eliyahuHaNavi() {
    stopChannel(havdalahSources)
    const beat = 0.35
    const D3 = 146.83
    const A2 = 110
    const G2 = 98
    const Bb2 = 116.54
    const A3 = 220
    const D4 = 293.66
    const E4 = 329.63
    const F4 = 349.23
    const G4 = 392
    const A4 = 440
    const Bb4 = 466.16
    const C5 = 523.25
    const CSharp4 = 277.18
    const CSharp5 = 554.37
    const D5 = 587.33
    const E3 = 164.81
    const F3 = 174.61
    const Bb3 = 233.08
    const D5_ = D5

    // A warm 3/4 refrain in D minor: Eliyahu HaNavi, 12 bars (~12.6s).
    const melody: [number, number, number][] = [
      [A4, 0, 1], [A4, 1, 0.5], [Bb4, 1.5, 0.5], [A4, 2, 1],
      [G4, 3, 1], [F4, 4, 1], [E4, 5, 1],
      [D4, 6, 1], [E4, 7, 0.5], [F4, 7.5, 0.5], [G4, 8, 1],
      [A4, 9, 1.5], [G4, 10.5, 0.5], [F4, 11, 1],
      [Bb4, 12, 1], [A4, 13, 0.5], [G4, 13.5, 0.5], [A4, 14, 1],
      [G4, 15, 1], [F4, 16, 0.5], [E4, 16.5, 0.5], [F4, 17, 1],
      [E4, 18, 1], [CSharp5, 19, 1], [A4, 20, 1],
      [D5_, 21, 1.5], [A4, 22.5, 0.5], [F4, 23, 1],
      [Bb4, 24, 1], [D5_, 25, 1], [C5, 26, 1],
      [Bb4, 27, 1], [A4, 28, 0.5], [G4, 28.5, 0.5], [A4, 29, 1],
      [G4, 30, 1], [F4, 31, 0.5], [E4, 31.5, 0.5], [CSharp4, 32, 1],
      [D4, 33, 3],
    ]

    melody.forEach(([freq, b, d], i) => {
      const at = b * beat
      const dur = Math.max(0.16, d * beat * 0.92)
      tone({ freq, at, dur, type: 'triangle', vol: 0.095, attack: 0.018, channel: 'havdalah' })
      tone({ freq, at: at + 0.006, dur: dur * 0.62, type: 'sine', vol: 0.026, channel: 'havdalah' })
      if (i % 3 === 0) {
        marimba(freq * 0.5, at, 0.36, 0.028, 'havdalah')
      }
    })

    // Gentle counter-line a third/fifth below in the second half.
    const harmony: [number, number, number][] = [
      [F4, 21, 1.4], [F4, 24, 1], [F4, 27, 1], [D4, 30, 1], [E4, 31, 1], [A3, 33, 2.6],
    ]
    harmony.forEach(([freq, b, d]) => {
      tone({
        freq,
        at: b * beat,
        dur: d * beat * 0.95,
        type: 'sine',
        vol: 0.036,
        attack: 0.04,
        channel: 'havdalah',
      })
    })

    const chords: Array<[number, number, number[]]> = [
      [0, D3, [A3, D4]],
      [3, D3, [A3, F4]],
      [6, D3, [A3, F4]],
      [9, D3, [A3, F4]],
      [12, G2, [D3, Bb3]],
      [15, G2, [D3, Bb3]],
      [18, A2, [E3, CSharp4]],
      [21, D3, [A3, F4]],
      [24, Bb2, [F3, D4]],
      [27, G2, [D3, Bb3]],
      [30, A2, [E3, CSharp4]],
      [33, D3, [A3, D4, F4]],
    ]
    chords.forEach(([b, bass, tones], idx) => {
      const at = b * beat
      const beats = idx === chords.length - 1 ? 3.2 : 3
      const dur = beats * beat * 0.98
      tone({ freq: bass, at, dur, type: 'sine', vol: 0.052, attack: 0.04, channel: 'havdalah' })
      tone({
        freq: bass * 2,
        at: at + 0.025,
        dur: dur * 0.85,
        type: 'triangle',
        vol: 0.026,
        attack: 0.05,
        channel: 'havdalah',
      })
      tones.forEach((freq, j) => {
        tone({
          freq,
          at: at + 0.03 + j * 0.015,
          dur: dur * 0.88,
          type: 'sine',
          vol: 0.024,
          attack: 0.06,
          channel: 'havdalah',
        })
      })
      // Soft lilting off-beat pulse.
      marimba(tones[tones.length - 1], at + beat, 0.32, 0.022, 'havdalah')
      marimba(tones[0], at + beat * 2, 0.3, 0.02, 'havdalah')
    })

    // Final high shimmer to close the melody warmly.
    tone({ freq: 1174.66, at: 33 * beat + beat * 0.5, dur: 1.3, type: 'sine', vol: 0.03, attack: 0.02, channel: 'havdalah' })
    tone({ freq: 1760, at: 33 * beat + beat * 0.75, dur: 0.9, type: 'sine', vol: 0.014, attack: 0.02, channel: 'havdalah' })
  },

  regalimRotate() {
    // Crisp limestone flagstone turning click + gentle wooden warmth.
    tone({ freq: 245, at: 0, dur: 0.075, type: 'triangle', vol: 0.11, slideTo: 185, channel: 'regalim' })
    tone({ freq: 520, at: 0.018, dur: 0.055, type: 'sine', vol: 0.06, slideTo: 660, channel: 'regalim' })
    noise({ freq: 1450, at: 0, dur: 0.045, vol: 0.04, q: 1.5, channel: 'regalim' })
  },

  regalimScenicTap() {
    // Gentle leaf/flower rustle when tapping a scenic landmark tile.
    noise({ freq: 2400, at: 0, dur: 0.11, vol: 0.032, q: 0.9, channel: 'regalim' })
    tone({ freq: 620, at: 0.01, dur: 0.09, type: 'sine', vol: 0.04, slideTo: 740, channel: 'regalim' })
  },

  regalimConnect(depth: number) {
    // Rising pentatonic marimba chime as the golden road stretches closer to Jerusalem.
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]
    const idx = Math.max(0, Math.min(scale.length - 1, Math.round(depth) - 1))
    marimba(scale[idx], 0.02, 0.28, 0.095, 'regalim')
  },

  regalimStep() {
    tone({
      freq: 210,
      slideTo: 145,
      at: 0,
      dur: 0.035,
      attack: 0.004,
      type: 'sine',
      vol: 0.022,
      channel: 'regalim',
    })
  },

  regalimGateOpen() {
    ;[392, 493.88, 587.33, 783.99, 987.77].forEach((freq, i) => {
      marimba(freq, i * 0.065, 0.5, 0.1, 'regalim')
    })
    tone({ freq: 196, at: 0.04, dur: 1.1, type: 'triangle', vol: 0.055, attack: 0.03, channel: 'regalim' })
  },

  regalimRegelWin(level: 0 | 1 | 2) {
    stopChannel(regalimSources)
    if (level === 0) {
      // Pesach: bright joyful spring melody (C major bounce).
      const beat = 0.22
      const notes: Array<[number, number, number]> = [
        [523.25, 0, 1], [659.25, 1, 1], [783.99, 2, 1], [783.99, 3, 1],
        [880, 4, 1], [783.99, 5, 1], [659.25, 6, 1], [783.99, 7, 1],
        [1046.5, 8, 1.5], [880, 9.5, 0.5], [783.99, 10, 1], [659.25, 11, 1],
        [587.33, 12, 1], [659.25, 13, 1], [523.25, 14, 2.4],
      ]
      notes.forEach(([freq, b, d]) => {
        marimba(freq, b * beat, d * beat * 0.95 + 0.12, 0.1, 'regalim')
      })
      tone({ freq: 261.63, at: 0, dur: 1.7, type: 'sine', vol: 0.05, attack: 0.04, channel: 'regalim' })
      tone({ freq: 392, at: 1.75, dur: 1.8, type: 'sine', vol: 0.05, attack: 0.04, channel: 'regalim' })
      return
    }

    if (level === 1) {
      // Shavuot (Bikkurim): lilting flute-like summer procession in G major.
      const beat = 0.21
      const notes: Array<[number, number, number]> = [
        [587.33, 0, 1], [783.99, 1, 1.5], [880, 2.5, 0.5], [987.77, 3, 1],
        [880, 4, 1], [783.99, 5, 1], [659.25, 6, 1], [783.99, 7, 1],
        [987.77, 8, 1], [1174.66, 9, 1.5], [1046.5, 10.5, 0.5], [987.77, 11, 1],
        [880, 12, 1], [987.77, 13, 1], [783.99, 14, 2.8],
      ]
      notes.forEach(([freq, b, d]) => {
        const at = b * beat
        const dur = d * beat * 0.95
        tone({ freq, at, dur, type: 'sine', vol: 0.095, attack: 0.025, channel: 'regalim' })
        tone({ freq: freq * 2, at: at + 0.01, dur: dur * 0.55, type: 'triangle', vol: 0.022, channel: 'regalim' })
      })
      tone({ freq: 196, at: 0, dur: 1.8, type: 'triangle', vol: 0.045, attack: 0.04, channel: 'regalim' })
      tone({ freq: 293.66, at: 1.8, dur: 1.9, type: 'triangle', vol: 0.045, attack: 0.04, channel: 'regalim' })
      return
    }

    // Sukkot Grand Finale: celebratory Jerusalem Simchas Beis HaShoeivah fanfare in D major!
    const beat = 0.24
    const melody: Array<[number, number, number]> = [
      [587.33, 0, 1], [739.99, 1, 1], [880, 2, 1.5], [987.77, 3.5, 0.5],
      [880, 4, 1], [739.99, 5, 1], [587.33, 6, 1.5], [739.99, 7.5, 0.5],
      [880, 8, 1], [987.77, 9, 1], [1174.66, 10, 2],
      [987.77, 12, 1], [880, 13, 1], [739.99, 14, 1], [880, 15, 1],
      [1174.66, 16, 1.5], [1318.51, 17.5, 0.5], [1479.98, 18, 2],
      [1318.51, 20, 1], [1174.66, 21, 1], [987.77, 22, 1], [1174.66, 23, 1],
      [1479.98, 24, 1.5], [1174.66, 25.5, 0.5], [880, 26, 1], [1174.66, 27, 1],
      [1174.66, 28, 3.4],
    ]
    melody.forEach(([freq, b, d], i) => {
      const at = b * beat
      const dur = Math.max(0.18, d * beat * 0.94)
      tone({ freq, at, dur, type: 'triangle', vol: 0.095, attack: 0.016, channel: 'regalim' })
      tone({ freq: freq * 2, at: at + 0.008, dur: Math.min(0.28, dur * 0.55), type: 'sine', vol: 0.025, channel: 'regalim' })
      if (i % 2 === 0) marimba(freq * 0.5, at, 0.34, 0.04, 'regalim')
    })

    const chords: Array<[number, number, number[]]> = [
      [0, 146.83, [293.66, 369.99, 440]],
      [4, 196, [293.66, 392, 493.88]],
      [8, 220, [329.63, 440, 554.37]],
      [12, 146.83, [293.66, 369.99, 440]],
      [16, 196, [293.66, 392, 493.88]],
      [20, 220, [329.63, 440, 554.37]],
      [24, 146.83, [293.66, 369.99, 440]],
      [28, 146.83, [293.66, 440, 587.33]],
    ]
    chords.forEach(([b, bass, tones]) => {
      const at = b * beat
      const dur = 4 * beat
      tone({ freq: bass, at, dur, type: 'sine', vol: 0.055, attack: 0.04, channel: 'regalim' })
      tones.forEach((f, j) => {
        tone({ freq: f, at: at + 0.02 + j * 0.015, dur: dur * 0.9, type: 'sine', vol: 0.026, attack: 0.05, channel: 'regalim' })
      })
    })
  },
}
