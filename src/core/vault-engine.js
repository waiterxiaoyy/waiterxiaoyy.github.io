import { TREASURE_BY_ID, treasureIncomeAt } from '../data/realms.js'

const CLOAK_COLORS = [0x4c8ab8, 0xc76d53, 0x4fa686, 0x9b72bd, 0xd4964c, 0x627cc2]

// 3D circular gallery guest simulator
export class VaultSim {
  constructor(rng = Math.random) {
    this.rng = rng
    this.guests = []
    this.tips = []
    this.spawnTimer = 0.35
    this.time = 0
  }

  tick(dt, state, stats) {
    this.time += dt
    const displayedIds = Object.keys(state.treasures).filter(id => (state.treasures[id]?.stars || 0) > 0)
    const slotCount = displayedIds.length

    this.spawnTimer -= dt
    const targetCount = slotCount ? Math.min(stats.maxGuests, 2 + Math.min(8, slotCount)) : 1
    const spawnInterval = stats.rushActive ? 0.45 : 1.1

    if (this.spawnTimer <= 0 && this.guests.length < targetCount) {
      this.spawnTimer = spawnInterval * (0.7 + this.rng() * 0.6)
      const isVip = slotCount > 0 && this.rng() < stats.vipChance
      const dir = this.rng() < 0.5 ? 1 : -1
      const startAngle = dir > 0 ? -Math.PI * 0.72 : Math.PI * 0.72
      const targetSlot = slotCount > 0 ? Math.floor(this.rng() * slotCount) : -1
      const targetAngle =
        targetSlot >= 0
          ? -Math.PI * 0.58 + (targetSlot / Math.max(1, slotCount - 1 || 1)) * Math.PI * 1.16
          : 0

      this.guests.push({
        id: Math.floor(this.rng() * 1e9),
        angle: startAngle,
        radius: 3.15 + this.rng() * 0.55,
        dir,
        speed: (stats.rushActive ? 0.55 : 0.34) * (0.85 + this.rng() * 0.3),
        targetAngle: Math.max(-Math.PI * 0.64, Math.min(Math.PI * 0.64, targetAngle + (this.rng() - 0.5) * 0.14)),
        treasureId: targetSlot >= 0 ? displayedIds[targetSlot] : null,
        pause: 0,
        admired: false,
        isVip,
        color: isVip ? 0xf5c84c : CLOAK_COLORS[Math.floor(this.rng() * CLOAK_COLORS.length)],
        phase: this.rng() * Math.PI * 2
      })
    }

    for (let i = this.guests.length - 1; i >= 0; i--) {
      const g = this.guests[i]
      if (g.pause > 0) {
        g.pause -= dt
        if (g.pause <= 0) {
          g.admired = true
          if (g.treasureId && state.treasures[g.treasureId]) {
            const treasure = TREASURE_BY_ID[g.treasureId]
            const entry = state.treasures[g.treasureId]
            const tipVal = Math.max(
              1,
              Math.round(treasureIncomeAt(treasure, entry.stars, stats.vaultMult, stats.starBonusPerStar) * (g.isVip ? 5 : 1.5))
            )
            this.tips.push({
              x: Math.sin(g.angle) * g.radius,
              y: 1.55,
              z: Math.cos(g.angle) * g.radius,
              text: g.isVip ? `豪商 +${tipVal}` : `+${tipVal}`,
              color: g.isVip ? '#ffe26b' : '#7bf2cf',
              age: 0,
              life: 1.2
            })
          }
        }
        continue
      }

      if (!g.admired && Math.abs(g.angle - g.targetAngle) < 0.08) {
        g.pause = stats.rushActive ? 0.55 : 1.1
        continue
      }

      g.angle += g.dir * g.speed * dt
      if (g.angle < -Math.PI * 0.85 || g.angle > Math.PI * 0.85) {
        this.guests.splice(i, 1)
      }
    }

    for (let i = this.tips.length - 1; i >= 0; i--) {
      const tip = this.tips[i]
      tip.age += dt
      tip.y += 0.9 * dt
      if (tip.age >= tip.life) this.tips.splice(i, 1)
    }
  }
}
