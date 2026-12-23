// 零外部音频文件，纯 Web Audio API 实时合成奇幻五声音阶 BGM 与寻宝破岩音效

const PENTATONIC = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]

export class SoundEngine {
  constructor(settings) {
    this.settings = settings
    this.ctx = null
    this.bgmGain = null
    this.fxGain = null
    this.noiseBuffer = null
    this.beat = 0
    this.bgmTimer = null
    this.cooldowns = Object.create(null)
  }

  unlock() {
    if (typeof window === 'undefined') return
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.bgmGain = this.ctx.createGain()
      this.fxGain = this.ctx.createGain()
      const comp = this.ctx.createDynamicsCompressor()
      this.bgmGain.connect(comp)
      this.fxGain.connect(comp)
      comp.connect(this.ctx.destination)

      this.noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate)
      const ch = this.noiseBuffer.getChannelData(0)
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1

      this.syncVolume()
      this.bgmTimer = setInterval(() => this._stepBgm(), 520)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
  }

  syncVolume() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const on = this.settings.sound
    this.fxGain.gain.setTargetAtTime(on ? 0.55 : 0, t, 0.04)
    this.bgmGain.gain.setTargetAtTime(on && this.settings.bgm ? 0.24 : 0, t, 0.08)
  }

  _tone(f0, f1, dur, vol, delay = 0, type = 'sine', out = this.fxGain, attack = 0.006) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime + delay
    const env = c.createGain()
    let src
    if (type === 'noise') {
      src = c.createBufferSource()
      src.buffer = this.noiseBuffer
      src.loop = true
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 1.1
      filter.frequency.setValueAtTime(Math.max(40, f0), t)
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur * 0.85)
      src.connect(filter)
      filter.connect(env)
    } else {
      src = c.createOscillator()
      src.type = type
      src.frequency.setValueAtTime(Math.max(30, f0), t)
      src.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur * 0.75)
      src.connect(env)
    }
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    env.connect(out)
    src.start(t)
    src.stop(t + dur + 0.03)
  }

  _stepBgm() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.settings.sound || !this.settings.bgm) return
    const motif = [
      0, -1, 2, 3, 5, -1, 3, -1,
      2, -1, 0, -1, 1, -1, -1, -1,
      3, -1, 5, 6, 7, -1, 5, 3,
      2, 3, 0, -1, -1, -1, -1, -1
    ]
    const note = motif[this.beat % motif.length]
    if (this.beat % 8 === 0) {
      const root = [146.83, 130.81, 110.0, 146.83][Math.floor(this.beat / 8) % 4]
      this._tone(root, root, 3.6, 0.08, 0, 'sine', this.bgmGain, 0.25)
      this._tone(root * 1.5, root * 1.5, 3.4, 0.04, 0.08, 'sine', this.bgmGain, 0.35)
    }
    if (note >= 0) {
      const f = PENTATONIC[note % PENTATONIC.length]
      this._tone(f * 1.008, f, 1.4, 0.095, 0, 'triangle', this.bgmGain, 0.008)
      this._tone(f * 2, f * 2, 0.8, 0.028, 0.02, 'sine', this.bgmGain, 0.01)
    }
    this.beat++
  }

  play(event, payload = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.settings.sound) return
    const now = this.ctx.currentTime
    const minGap = event === 'digHit' ? 0.055 : event === 'tileBreak' ? 0.045 : 0.06
    if ((this.cooldowns[event] || 0) > now) return
    this.cooldowns[event] = now + minGap

    switch (event) {
      case 'digHit': {
        const pitch = payload.isCrit ? 520 : 210 + (payload.cell?.layers || 1) * 48
        this._tone(pitch, pitch * 0.45, 0.09, payload.isCrit ? 0.2 : 0.12, 0, 'triangle')
        this._tone(1600, 420, 0.07, 0.11, 0, 'noise')
        if (payload.isCrit) this._tone(1174, 1568, 0.16, 0.08, 0.01, 'sine')
        break
      }
      case 'tileBreak': {
        const idx = Math.min(PENTATONIC.length - 1, Math.floor((payload.combo || 1) / 2))
        const f = PENTATONIC[idx]
        this._tone(180, 65, 0.12, 0.16, 0, 'triangle')
        this._tone(1200, 260, 0.11, 0.14, 0, 'noise')
        this._tone(f, f * 1.04, 0.22, payload.isGold ? 0.14 : 0.07, 0.01, 'sine')
        if (payload.isGold) {
          this._tone(f * 1.5, f * 1.5, 0.32, 0.11, 0.05, 'triangle')
        }
        break
      }
      case 'treasureFound': {
        const rarityOrder = { common: 3, fine: 4, rare: 5, epic: 6, mythic: 7 }
        const count = rarityOrder[payload.treasure?.rarity] || 4
        for (let i = 0; i < count; i++) {
          const f = PENTATONIC[(i + 2) % PENTATONIC.length] * (i >= 5 ? 1.5 : 1)
          this._tone(f * 1.006, f, 0.72, 0.13, i * 0.065, 'triangle')
          this._tone(f * 2, f * 2, 0.48, 0.045, i * 0.065 + 0.02, 'sine')
        }
        break
      }
      case 'bomb': {
        this._tone(145, 36, 0.48, 0.34, 0, 'triangle')
        this._tone(980, 85, 0.42, 0.32, 0, 'noise')
        break
      }
      case 'chain': {
        this._tone(784, 1568, 0.18, 0.09, 0, 'sine')
        this._tone(2400, 900, 0.14, 0.09, 0, 'noise')
        break
      }
      case 'timeBonus': {
        ;[587.33, 783.99, 1046.5].forEach((f, i) => {
          this._tone(f, f * 1.02, 0.35, 0.11, i * 0.06, 'sine')
        })
        break
      }
      case 'upgrade': {
        this._tone(440, 659.25, 0.18, 0.12, 0, 'triangle')
        this._tone(880, 885, 0.36, 0.1, 0.07, 'sine')
        break
      }
      case 'perfectClear': {
        ;[293.66, 440, 587.33, 783.99, 1174.66].forEach((f, i) => {
          this._tone(f, f, 0.9, 0.14, i * 0.08, 'triangle')
        })
        break
      }
      case 'uiTap': {
        this._tone(680, 920, 0.08, 0.055, 0, 'sine')
        break
      }
      case 'error': {
        this._tone(220, 150, 0.14, 0.09, 0, 'triangle')
        break
      }
    }
  }
}
