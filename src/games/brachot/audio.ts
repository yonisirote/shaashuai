import {
  getCachedAudioBuffer,
  isSoundMuted,
  loadAudioBuffer,
  playAudioBuffer,
  sfx,
  unlockAudio,
} from '../../engine/audio'
import { BRACHA_BY_ID, type BrachaId } from './data'

/**
 * Drop-in custom voice recordings:
 * Place `hamotzi.m4a`, `mezonot.m4a`, `hagafen.m4a`, `haetz.m4a`, `haadama.m4a`,
 * and `shehakol.m4a` (or .mp3 / .wav / .ogg) inside `src/assets/brachot/` and
 * they will automatically be bundled and played when tapping any speaker icon.
 */
const recordedUrls = import.meta.glob('../../assets/brachot/*.{m4a,mp3,wav,ogg}', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>

const RECORDING_BY_ID: Partial<Record<BrachaId, string>> = {}
for (const [path, url] of Object.entries(recordedUrls)) {
  const match = path.match(/\/([a-z]+)\.(m4a|mp3|wav|ogg)$/i)
  if (match) {
    const id = match[1].toLowerCase() as BrachaId
    if (id in BRACHA_BY_ID && !RECORDING_BY_ID[id]) {
      RECORDING_BY_ID[id] = url
    }
  }
}

const MALE_HEBREW_RE =
  /\b(avri|asaf|avi|yoni|dan|daniel|david|omer|eitan|noam|guy|adam|ori|male|man)\b|he-il-x-he[bd]/i
const FEMALE_HEBREW_RE =
  /\b(hila|carmit|tamar|noa|maya|shira|yael|female|woman)\b|he-il-x-he[ac]/i

let cachedVoices: SpeechSynthesisVoice[] = []
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const refreshVoices = () => {
    try {
      cachedVoices = window.speechSynthesis.getVoices()
    } catch {
      cachedVoices = []
    }
  }
  refreshVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
}

const audioCache = new Map<BrachaId, HTMLAudioElement>()
let activeBufferStop: (() => void) | null = null
let activeElement: HTMLAudioElement | null = null
let activeCleanup: (() => void) | null = null
let activeTimer: number | null = null
let playToken = 0

export function hasRecordedBracha(id: BrachaId): boolean {
  return Boolean(RECORDING_BY_ID[id])
}

/**
 * Eagerly fetch and decode all bundled blessing clips into Web Audio buffers
 * so the first tap on any speaker icon plays immediately.
 */
export function preloadBrachotAudio(): void {
  for (const url of Object.values(RECORDING_BY_ID)) {
    if (url) void loadAudioBuffer(url)
  }
}

export function stopBrachotAudio(): void {
  playToken++
  if (activeTimer !== null) {
    window.clearTimeout(activeTimer)
    activeTimer = null
  }
  if (activeBufferStop) {
    const stop = activeBufferStop
    activeBufferStop = null
    stop()
  }
  if (activeElement) {
    try {
      activeElement.pause()
      if (activeElement.readyState >= 1) activeElement.currentTime = 0
    } catch {
      // Ignore media interruption errors.
    }
    activeElement = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore speech cancellation errors.
    }
  }
  const done = activeCleanup
  activeCleanup = null
  done?.()
}

function pickHebrewMaleVoice(): { voice: SpeechSynthesisVoice | null; isMale: boolean } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, isMale: false }
  }
  const voices = cachedVoices.length ? cachedVoices : window.speechSynthesis.getVoices()
  const hebrew = voices.filter((v) => /^(he|iw)/i.test(v.lang))
  if (!hebrew.length) return { voice: null, isMale: false }

  const key = (v: SpeechSynthesisVoice) => `${v.name} ${v.voiceURI}`

  // 1. Prefer an explicitly male Hebrew voice (e.g., Microsoft Avri / Asaf, Google he-il-x-heb/hed).
  const male = hebrew.find((v) => MALE_HEBREW_RE.test(key(v)))
  if (male) return { voice: male, isMale: true }

  // 2. Next prefer any Hebrew voice that isn't explicitly female.
  const neutral = hebrew.find((v) => !FEMALE_HEBREW_RE.test(key(v)))
  if (neutral) return { voice: neutral, isMale: false }

  // 3. Fall back to the first Hebrew voice on the device.
  return { voice: hebrew[0], isMale: false }
}

