import { REALMS, TREASURE_BY_ID, treasureIncomeAt } from '../data/realms.js'
import { SKILLS, SKILL_BY_ID, skillCost, isSkillUnlocked } from '../data/skills.js'

export const SAVE_KEY = 'xunbao-realm-save-v1'
export const MAX_OFFLINE_SECONDS = 4 * 3600
export const MAX_STARS = 5

export function createInitialState(now = Date.now()) {
  return {
    version: 1,
    coins: 0,
    totalCoinsEarned: 0,
    activeRealmId: REALMS[0].id,
    skills: {},
    treasures: {}, // { [treasureId]: { count: number, stars: number, firstFoundAt: number } }
    runs: 0,
    totalTilesCleared: 0,
    rushUntil: 0, // epoch ms for 3x vault earnings boost
    adCounts: {},
    settings: {
      sound: true,
      bgm: true,
      shake: true
    },
    lastSavedAt: now
  }
}

export function computeStats(state, now = Date.now()) {
  const lv = id => state.skills[id] || 0
  const powerBase = 1.8 * (1 + lv('pick_power') * 0.65)
  const digPower = powerBase * Math.pow(1.85, lv('master_pick'))
  const digInterval = 0.24 / (1 + lv('dig_speed') * 0.24)
  const digRadius = 0.82 + lv('dig_radius') * 0.24
  const critChance = lv('crit_strike') * 0.1
  const critMult = 3
  const chainChance = lv('chain_pulse') * 0.14
  const chainReach = lv('chain_pulse') > 0 ? 1 + Math.ceil(lv('chain_pulse') / 2) : 0
  const droneCount = lv('auto_drone')
  const digDuration = 14 + lv('dig_time') * 4
  const radarLevel = lv('radar_pulse')
  const bombCount = lv('bomb_crystals')
  const timeCrystalCount = lv('time_crystal')
  const gridCols = 6 + lv('pit_expand')
  const gridRows = 7 + lv('pit_expand')
  const extraTreasures = lv('pit_expand')
  const luckyLevel = lv('lucky_find')
  const digGoldMult = 1 + lv('dig_gold') * 0.45
  const vaultBaseMult = 1 + lv('vault_value') * 0.45
  const rushActive = state.rushUntil > now
  const vaultMult = vaultBaseMult * (rushActive ? 3 : 1)
  const starBonusPerStar = 0.6 + lv('star_mastery') * 0.25
  const vipLevel = lv('vip_guests')
  const maxGuests = 4 + Math.min(10, Object.keys(state.treasures).length) + vipLevel * 2
  const vipChance = vipLevel * 0.08

  let incomePerSec = 0
  let totalStars = 0
  let discoveredCount = 0
  for (const [treasureId, entry] of Object.entries(state.treasures)) {
    const treasure = TREASURE_BY_ID[treasureId]
    if (!treasure || !entry || entry.stars <= 0) continue
    discoveredCount++
    totalStars += entry.stars
    incomePerSec += treasureIncomeAt(treasure, entry.stars, vaultMult, starBonusPerStar)
  }
  incomePerSec *= 1 + vipChance * 1.4

  return {
    collectionBonus: Math.min(4, Object.values(state.treasures).filter(t=>t.foil).length),
    digPower,
    digInterval,
    digRadius,
    critChance,
    critMult,
    chainChance,
    chainReach,
    droneCount,
    digDuration,
    radarLevel,
    bombCount,
    timeCrystalCount,
    gridCols,
    gridRows,
    extraTreasures,
    luckyLevel,
    digGoldMult,
    vaultBaseMult,
    vaultMult,
    rushActive,
    rushRemainingSec: rushActive ? Math.max(0, (state.rushUntil - now) / 1000) : 0,
    starBonusPerStar,
    maxGuests,
    vipChance,
    incomePerSec,
    totalStars,
    discoveredCount
  }
}

export function isRealmUnlocked(state, realm) {
  if (!realm.unlockSkill) return true
  return (state.skills[realm.unlockSkill] || 0) > 0
}

export function unlockedRealms(state) {
  return REALMS.filter(r => isRealmUnlocked(state, r))
}

