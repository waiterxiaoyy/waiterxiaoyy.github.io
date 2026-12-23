import test from 'node:test'
import assert from 'node:assert/strict'
import { REALMS } from '../src/data/realms.js'
import { SKILLS, skillCost } from '../src/data/skills.js'
import {
  createInitialState,
  computeStats,
  purchaseSkill,
  registerTreasure,
  calculateOfflineIncome,
  serializeState,
  deserializeState,
  isRealmUnlocked,
  addCoins
} from '../src/core/state.js'
import { DigSession } from '../src/core/dig-engine.js'
import { VaultSim } from '../src/core/vault-engine.js'
import { AdManager } from '../src/sdk/ads.js'

function seededRng(seed = 42) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

test('skill orrery prerequisites, costs, and realm portal unlocks work correctly', () => {
  const state = createInitialState(1000)
  assert.equal(purchaseSkill(state, 'dig_speed').reason, 'locked')

  const rootCost = skillCost(SKILLS[0], 0)
  assert.equal(purchaseSkill(state, 'pick_power').reason, 'funds')

  addCoins(state, rootCost + 500)
  const buyRoot = purchaseSkill(state, 'pick_power')
  assert.equal(buyRoot.ok, true)
  assert.equal(buyRoot.level, 1)

  assert.equal(isRealmUnlocked(state, REALMS[1]), false)
  const buyRealm = purchaseSkill(state, 'realm_magma')
  assert.equal(buyRealm.ok, true)
  assert.equal(isRealmUnlocked(state, REALMS[1]), true)
})

test('treasure discovery upgrades stars and scales 3D vault income', () => {
  const state = createInitialState(1000)
  assert.equal(computeStats(state, 1000).incomePerSec, 0)

  const first = registerTreasure(state, 'emerald_chalice', 1000)
  assert.equal(first.isNew, true)
  assert.equal(first.stars, 1)
  const rate1 = computeStats(state, 1000).incomePerSec
  assert.ok(rate1 > 0)

  const second = registerTreasure(state, 'emerald_chalice', 2000)
  assert.equal(second.isNew, false)
  assert.equal(second.upgraded, true)
  assert.equal(second.stars, 2)
  const rate2 = computeStats(state, 2000).incomePerSec
  assert.ok(rate2 > rate1)

  // 3x rush boost triples income
  state.rushUntil = 100_000
  const rateRush = computeStats(state, 50_000).incomePerSec
  assert.ok(Math.abs(rateRush - rate2 * 3) < 0.001)
})

test('offline vault income calculates accurately and caps at 4 hours', () => {
  const start = 1_000_000
  const state = createInitialState(start)
  registerTreasure(state, 'forest_heart', start)
  const tenMinLater = start + 600 * 1000
  const off10 = calculateOfflineIncome(state, tenMinLater)
  assert.equal(off10.elapsedSec, 600)
  assert.ok(off10.coins > 0)

  const tenHoursLater = start + 10 * 3600 * 1000
  const offCapped = calculateOfflineIncome(state, tenHoursLater)
  assert.equal(offCapped.elapsedSec, 4 * 3600)

  state.skills.pick_power = 2
  const restored = deserializeState(serializeState(state, tenMinLater), tenMinLater)
  assert.equal(restored.skills.pick_power, 2)
  assert.equal(restored.treasures.forest_heart.stars, 1)
})

test('dig session places multi-tile treasures cleanly, awards coins, and detects unearthing', () => {
  const state = createInitialState(1000)
  state.skills.pick_power = 4
  state.skills.bomb_crystals = 2
  state.skills.time_crystal = 1
  const stats = computeStats(state, 1000)
  const events = []
  const session = new DigSession(REALMS[0], stats, (ev, p) => events.push({ ev, p }), seededRng(123))

  assert.equal(session.cells.length, stats.gridCols * stats.gridRows)
  assert.ok(session.treasurePlacements.length >= REALMS[0].minTreasures)

  session.start()
  const target = session.treasurePlacements[0]
  for (const idx of target.cells) {
    session.damageCell(session.cells[idx], 9999)
  }

  assert.equal(target.unearthed, true)
  assert.equal(session.foundTreasures.length, 1)
  assert.ok(session.runCoins > 0)
  assert.ok(events.some(e => e.ev === 'treasureFound'))
})

test('dig session triggers overtime prompt when a treasure is partially uncovered at t=0', () => {
  const state = createInitialState(1000)
  const stats = computeStats(state, 1000)
  const events = []
  const session = new DigSession(REALMS[0], stats, ev => events.push(ev), seededRng(77))

  const multi = session.treasurePlacements.find(p => p.cells.length > 1)
  assert.ok(multi, 'expected at least one multi-tile treasure')
  session.start()
  session.damageCell(session.cells[multi.cells[0]], 9999)
  assert.equal(session.hasNearlyUncoveredTreasure(), true)

  session.timeLeft = 0.05
  session.tick(0.1)
  assert.equal(session.state, 'overtime_prompt')
  assert.ok(events.includes('overtimePrompt'))

  assert.equal(session.grantOvertime(10), true)
  assert.equal(session.state, 'running')
  assert.equal(session.timeLeft, 10)
  assert.equal(session.overtimeUsed, true)

  session.timeLeft = 0.05
  session.tick(0.1)
  assert.equal(session.state, 'finished')
})

test('vault simulation spawns 3D guests and emits tips for displayed treasures', () => {
  const state = createInitialState(1000)
  registerTreasure(state, 'elven_flute', 1000)
  const stats = computeStats(state, 1000)
  const sim = new VaultSim(seededRng(9))

  for (let i = 0; i < 600; i++) {
    sim.tick(1 / 60, state, stats)
  }
  assert.ok(sim.guests.length > 0 || sim.tips.length > 0)
})

test('ad manager enforces cooldowns and delegates to TapTap SDK cleanly', async () => {
  let clock = 10_000
  const calls = []
  const fakeTap = {
    createRewardedVideoAd({ adUnitId }) {
      calls.push(adUnitId)
      let closeCb
      return {
        onClose(cb) { closeCb = cb },
        offClose() {},
        onError() {},
        offError() {},
        show() {
          closeCb({ isEnded: true })
          return Promise.resolve()
        }
      }
    }
  }

  const ads = new AdManager({ host: { tap: fakeTap }, now: () => clock })
  assert.equal(ads.provider, 'taptap-minigame')

  const r1 = await ads.showRewarded('vault_rush')
  assert.equal(r1.rewarded, true)
  assert.equal(calls.length, 1)

  const r2 = await ads.showRewarded('vault_rush')
  assert.equal(r2.rewarded, false)
  assert.equal(r2.reason, 'cooldown')

  clock += 181_000
  const r3 = await ads.showRewarded('vault_rush')
  assert.equal(r3.rewarded, true)
})
