export const BRANCHES = {
  pick: { id: 'pick', name: '灵镐', color: '#f3bd4f' },
  scout: { id: 'scout', name: '寻脉', color: '#53dfb8' },
  vault: { id: 'vault', name: '宝阁', color: '#ff8a5c' },
  realms: { id: 'realms', name: '秘境', color: '#a88cff' }
}

// Coordinates (gx, gy) are in 3D orrery table units around origin (0, 0).
export const SKILLS = [
  // Center Root
  {
    id: 'pick_power',
    branch: 'pick',
    name: '寻宝灵镐',
    iconKey: 'pick',
    gx: 0,
    gy: 0,
    maxLevel: 8,
    baseCost: 18,
    costMult: 1.75,
    requires: [],
    desc: '淬炼镐刃秘银，大幅提高每次挥镐的破岩挖掘力。',
    effectText: lv => `破岩力 ×${(1 + lv * 0.65).toFixed(2)}（下级 +65%）`
  },

  // === Branch 1: Pickaxe Mastery (North) ===
  {
    id: 'dig_speed',
    branch: 'pick',
    name: '疾风连凿',
    iconKey: 'bolt',
    gx: -1,
    gy: -1.1,
    maxLevel: 6,
    baseCost: 30,
    costMult: 1.9,
    requires: ['pick_power'],
    desc: '提升持续寻宝时的挥镐节奏，手感更加疾速连贯。',
    effectText: lv => `挥镐间隔 ${(0.24 / (1 + lv * 0.24)).toFixed(2)} 秒`
  },
  {
    id: 'dig_radius',
    branch: 'pick',
    name: '阔刃震击',
    iconKey: 'ring',
    gx: 1,
    gy: -1.1,
    maxLevel: 5,
    baseCost: 42,
    costMult: 2.15,
    requires: ['pick_power'],
    desc: '扩大灵镐冲击波范围，一击同时崩裂多块岩层。',
    effectText: lv => `震击半径 ${(0.82 + lv * 0.24).toFixed(2)} 格`
  },
  {
    id: 'crit_strike',
    branch: 'pick',
    name: '碎晶暴击',
    iconKey: 'spark',
    gx: -2,
    gy: -2.2,
    maxLevel: 5,
    baseCost: 95,
    costMult: 2.1,
    requires: ['dig_speed'],
    desc: '挥镐时概率直击矿脉弱点，触发 3 倍金色暴击。',
    effectText: lv => `暴击率 ${lv * 10}%（3× 破岩伤害）`
  },
  {
    id: 'chain_pulse',
    branch: 'pick',
    name: '雷链裂矿',
    iconKey: 'chain',
    gx: 0,
    gy: -2.2,
    maxLevel: 5,
    baseCost: 140,
    costMult: 2.35,
    requires: ['dig_speed', 'dig_radius'],
    desc: '击碎矿块时概率释放金色电弧，连锁击穿周围岩层。',
    effectText: lv => `连锁率 ${lv * 14}% · 扩散 ${1 + Math.ceil(lv / 2)} 格`
  },
  {
    id: 'auto_drone',
    branch: 'pick',
    name: '灵傀助手',
    iconKey: 'drone',
    gx: 2,
    gy: -2.2,
    maxLevel: 4,
    baseCost: 260,
    costMult: 2.9,
    requires: ['dig_radius'],
    desc: '召唤浮空寻宝灵傀，在秘境矿床上方自动索敌采掘。',
    effectText: lv => `浮空灵傀 ${lv} 台（65% 破岩力）`
  },
  {
    id: 'master_pick',
    branch: 'pick',
    name: '秘银神镐',
    iconKey: 'hammer',
    gx: 0,
    gy: -3.3,
    maxLevel: 6,
    baseCost: 900,
    costMult: 2.6,
    requires: ['chain_pulse'],
    desc: '重铸传说秘银镐身，让所有破岩伤害成倍跃升。',
    effectText: lv => `总破岩力 ×${Math.pow(1.85, lv).toFixed(2)}`
  },

  // === Branch 2: Scouting & Mine Modifiers (East) ===
  {
    id: 'dig_time',
    branch: 'scout',
    name: '秘境灵灯',
    iconKey: 'hourglass',
    gx: 1.5,
    gy: 0,
    maxLevel: 6,
    baseCost: 35,
    costMult: 1.9,
    requires: ['pick_power'],
    desc: '延长每次进入秘境的寻宝时长，深入扫清底层宝库。',
    effectText: lv => `寻宝时长 ${14 + lv * 4} 秒`
  },
  {
    id: 'radar_pulse',
    branch: 'scout',
    name: '寻宝罗盘',
    iconKey: 'compass',
    gx: 2.6,
    gy: -0.75,
    maxLevel: 4,
    baseCost: 80,
    costMult: 2.2,
    requires: ['dig_time'],
    desc: '矿层下埋藏的宝物周期性漾出金色波纹，精准锁定方位。',
    effectText: lv => lv > 0 ? `罗盘感应 Lv.${lv}（更清晰光波）` : '解锁宝物金光波纹感应'
  },
  {
    id: 'bomb_crystals',
    branch: 'scout',
    name: '爆裂火晶',
    iconKey: 'bomb',
    gx: 2.6,
    gy: 0.75,
    maxLevel: 4,
    baseCost: 110,
    costMult: 2.3,
    requires: ['dig_time'],
    desc: '矿层中出现赤红火晶，击碎后引发 3×3 范围震荡爆破。',
    effectText: lv => `每局生成 ${lv} 枚爆裂火晶`
  },
  {
    id: 'time_crystal',
    branch: 'scout',
    name: '时之沙晶',
    iconKey: 'crystal',
    gx: 3.7,
    gy: 0,
    maxLevel: 4,
    baseCost: 320,
    costMult: 2.4,
    requires: ['radar_pulse', 'bomb_crystals'],
    desc: '岩层中刷新青蓝沙晶，挖开后当场追加寻宝倒计时。',
    effectText: lv => `每局 ${lv} 枚沙晶（各 +3 秒）`
  },
  {
    id: 'pit_expand',
    branch: 'scout',
    name: '拓宽矿床',
    iconKey: 'grid',
    gx: 3.7,
    gy: 1.25,
    maxLevel: 2,
    baseCost: 420,
    costMult: 4.5,
    requires: ['bomb_crystals'],
    desc: '扩大浮岛矿床网格，藏入更多奇珍宝物与黄金矿脉。',
    effectText: lv => `矿床规模 ${6 + lv}×${7 + lv}（宝物上限 +${lv}）`
  },
  {
    id: 'lucky_find',
    branch: 'scout',
    name: '鸿运寻珍',
    iconKey: 'eye',
    gx: 4.75,
    gy: -0.4,
    maxLevel: 5,
    baseCost: 520,
    costMult: 2.5,
    requires: ['time_crystal'],
    desc: '提高高稀有度传说宝物出现概率，并增加金脉矿块。',
    effectText: lv => `珍宝权重 +${lv * 30}% · 金脉 +${lv}`
  },

  // === Branch 3: Vault Economy (South) ===
  {
    id: 'vault_value',
    branch: 'vault',
    name: '华光宝台',
    iconKey: 'vault',
    gx: 0,
    gy: 1.35,
    maxLevel: 8,
    baseCost: 28,
    costMult: 1.85,
    requires: ['pick_power'],
    desc: '升级藏宝阁聚宝基座，所有陈列宝物的每秒收益全面上涨。',
    effectText: lv => `宝阁倍率 ×${(1 + lv * 0.45).toFixed(2)}`
  },
  {
    id: 'dig_gold',
    branch: 'vault',
    name: '点石成金',
    iconKey: 'coin',
    gx: -1.15,
    gy: 2.25,
    maxLevel: 6,
    baseCost: 55,
    costMult: 2.0,
    requires: ['vault_value'],
    desc: '击碎矿层与起出宝物时获得的即时金币大幅提升。',
    effectText: lv => `寻宝金币 ×${(1 + lv * 0.45).toFixed(2)}`
  },
  {
    id: 'star_mastery',
    branch: 'vault',
    name: '星芒淬宝',
    iconKey: 'star',
    gx: 1.15,
    gy: 2.25,
    maxLevel: 5,
    baseCost: 130,
    costMult: 2.35,
    requires: ['vault_value'],
    desc: '重复寻得同类宝物升星时，每颗星带来的收益增幅更高。',
    effectText: lv => `每星增幅 +${Math.round((0.6 + lv * 0.25) * 100)}%`
  },
  {
    id: 'vip_guests',
    branch: 'vault',
    name: '豪商鉴宝',
    iconKey: 'crown',
    gx: 0,
    gy: 3.25,
    maxLevel: 5,
    baseCost: 360,
    costMult: 2.6,
    requires: ['dig_gold', 'star_mastery'],
    desc: '吸引更多寻宝客与金袍豪商登阁赏宝，豪商挥金如土！',
    effectText: lv => `访客上限 +${lv * 2} · 豪商率 ${lv * 8}%`
  },

  // === Branch 4: Realm Portals (West) ===
  {
    id: 'realm_magma',
    branch: 'realms',
    name: '解锁：熔岩宝窟',
    iconKey: 'volcano',
    gx: -1.6,
    gy: 0,
    maxLevel: 1,
    baseCost: 280,
    costMult: 1,
    requires: ['pick_power'],
    desc: '打开炎龙熔地传送门，前往第二秘境「熔岩宝窟」寻获 4 件锻造奇珍。',
    effectText: lv => lv > 0 ? '已开启熔岩宝窟' : '开启第二秘境（收益 ×5）'
  },
  {
    id: 'realm_cove',
    branch: 'realms',
    name: '解锁：沧溟沉船湾',
    iconKey: 'anchor',
    gx: -3.05,
    gy: 0,
    maxLevel: 1,
    baseCost: 2600,
    costMult: 1,
    requires: ['realm_magma'],
    desc: '扬帆驶向失落礁湾，解锁第三秘境「沧溟沉船湾」与深海之泪。',
    effectText: lv => lv > 0 ? '已开启沧溟沉船湾' : '开启第三秘境（收益 ×25）'
  },
  {
    id: 'realm_astral',
    branch: 'realms',
    name: '解锁：星穹天藏',
    iconKey: 'planet',
    gx: -4.5,
    gy: 0,
    maxLevel: 1,
    baseCost: 24000,
    costMult: 1,
    requires: ['realm_cove'],
    desc: '飞升银河云海，解锁终极秘境「星穹天藏」与创世星核。',
    effectText: lv => lv > 0 ? '已开启星穹天藏' : '开启终极秘境（收益 ×120）'
  }
]

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]))

export function skillCost(skill, currentLevel) {
  if (currentLevel >= skill.maxLevel) return Infinity
  return Math.round(skill.baseCost * Math.pow(skill.costMult, currentLevel))
}

export function isSkillUnlocked(skill, levels) {
  if (!skill.requires.length) return true
  return skill.requires.every(reqId => (levels[reqId] || 0) > 0)
}
