import { RARITIES } from '../data/realms.js'

const RARITY_WEIGHT = {
  common: 10,
  fine: 6.2,
  rare: 3.1,
  epic: 1.5,
  mythic: 0.75
}

export class DigSession {
  constructor(realm, stats, onEvent = () => {}, rng = Math.random) {
    this.realm = realm
    this.stats = stats
    this.emit = onEvent
    this.rng = rng

    this.cols = stats.gridCols
    this.rows = stats.gridRows
    this.duration = stats.digDuration
    this.timeLeft = stats.digDuration
    this.elapsed = 0
    this.state = 'ready' // ready | running | overtime_prompt | finished
    this.overtimeUsed = false
    this.perfectClearAwarded = false

    this.pointer = { active: false, gx: this.cols / 2, gy: this.rows / 2 }
    this.digCooldown = 0
    this.combo = 0
    this.comboTimer = 0
    this.shake = 0
    this.radarPhase = 0

    this.runCoins = 0
    this.vaultEarnedDuringRun = 0
    this.tilesCleared = 0
    this.totalTiles = this.cols * this.rows
    this.foundTreasures = []

    this.floaters = []
    this.drones = []
    this.cells = []
    this.treasurePlacements = []

    this._buildPit()
    this._spawnDrones()
  }

  _rand(min, max) {
    return min + this.rng() * (max - min)
  }

  _randInt(min, max) {
    return Math.floor(this._rand(min, max + 1))
  }

