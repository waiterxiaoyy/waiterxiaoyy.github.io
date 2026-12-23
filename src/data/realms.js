export const RARITIES = {
  common: { id: 'common', name: '普通', color: '#6fd8b8', glow: 0x5ee0b8, mult: 1 },
  fine: { id: 'fine', name: '精良', color: '#58b8ff', glow: 0x4db5ff, mult: 2.2 },
  rare: { id: 'rare', name: '珍稀', color: '#c484ff', glow: 0xc07dff, mult: 5 },
  epic: { id: 'epic', name: '史诗', color: '#ffa945', glow: 0xffa63d, mult: 12 },
  mythic: { id: 'mythic', name: '传说', color: '#ff5d6c', glow: 0xff5468, mult: 28 }
}

export const REALMS = [
  {
    id: 'emerald_vale',
    index: 0,
    name: '翡翠秘谷',
    subtitle: '微光林境 · 浅层矿床',
    desc: '阳光透过林冠洒在苔藓浮岛上，松软矿层下沉睡着精灵遗落的翠玉奇珍。',
    unlockSkill: null,
    palette: {
      skyTop: '#244b57',
      skyBottom: '#69a293',
      fog: 0x356468,
      ambient: 0xfff0d4,
      sun: 0xffe8b5,
      rimLight: 0x62f2c8,
      islandRock: 0x4b5c4d,
      islandRim: 0x769e68,
      bedrock: 0x26322b,
      strata: ['#a88055', '#87603c', '#634630', '#463326'],
      accent: '#f5c452',
      vein: '#5ef2c2',
      particle: 0xdff7b2
    },
    baseHp: 2.2,
    layerStep: 1.55,
    baseCoinPerTile: 3,
    treasureBonusCoin: 28,
    minTreasures: 3,
    maxTreasures: 4,
    treasures: [
      {
        id: 'star_coin',
        name: '秘境星币',
        rarity: 'common',
        w: 1,
        h: 1,
        baseIncome: 1.6,
        lore: '浮雕星芒纹路的纯金古币，轻敲时会发出清脆风铃般的回响。'
      },
      {
        id: 'emerald_chalice',
        name: '翠玉圣杯',
        rarity: 'common',
        w: 1,
        h: 2,
        baseIncome: 2.2,
        lore: '整块林谷翡翠雕琢而成的金柄圣杯，杯底凝着永不干涸的晨露微光。'
      },
      {
        id: 'elven_flute',
        name: '精灵金笛',
        rarity: 'fine',
        w: 2,
        h: 1,
        baseIncome: 4.8,
        lore: '秘银缠绕金叶纹的长笛，相传吹响时能引来林中萤火共舞。'
      },
      {
        id: 'forest_heart',
        name: '森林之心',
        rarity: 'rare',
        w: 2,
        h: 2,
        baseIncome: 12.5,
        lore: '金枝环抱的八面体翠钻，蕴藏整片翡翠秘谷的生机灵光。'
      }
    ]
  },
  {
    id: 'magma_vault',
    index: 1,
    name: '熔岩宝窟',
    subtitle: '炎龙熔地 · 玄武岩脉',
    desc: '炽热火脉在黑曜石裂谷间流淌，坚硬熔岩层中封存着锻造秘宝。',
    unlockSkill: 'realm_magma',
    palette: {
      skyTop: '#241219',
      skyBottom: '#783424',
      fog: 0x3b1a18,
      ambient: 0xffc8a8,
      sun: 0xff9b54,
      rimLight: 0xff5a2c,
      islandRock: 0x312628,
      islandRim: 0x6b3226,
      bedrock: 0x241414,
      strata: ['#7c5144', '#603b34', '#462a28', '#301c1e'],
      accent: '#ff9642',
      vein: '#ffd65c',
      particle: 0xff7b38
    },
    baseHp: 11,
    layerStep: 1.72,
    baseCoinPerTile: 16,
    treasureBonusCoin: 150,
    minTreasures: 3,
    maxTreasures: 5,
    treasures: [
      {
        id: 'obsidian_crest',
        name: '曜石徽章',
        rarity: 'common',
        w: 1,
        h: 1,
        baseIncome: 9,
        lore: '火山琉璃与赤金镶嵌的菱形纹章，触手温热，内蕴点点火星。'
      },
      {
        id: 'dragon_aegis',
        name: '炎龙鳞盾',
        rarity: 'fine',
        w: 1,
        h: 2,
        baseIncome: 24,
        lore: '层叠金鳞铸成的流光圆盾，中心镶嵌着永不熄灭的熔火宝石。'
      },
      {
        id: 'molten_crown',
        name: '熔火王冠',
        rarity: 'rare',
        w: 2,
        h: 2,
        baseIncome: 62,
        lore: '赤金锻就的七尖王冠，三颗鸽血红宝石在光线下宛如跃动火舌。'
      },
      {
        id: 'phoenix_lantern',
        name: '凤凰灵灯',
        rarity: 'epic',
        w: 2,
        h: 2,
        baseIncome: 160,
        lore: '镂空赤金灯笼中悬浮着一缕不灭金焰，照亮整座藏宝阁。'
      }
    ]
  },
  {
    id: 'sunken_cove',
    index: 2,
    name: '沧溟沉船湾',
    subtitle: '幽海潮汐 · 珊瑚岩层',
    desc: '澄澈礁湾掩埋着传奇远航商队的失落宝匣，潮汐之下珠光闪烁。',
    unlockSkill: 'realm_cove',
    palette: {
      skyTop: '#10354d',
      skyBottom: '#2d7a8f',
      fog: 0x164a5e,
      ambient: 0xc2f2ff,
      sun: 0xfff0c4,
      rimLight: 0x45e8ff,
      islandRock: 0x2b4d5c,
      islandRim: 0x4a828c,
      bedrock: 0x132b38,
      strata: ['#4e828f', '#3a6675', '#294d5c', '#1c3745'],
      accent: '#5ce4ff',
      vein: '#ffe066',
      particle: 0x8ef2ff
    },
    baseHp: 46,
    layerStep: 1.8,
    baseCoinPerTile: 78,
    treasureBonusCoin: 740,
    minTreasures: 4,
    maxTreasures: 5,
    treasures: [
      {
        id: 'coral_compass',
        name: '珊瑚罗盘',
        rarity: 'fine',
        w: 2,
        h: 1,
        baseIncome: 80,
        lore: '赤红珊瑚环饰的黄金航海仪，指针总能稳稳指向宝藏密布之海。'
      },
      {
        id: 'gilded_anchor',
        name: '黄金锚徽',
        rarity: 'rare',
        w: 2,
        h: 2,
        baseIncome: 220,
        lore: '失落旗舰船首的纯金雕锚，缠绕珍珠锁链，象征无尽海运财源。'
      },
      {
        id: 'siren_harp',
        name: '鲛人竖琴',
        rarity: 'epic',
        w: 2,
        h: 1,
        baseIncome: 580,
        lore: '贝母与流金弯弧制成的微型竖琴，海风拂过便奏出空灵乐章。'
      },
      {
        id: 'abyssal_tear',
        name: '深海之泪',
        rarity: 'mythic',
        w: 2,
        h: 2,
        baseIncome: 1500,
        lore: '深渊凝结的湛蓝巨钻，内部似有微型潮汐缓缓流转。'
      }
    ]
  },
  {
    id: 'astral_sanctum',
    index: 3,
    name: '星穹天藏',
    subtitle: '天宇浮岛 · 星辉晶矿',
    desc: '悬浮于银河云海之上的璀璨宝岛，蕴藏诸界罕见的传说星辰秘宝。',
    unlockSkill: 'realm_astral',
    palette: {
      skyTop: '#161436',
      skyBottom: '#433170',
      fog: 0x261d4a,
      ambient: 0xd9d2ff,
      sun: 0xffdf99,
      rimLight: 0xb788ff,
      islandRock: 0x352e59,
      islandRim: 0x6c59a3,
      bedrock: 0x1a1533,
      strata: ['#6c5ca3', '#524485', '#3c3168', '#29214d'],
      accent: '#d6a4ff',
      vein: '#ffdf6b',
      particle: 0xe6d4ff
    },
    baseHp: 195,
    layerStep: 1.9,
    baseCoinPerTile: 360,
    treasureBonusCoin: 3500,
    minTreasures: 4,
    maxTreasures: 6,
    treasures: [
      {
        id: 'astral_astrolabe',
        name: '星轨仪',
        rarity: 'rare',
        w: 1,
        h: 2,
        baseIncome: 720,
        lore: '三层嵌套旋转的纯金星环，中心浮着一颗自带光晕的紫晶恒星。'
      },
      {
        id: 'lunar_grimoire',
        name: '月光魔典',
        rarity: 'epic',
        w: 2,
        h: 2,
        baseIncome: 2050,
        lore: '秘银包角的悬浮星辰典籍，书页间不断逸散柔和月华微尘。'
      },
      {
        id: 'solar_blade',
        name: '太阳圣剑',
        rarity: 'epic',
        w: 2,
        h: 2,
        baseIncome: 3950,
        lore: '金阳水晶锻造的礼仪长剑，剑格如双翼舒展，璀璨耀目。'
      },
      {
        id: 'genesis_core',
        name: '创世星核',
        rarity: 'mythic',
        w: 2,
        h: 2,
        baseIncome: 9500,
        lore: '十二面星钻与旋转金环交织的至高奇珍，藏宝阁镇阁之宝。'
      }
    ]
  }
]

export const ALL_TREASURES = REALMS.flatMap(realm =>
  realm.treasures.map(treasure => ({
    ...treasure,
    realmId: realm.id,
    realmName: realm.name
  }))
)

export const TREASURE_BY_ID = Object.fromEntries(ALL_TREASURES.map(t => [t.id, t]))
export const REALM_BY_ID = Object.fromEntries(REALMS.map(r => [r.id, r]))

export function treasureIncomeAt(treasure, stars, vaultMult = 1, starBonusPerStar = 0.6) {
  if (!treasure || stars <= 0) return 0
  const starFactor = 1 + (stars - 1) * starBonusPerStar
  return treasure.baseIncome * starFactor * vaultMult
}
