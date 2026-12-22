export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function invLerp(a: number, b: number, v: number): number {
  if (a === b) return 0
  return clamp((v - a) / (b - a), 0, 1)
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = invLerp(edge0, edge1, x)
  return t * t * (3 - 2 * t)
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3)
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

export function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 5)
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1)
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

export class Spring1D {
  value: number
  velocity = 0
  target: number
  stiffness: number
  damping: number

  constructor(initial = 0, stiffness = 260, damping = 22) {
    this.value = initial
    this.target = initial
    this.stiffness = stiffness
    this.damping = damping
  }

  snap(v: number): void {
    this.value = v
    this.target = v
    this.velocity = 0
  }

  impulse(dv: number): void {
    this.velocity += dv
  }

  step(dt: number): number {
    const safeDt = Math.min(dt, 0.05)
    const force = (this.target - this.value) * this.stiffness
    this.velocity = (this.velocity + force * safeDt) * Math.exp(-this.damping * safeDt)
    this.value += this.velocity * safeDt
    if (Math.abs(this.target - this.value) < 0.001 && Math.abs(this.velocity) < 0.001) {
      this.value = this.target
      this.velocity = 0
    }
    return this.value
  }
}

export class Spring2D {
  x: Spring1D
  y: Spring1D

  constructor(x = 0, y = 0, stiffness = 280, damping = 24) {
    this.x = new Spring1D(x, stiffness, damping)
    this.y = new Spring1D(y, stiffness, damping)
  }

  setTarget(tx: number, ty: number): void {
    this.x.target = tx
    this.y.target = ty
  }

  snap(x: number, y: number): void {
    this.x.snap(x)
    this.y.snap(y)
  }

  step(dt: number): { x: number; y: number } {
    return { x: this.x.step(dt), y: this.y.step(dt) }
  }
}

/** Tactile micro-camera cushion thump for landings and placements. */
export class CameraShake {
  private readonly sx = new Spring1D(0, 380, 20)
  private readonly sy = new Spring1D(0, 380, 20)

  bump(dx = 0, dy = 4): void {
    this.sx.impulse(dx * 35)
    this.sy.impulse(dy * 35)
  }

  step(dt: number): { x: number; y: number } {
    return { x: this.sx.step(dt), y: this.sy.step(dt) }
  }

  reset(): void {
    this.sx.snap(0)
    this.sy.snap(0)
  }
}

export type ParticleKind =
  | 'sparkle'
  | 'leaf'
  | 'dust'
  | 'smoke'
  | 'ember'
  | 'snow'
  | 'firefly'
  | 'star'
  | 'crumb'
  | 'ring'
  | 'petal'

export interface ParticleSpawn {
  kind: ParticleKind
  x: number
  y: number
  vx?: number
  vy?: number
  ax?: number
  ay?: number
  size?: number
  rot?: number
  vrot?: number
  life?: number
  color?: string
  alpha?: number
}

interface Particle {
  active: boolean
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  ax: number
  ay: number
  size: number
  rot: number
  vrot: number
  age: number
  life: number
  color: string
  alpha: number
  seed: number
}

export class ParticlePool {
  private readonly pool: Particle[]
  private cursor = 0
  private _activeCount = 0

  get activeCount(): number {
    return this._activeCount
  }

  constructor(capacity = 260) {
    this.pool = Array.from({ length: capacity }, (_, i) => ({
      active: false,
      kind: 'sparkle',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
      size: 6,
      rot: 0,
      vrot: 0,
      age: 0,
      life: 1,
      color: '#ffd970',
      alpha: 1,
      seed: i * 17 + 1,
    }))
  }

  clear(): void {
    if (this._activeCount === 0) return
    for (let i = 0; i < this.pool.length; i++) this.pool[i].active = false
    this._activeCount = 0
  }

  spawn(opts: ParticleSpawn): void {
    const len = this.pool.length
    let slot: Particle | null = null
    if (this._activeCount < len) {
      for (let i = 0; i < len; i++) {
        const idx = (this.cursor + i) % len
        if (!this.pool[idx].active) {
          slot = this.pool[idx]
          this.cursor = (idx + 1) % len
          break
        }
      }
    }
    if (!slot) {
      slot = this.pool[this.cursor]
      this.cursor = (this.cursor + 1) % len
    }
    if (!slot.active) {
      slot.active = true
      this._activeCount++
    }
    slot.kind = opts.kind
    slot.x = opts.x
    slot.y = opts.y
    slot.vx = opts.vx ?? 0
    slot.vy = opts.vy ?? 0
    slot.ax = opts.ax ?? 0
    slot.ay = opts.ay ?? 0
    slot.size = opts.size ?? 8
    slot.rot = opts.rot ?? 0
    slot.vrot = opts.vrot ?? 0
    slot.age = 0
    slot.life = Math.max(0.05, opts.life ?? 1)
    slot.color = opts.color ?? '#ffd970'
    slot.alpha = opts.alpha ?? 1
  }

