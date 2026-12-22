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

function trackSource(
  source: AudioScheduledSourceNode,
  channel?: 'shabbat' | 'hanukkah' | 'ambience',
): void {
  const set =
    channel === 'shabbat'
      ? shabbatSources
      : channel === 'hanukkah'
        ? hanukkahSources
        : channel === 'ambience'
          ? ambienceSources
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
  channel?: 'shabbat' | 'hanukkah' | 'ambience'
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
  channel?: 'shabbat' | 'hanukkah' | 'ambience'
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
  channel?: 'shabbat' | 'hanukkah',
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
}