function playFallbackSpeechOrChime(id: BrachaId, token: number, settle: () => void): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const def = BRACHA_BY_ID[id]
      const utter = new SpeechSynthesisUtterance(def.spokenHe)
      utter.lang = 'he-IL'
      utter.rate = 0.9
      const { voice, isMale } = pickHebrewMaleVoice()
      if (voice) utter.voice = voice
      // Keep natural pitch for a true male voice; gently deepen if the OS only offers a female voice.
      utter.pitch = isMale ? 1.0 : 0.82
      utter.onend = () => {
        if (token === playToken) settle()
      }
      utter.onerror = () => {
        if (token === playToken) settle()
      }
      activeTimer = window.setTimeout(settle, 6000)
      window.speechSynthesis.speak(utter)
      return
    } catch {
      // Fall through to subtle chime fallback.
    }
  }

  sfx.uiTap()
  activeTimer = window.setTimeout(settle, 420)
}

function playHtmlAudioFallback(
  id: BrachaId,
  recordedUrl: string,
  token: number,
  settle: () => void,
): void {
  try {
    let el = audioCache.get(id)
    if (!el) {
      el = new Audio(recordedUrl)
      el.preload = 'auto'
      audioCache.set(id, el)
    }
    const onFail = () => {
      if (token !== playToken) return
      activeElement = null
      playFallbackSpeechOrChime(id, token, settle)
    }
    el.onended = () => {
      if (token === playToken) {
        activeElement = null
        settle()
      }
    }
    el.onerror = onFail
    if (el.readyState >= 1) el.currentTime = 0
    activeElement = el
    activeTimer = window.setTimeout(settle, 8000)
    const p = el.play()
    if (p) p.catch(onFail)
    return
  } catch {
    playFallbackSpeechOrChime(id, token, settle)
  }
}

/**
 * Play the spoken ending of a blessing out loud (e.g. "בורא פרי האדמה", "שהכל נהיה בדברו").
 * Decodes and plays bundled recordings through the shared Web Audio AudioContext first
 * (for reliable mobile/WebView playback and instant replay), falling back to HTMLAudioElement
 * and then SpeechSynthesis if needed.
 */
export function playBrachaName(id: BrachaId, onEnd?: () => void): void {
  stopBrachotAudio()
  if (isSoundMuted()) {
    onEnd?.()
    return
  }

  unlockAudio()
  const token = ++playToken
  let finished = false
  const settle = () => {
    if (finished) return
    finished = true
    if (activeTimer !== null) {
      window.clearTimeout(activeTimer)
      activeTimer = null
    }
    if (activeCleanup === settle) activeCleanup = null
    onEnd?.()
  }
  activeCleanup = settle

  const recordedUrl = RECORDING_BY_ID[id]
  if (recordedUrl) {
    const startBuffer = (buffer: AudioBuffer): boolean => {
      const stop = playAudioBuffer(buffer, {
        volume: 1.0,
        onEnd: () => {
          if (token === playToken) {
            activeBufferStop = null
            settle()
          }
        },
      })
      if (!stop) return false
      activeBufferStop = stop
      activeTimer = window.setTimeout(settle, Math.max(4000, buffer.duration * 1000 + 1500))
      return true
    }

    const cached = getCachedAudioBuffer(recordedUrl)
    if (cached) {
      if (startBuffer(cached)) return
      playHtmlAudioFallback(id, recordedUrl, token, settle)
      return
    }

    activeTimer = window.setTimeout(settle, 8000)
    void loadAudioBuffer(recordedUrl).then((buffer) => {
      if (token !== playToken || finished) return
      if (activeTimer !== null) {
        window.clearTimeout(activeTimer)
        activeTimer = null
      }
      if (buffer && startBuffer(buffer)) return
      playHtmlAudioFallback(id, recordedUrl, token, settle)
    })
    return
  }

  playFallbackSpeechOrChime(id, token, settle)
}