export function vaultRankTitle(discoveredCount, totalStars) {
  if (discoveredCount >= 16 && totalStars >= 55) return '万宝至尊阁'
  if (discoveredCount >= 12) return '传奇藏宝阁'
  if (discoveredCount >= 8) return '秘境聚宝殿'
  if (discoveredCount >= 5) return '黄金奇珍阁'
  if (discoveredCount >= 2) return '初成藏宝室'
  return '启程寻宝人'
}

export function addCoins(state, amount) {
  const delta = Math.max(0, Number(amount) || 0)
  if (!delta) return 0
  state.coins += delta
  state.totalCoinsEarned += delta
  return delta
}

export function purchaseSkill(state, skillId) {
  const skill = SKILL_BY_ID[skillId]
  if (!skill) return { ok: false, reason: 'unknown' }
  const current = state.skills[skillId] || 0
  if (current >= skill.maxLevel) return { ok: false, reason: 'maxed' }
  if (!isSkillUnlocked(skill, state.skills)) return { ok: false, reason: 'locked' }
  const cost = skillCost(skill, current)
  if (state.coins < cost) return { ok: false, reason: 'funds', cost }
  state.coins -= cost
  state.skills[skillId] = current + 1
  return { ok: true, level: current + 1, cost, skill }
}

export function hasAffordableSkill(state) {
  return SKILLS.some(skill => {
    const lv = state.skills[skill.id] || 0
    if (lv >= skill.maxLevel) return false
    if (!isSkillUnlocked(skill, state.skills)) return false
    return state.coins >= skillCost(skill, lv)
  })
}

export function registerTreasure(state, treasureId, now = Date.now()) {
  const treasure = TREASURE_BY_ID[treasureId]
  if (!treasure) return null
  const existing = state.treasures[treasureId]
  if (!existing) {
    state.treasures[treasureId] = { count: 1, stars: 1, firstFoundAt: now }
    return { treasure, isNew: true, upgraded: false, stars: 1, duplicateRefund: false }
  }
  existing.count += 1
  const prevStars = existing.stars
  const thresholds = [1, 2, 4, 7, 11]
  let newStars = 1
  for (let i = 0; i < thresholds.length; i++) {
    if (existing.count >= thresholds[i]) newStars = i + 1
  }
  existing.stars = Math.min(MAX_STARS, Math.max(prevStars, newStars))
  return {
    treasure,
    isNew: false,
    upgraded: existing.stars > prevStars,
    stars: existing.stars,
    duplicateRefund: prevStars >= MAX_STARS
  }
}

export function calculateOfflineIncome(state, now = Date.now()) {
  const elapsedSec = Math.max(0, Math.min(MAX_OFFLINE_SECONDS, (now - (state.lastSavedAt || now)) / 1000))
  if (elapsedSec < 45) return { elapsedSec: 0, coins: 0 }
  const stats = computeStats({ ...state, rushUntil: 0 }, now)
  const coins = Math.floor(stats.incomePerSec * elapsedSec * 0.6)
  return { elapsedSec: Math.floor(elapsedSec), coins }
}

export function merchantGrantAmount(state, now = Date.now()) {
  const stats = computeStats(state, now)
  const realm = REALMS.find(r => r.id === state.activeRealmId) || REALMS[0]
  const passiveBased = stats.incomePerSec * 55
  const realmBased = realm.treasureBonusCoin * 2.5 * stats.digGoldMult
  return Math.max(80, Math.round(Math.max(passiveBased, realmBased)))
}

export function serializeState(state, now = Date.now()) {
  return JSON.stringify({ ...state, lastSavedAt: now })
}

export function deserializeState(raw, now = Date.now()) {
  const base = createInitialState(now)
  if (!raw) return base
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!parsed || typeof parsed !== 'object') return base
    const merged = {
      ...base,
      ...parsed,
      skills: { ...(parsed.skills || {}) },
      treasures: { ...(parsed.treasures || {}) },
      adCounts: { ...(parsed.adCounts || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) }
    }
    const targetRealm = REALMS.find(r => r.id === merged.activeRealmId)
    if (!targetRealm || !isRealmUnlocked(merged, targetRealm)) {
      merged.activeRealmId = REALMS[0].id
    }
    return merged
  } catch {
    return base
  }
}