  _buildPit() {
    const { cols, rows, realm, stats } = this
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const depthRatio = y / Math.max(1, rows - 1)
        const layers = depthRatio < 0.25 ? 1 : depthRatio < 0.58 ? 2 : depthRatio < 0.85 ? 3 : 4
        const maxHp = Math.round(realm.baseHp * Math.pow(realm.layerStep, layers - 1) * this._rand(0.9, 1.12) * 10) / 10
        this.cells.push({
          x,
          y,
          layers,
          maxLayers: layers,
          hp: maxHp,
          maxHp,
          cleared: false,
          special: null, // 'gold' | 'bomb' | 'time'
          treasureIdx: -1,
          hitFlash: 0,
          recoil: 0,
          seed: this.rng()
        })
      }
    }

    const occupied = new Set()
    const targetTreasures = Math.min(
      realm.maxTreasures + stats.extraTreasures,
      this._randInt(realm.minTreasures, realm.maxTreasures) + stats.extraTreasures
    )
    const weightedPool = realm.treasures.map(treasure => {
      const base = RARITY_WEIGHT[treasure.rarity] || 1
      const bonus = treasure.rarity === 'common' ? 1 : 1 + stats.luckyLevel * 0.3
      return { treasure, weight: base * bonus }
    })
    const pickTreasure = () => {
      const total = weightedPool.reduce((s, item) => s + item.weight, 0)
      let roll = this.rng() * total
      for (const item of weightedPool) {
        roll -= item.weight
        if (roll <= 0) return item.treasure
      }
      return weightedPool[0].treasure
    }

    for (let n = 0; n < targetTreasures; n++) {
      const treasure = pickTreasure()
      for (let attempt = 0; attempt < 35; attempt++) {
        const rx = this._randInt(0, cols - treasure.w)
        const minRow = n === 0 ? 0 : treasure.rarity === 'common' ? 0 : Math.min(1, rows - treasure.h)
        const ry = this._randInt(minRow, rows - treasure.h)
        let fits = true
        for (let dy = 0; dy < treasure.h && fits; dy++) {
          for (let dx = 0; dx < treasure.w; dx++) {
            if (occupied.has((ry + dy) * cols + (rx + dx))) {
              fits = false
              break
            }
          }
        }
        if (!fits) continue
        const placementIndex = this.treasurePlacements.length
        const cellIndices = []
        for (let dy = 0; dy < treasure.h; dy++) {
          for (let dx = 0; dx < treasure.w; dx++) {
            const idx = (ry + dy) * cols + (rx + dx)
            occupied.add(idx)
            this.cells[idx].treasureIdx = placementIndex
            cellIndices.push(idx)
          }
        }
        this.treasurePlacements.push({
          treasure,
          x: rx,
          y: ry,
          w: treasure.w,
          h: treasure.h,
          cells: cellIndices,
          unearthed: false
        })
        break
      }
    }

    const freeIndices = this.cells.map((_, i) => i).filter(i => !occupied.has(i))
    const popRandomFree = () => {
      if (!freeIndices.length) return -1
      const k = Math.floor(this.rng() * freeIndices.length)
      const val = freeIndices[k]
      freeIndices.splice(k, 1)
      return val
    }

    const goldCount = 2 + stats.luckyLevel
    for (let i = 0; i < goldCount; i++) {
      const idx = popRandomFree()
      if (idx >= 0) this.cells[idx].special = 'gold'
    }
    for (let i = 0; i < stats.bombCount; i++) {
      const idx = popRandomFree()
      if (idx >= 0) this.cells[idx].special = 'bomb'
    }
    for (let i = 0; i < stats.timeCrystalCount; i++) {
      const idx = popRandomFree()
      if (idx >= 0) this.cells[idx].special = 'time'
    }
  }

  _spawnDrones() {
    for (let i = 0; i < this.stats.droneCount; i++) {
      const angle = (i / Math.max(1, this.stats.droneCount)) * Math.PI * 2
      this.drones.push({
        gx: this.cols * 0.5 + Math.cos(angle) * 1.4,
        gy: this.rows * 0.5 + Math.sin(angle) * 1.4,
        tx: this.cols * 0.5,
        ty: this.rows * 0.5,
        cd: 0.15 + i * 0.12
      })
    }
  }

  cellAt(x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return null
    return this.cells[y * this.cols + x]
  }

  start() {
    if (this.state === 'ready') {
      this.state = 'running'
      this.emit('start')
    }
  }

  setPointer(active, gx, gy) {
    this.pointer.active = active
    if (Number.isFinite(gx)) this.pointer.gx = Math.max(0, Math.min(this.cols, gx))
    if (Number.isFinite(gy)) this.pointer.gy = Math.max(0, Math.min(this.rows, gy))
    if (active && this.state === 'ready') this.start()
  }

  grantOvertime(extraSeconds = 10) {
    if (this.state !== 'overtime_prompt') return false
    this.overtimeUsed = true
    this.timeLeft = extraSeconds
    this.state = 'running'
    this.floaters.push({
      gx: this.cols / 2,
      gy: this.rows / 2,
      text: `秘境延时 +${extraSeconds}秒`,
      color: '#5ef2c2',
      age: 0,
      life: 1.15,
      big: true
    })
    this.emit('timeBonus', { gx: this.cols / 2, gy: this.rows / 2, big: true })
    return true
  }

  declineOvertime() {
    if (this.state === 'overtime_prompt') {
      this.state = 'finished'
      this.emit('finish')
    }
  }

  hasNearlyUncoveredTreasure() {
    for (const p of this.treasurePlacements) {
      if (p.unearthed) continue
      const cleared = p.cells.filter(idx => this.cells[idx].cleared).length
      if (cleared > 0 && cleared < p.cells.length) return true
    }
    return false
  }

  get clearRatio() {
    return this.tilesCleared / Math.max(1, this.totalTiles)
  }

  strikeArea(gx, gy, radius, power, { allowChain = true, fromDrone = false } = {}) {
    let hitAny = false
    const minX = Math.max(0, Math.floor(gx - radius))
    const maxX = Math.min(this.cols - 1, Math.floor(gx + radius))
    const minY = Math.max(0, Math.floor(gy - radius))
    const maxY = Math.min(this.rows - 1, Math.floor(gy + radius))

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const cell = this.cellAt(x, y)
        if (!cell || cell.cleared) continue
        const dx = x + 0.5 - gx
        const dy = y + 0.5 - gy
        if (dx * dx + dy * dy <= (radius + 0.35) * (radius + 0.35)) {
          const isCrit = !fromDrone && this.rng() < this.stats.critChance
          const dmg = power * (isCrit ? this.stats.critMult : 1)
          this.damageCell(cell, dmg, { isCrit, allowChain })
          hitAny = true
        }
      }
    }

    if (hitAny && !fromDrone) {
      this.emit('strikeWave', { gx, gy, radius: Math.max(0.6, radius), color: this.realm.palette.accent })
    }
    return hitAny
  }

  damageCell(cell, damage, { isCrit = false, allowChain = true } = {}) {
    if (!cell || cell.cleared) return false
    const prevLayers = cell.layers
    cell.hp -= damage
    cell.hitFlash = 1
    cell.recoil = 1
    this.shake = Math.max(this.shake, isCrit ? 0.55 : 0.18)

    if (cell.hp > 0) {
      cell.layers = Math.max(1, Math.ceil((cell.hp / cell.maxHp) * cell.maxLayers))
      this.emit('digHit', { cell, isCrit, layerDropped: cell.layers < prevLayers })
      return false
    }

    // Tile cleared!
    cell.hp = 0
    cell.layers = 0
    cell.cleared = true
    this.tilesCleared++
    this.combo = Math.min(25, this.combo + 1)
    this.comboTimer = 1.35

    const isGold = cell.special === 'gold'
    const baseGain = this.realm.baseCoinPerTile * (1 + (cell.maxLayers - 1) * 0.45) * (isGold ? 4.5 : 1)
    const gained = Math.max(1, Math.round(baseGain * this.stats.digGoldMult))
    this.runCoins += gained

    const cx = cell.x + 0.5
    const cy = cell.y + 0.5
    this.floaters.push({
      gx: cx + this._rand(-0.18, 0.18),
      gy: cy - 0.1,
      text: isGold ? `金脉 +${gained}` : isCrit ? `暴击 +${gained}` : `+${gained}`,
      color: isGold ? '#ffe46b' : isCrit ? '#ffb854' : '#fff4db',
      age: 0,
      life: isGold ? 0.92 : 0.58,
      big: isGold || isCrit
    })
    this.emit('tileBreak', { cell, gained, combo: this.combo, isGold, isCrit })

    if (cell.special === 'bomb') {
      this._triggerBomb(cell.x, cell.y)
    } else if (cell.special === 'time') {
      this.timeLeft = Math.min(this.duration + 18, this.timeLeft + 3)
      this.floaters.push({ gx: cx, gy: cy - 0.3, text: '+3秒', color: '#5ef2c2', age: 0, life: 0.95, big: true })
      this.emit('timeBonus', { gx: cx, gy: cy, big: false })
    }

    if (allowChain && this.stats.chainChance > 0 && this.rng() < this.stats.chainChance) {
      this._triggerChainPulse(cell.x, cell.y)
    }

    if (cell.treasureIdx >= 0) {
      const p = this.treasurePlacements[cell.treasureIdx]
      if (p && !p.unearthed) {
        const clearedCount = p.cells.filter(idx => this.cells[idx].cleared).length
        if (clearedCount === 1 && p.cells.length > 1) {
          this.floaters.push({
            gx: cx,
            gy: cy - 0.35,
            text: `发现宝光！还差 ${p.cells.length - 1} 格`,
            color: '#ffe875',
            age: 0,
            life: 1.15,
            big: true
          })
        }
      }
      this._checkTreasure(cell.treasureIdx)
    }

    if (this.tilesCleared >= this.totalTiles && !this.perfectClearAwarded) {
      this.perfectClearAwarded = true
      const bonus = Math.round(this.runCoins * 0.5)
      this.runCoins += bonus
      this.floaters.push({
        gx: this.cols / 2,
        gy: this.rows / 2,
        text: `全矿扫空 +${bonus}`,
        color: '#ffe46b',
        age: 0,
        life: 1.4,
        big: true
      })
      this.emit('perfectClear', { bonus })
      this.state = 'finished'
      this.emit('finish')
    }

    return true
  }

  _triggerBomb(bx, by) {
    this.shake = Math.max(this.shake, 1.0)
    this.emit('bomb', { gx: bx + 0.5, gy: by + 0.5 })
    const bombPower = this.stats.digPower * 4.5 + this.realm.baseHp * 2.5
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue
        const target = this.cellAt(bx + dx, by + dy)
        if (target && !target.cleared) {
          this.damageCell(target, bombPower, { isCrit: false, allowChain: false })
        }
      }
    }
  }

  _triggerChainPulse(cx, cy) {
    const reach = this.stats.chainReach
    const candidates = []
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (dx === 0 && dy === 0) continue
        const d = Math.hypot(dx, dy)
        if (d > reach + 0.4) continue
        const t = this.cellAt(cx + dx, cy + dy)
        if (t && !t.cleared) candidates.push(t)
      }
    }
    if (!candidates.length) return
    const strikes = Math.min(candidates.length, 2)
    for (let i = 0; i < strikes; i++) {
      const k = Math.floor(this.rng() * candidates.length)
      const target = candidates.splice(k, 1)[0]
      this.emit('chain', {
        x1: cx + 0.5,
        y1: cy + 0.5,
        x2: target.x + 0.5,
        y2: target.y + 0.5
      })
      this.damageCell(target, this.stats.digPower * 1.4, { isCrit: false, allowChain: false })
    }
  }

  _checkTreasure(treasureIdx) {
    const placement = this.treasurePlacements[treasureIdx]
    if (!placement || placement.unearthed) return
    const allClear = placement.cells.every(idx => this.cells[idx].cleared)
    if (!allClear) return

    placement.unearthed = true
    const rarity = RARITIES[placement.treasure.rarity] || RARITIES.common
    const bonus = Math.round(this.realm.treasureBonusCoin * rarity.mult * this.stats.digGoldMult)
    this.runCoins += bonus
    const gx = placement.x + placement.w / 2
    const gy = placement.y + placement.h / 2
    this.foundTreasures.push({ treasure: placement.treasure, gx, gy, bonus })

    this.shake = Math.max(this.shake, 0.85)
    this.floaters.push({
      gx,
      gy: gy - 0.5,
      text: `${rarity.name}·${placement.treasure.name} +${bonus}`,
      color: rarity.color,
      age: 0,
      life: 1.35,
      big: true
    })
    this.emit('treasureFound', {
      placementIndex: treasureIdx,
      treasure: placement.treasure,
      rarity,
      gx,
      gy,
      bonus
    })
  }

  _stepDrones(dt) {
    for (const d of this.drones) {
      let target = this.cellAt(Math.floor(d.tx), Math.floor(d.ty))
      if (!target || target.cleared) {
        let best = null
        let bestDist = Infinity
        for (const c of this.cells) {
          if (c.cleared) continue
          const dist = Math.hypot(c.x + 0.5 - d.gx, c.y + 0.5 - d.gy)
          const priority = c.treasureIdx >= 0 ? dist * 0.72 : dist
          if (priority < bestDist) {
            bestDist = priority
            best = c
          }
        }
        if (best) {
          d.tx = best.x + 0.5
          d.ty = best.y + 0.5
        }
      }
      const dx = d.tx - d.gx
      const dy = d.ty - d.gy
      const dist = Math.hypot(dx, dy)
      if (dist > 0.08) {
        const move = Math.min(dist, dt * 4.4)
        d.gx += (dx / dist) * move
        d.gy += (dy / dist) * move
      }
      d.cd -= dt
      if (d.cd <= 0 && dist < 0.6) {
        d.cd = Math.max(0.18, this.stats.digInterval * 1.25)
        this.strikeArea(d.gx, d.gy, Math.max(0.55, this.stats.digRadius * 0.65), this.stats.digPower * 0.65, {
          allowChain: true,
          fromDrone: true
        })
      }
    }
  }

  animateEffects(dt) {
    this.radarPhase += dt
    this.shake = Math.max(0, this.shake - dt * 3.5)
    for (const c of this.cells) {
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt * 5.5)
      if (c.recoil > 0) c.recoil = Math.max(0, c.recoil - dt * 8.5)
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]
      f.age += dt
      f.gy -= 0.75 * dt
      if (f.age >= f.life) this.floaters.splice(i, 1)
    }

  }

  tick(dt) {
    this.animateEffects(dt)
    if (this.state !== 'running') return

    this.elapsed += dt
    this.timeLeft = Math.max(0, this.timeLeft - dt)
    if (this.comboTimer > 0) {
      this.comboTimer -= dt
      if (this.comboTimer <= 0) this.combo = 0
    }

    this.digCooldown = Math.max(0, this.digCooldown - dt)
    if (this.pointer.active && this.digCooldown <= 0) {
      const hit = this.strikeArea(this.pointer.gx, this.pointer.gy, this.stats.digRadius, this.stats.digPower)
      if (hit) this.digCooldown = this.stats.digInterval
    }

    if (this.drones.length) this._stepDrones(dt)

    if (this.timeLeft <= 0 && this.state === 'running') {
      if (!this.overtimeUsed && this.hasNearlyUncoveredTreasure()) {
        this.state = 'overtime_prompt'
        this.emit('overtimePrompt')
      } else {
        this.state = 'finished'
        this.emit('finish')
      }
    }
  }
}