  burst(count: number, factory: (index: number) => ParticleSpawn): void {
    for (let i = 0; i < count; i++) this.spawn(factory(i))
  }

  update(dt: number): void {
    if (this._activeCount === 0) return
    const safeDt = Math.min(dt, 0.05)
    let remaining = this._activeCount
    for (let i = 0; i < this.pool.length && remaining > 0; i++) {
      const p = this.pool[i]
      if (!p.active) continue
      remaining--
      p.age += safeDt
      if (p.age >= p.life) {
        p.active = false
        this._activeCount--
        continue
      }
      p.vx += p.ax * safeDt
      p.vy += p.ay * safeDt
      p.x += p.vx * safeDt
      p.y += p.vy * safeDt
      p.rot += p.vrot * safeDt
    }
  }

  draw(ctx: CanvasRenderingContext2D, time = 0): void {
    if (this._activeCount === 0) return
    let remaining = this._activeCount
    for (let i = 0; i < this.pool.length && remaining > 0; i++) {
      const p = this.pool[i]
      if (!p.active) continue
      remaining--
      const t = p.age / p.life
      const fadeIn = t < 0.14 ? t / 0.14 : 1
      const fadeOut = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1
      const alpha = p.alpha * fadeIn * fadeOut
      if (alpha <= 0.01) continue

      ctx.save()
      ctx.translate(p.x, p.y)
      if (p.rot !== 0) ctx.rotate(p.rot)
      ctx.globalAlpha = alpha

      switch (p.kind) {
        case 'sparkle':
        case 'star': {
          const s = p.size * (1 - t * 0.35)
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.moveTo(0, -s)
          ctx.quadraticCurveTo(s * 0.18, -s * 0.18, s, 0)
          ctx.quadraticCurveTo(s * 0.18, s * 0.18, 0, s)
          ctx.quadraticCurveTo(-s * 0.18, s * 0.18, -s, 0)
          ctx.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s)
          ctx.closePath()
          ctx.fill()
          break
        }
        case 'leaf':
        case 'petal': {
          const flutter = Math.cos(time * 4 + p.seed) * 0.45 + 0.75
          ctx.scale(1, flutter)
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.moveTo(-p.size, 0)
          ctx.quadraticCurveTo(0, -p.size * 0.72, p.size, 0)
          ctx.quadraticCurveTo(0, p.size * 0.72, -p.size, 0)
          ctx.fill()
          break
        }
        case 'smoke': {
          const r = p.size * (0.65 + t * 1.15)
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.arc(0, 0, r, 0, Math.PI * 2)
          ctx.fill()
          break
        }
        case 'ember': {
          const r = p.size * (1 - t * 0.5)
          ctx.globalCompositeOperation = 'lighter'
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2)
          ctx.globalAlpha = alpha * 0.35
          ctx.fill()
          ctx.globalAlpha = alpha
          ctx.beginPath()
          ctx.arc(0, 0, r, 0, Math.PI * 2)
          ctx.fill()
          break
        }
        case 'firefly': {
          const pulse = 0.45 + 0.55 * Math.sin(time * 5.2 + p.seed)
          ctx.globalCompositeOperation = 'lighter'
          ctx.globalAlpha = alpha * pulse * 0.42
          ctx.fillStyle = '#ffe57f'
          ctx.beginPath()
          ctx.arc(0, 0, p.size * 2.8, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = alpha * (0.6 + 0.4 * pulse)
          ctx.fillStyle = '#fff9d6'
          ctx.beginPath()
          ctx.arc(0, 0, p.size * 0.85, 0, Math.PI * 2)
          ctx.fill()
          break
        }
        case 'snow':
        case 'dust': {
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.arc(0, 0, p.size * (p.kind === 'dust' ? 0.8 + t * 0.4 : 1), 0, Math.PI * 2)
          ctx.fill()
          break
        }
        case 'crumb': {
          ctx.fillStyle = p.color
          ctx.beginPath()
          ctx.ellipse(0, 0, p.size, p.size * 0.72, 0, 0, Math.PI * 2)
          ctx.fill()
          break
        }
        case 'ring': {
          ctx.strokeStyle = p.color
          ctx.lineWidth = Math.max(1.5, 4 * (1 - t))
          ctx.beginPath()
          ctx.arc(0, 0, p.size * (0.4 + t * 1.4), 0, Math.PI * 2)
          ctx.stroke()
          break
        }
      }

      ctx.restore()
    }
  }
}
