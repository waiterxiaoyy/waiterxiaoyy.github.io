import { Hunt, bankHunt } from './core/hunt.js'
import { displayCard } from './ui/card.js'
let puzzle = true
import './style.css'
import { REALMS, ALL_TREASURES, RARITIES, REALM_BY_ID, TREASURE_BY_ID, treasureIncomeAt } from './data/realms.js'
import { SKILLS, SKILL_BY_ID, BRANCHES, skillCost, isSkillUnlocked } from './data/skills.js'
import { formatNum, formatRate, formatClock } from './core/format.js'
import {
  SAVE_KEY,
  createInitialState,
  computeStats,
  isRealmUnlocked,
  unlockedRealms,
  vaultRankTitle,
  addCoins,
  purchaseSkill,
  hasAffordableSkill,
  registerTreasure,
  calculateOfflineIncome,
  merchantGrantAmount,
  serializeState,
  deserializeState
} from './core/state.js'
import { DigSession } from './core/dig-engine.js'
import { VaultSim } from './core/vault-engine.js'
import { AdManager } from './sdk/ads.js'
import { SoundEngine } from './audio/sound.js'
import { SceneManager3D } from './render3d/scene-manager.js'
import { ICONS, renderStarsHtml } from './ui/icons.js'

const $ = id => document.getElementById(id)

// Inject bespoke SVG icons into all declarative placeholders
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-ico]').forEach(el => {
    const key = el.getAttribute('data-ico')
    if (ICONS[key]) el.innerHTML = ICONS[key]
  })
}

hydrateIcons()

// ==================== State & Core Services ====================
let state = deserializeState(localStorage.getItem(SAVE_KEY))
const sound = new SoundEngine(state.settings)
const vaultSim = new VaultSim()
const scene3d = new SceneManager3D($('scene-3d'), $('scene-overlay'))

let currentMode = 'title' // title | pit | vault | orrery
let session = null
let lastRunSummary = null
let activeModal = null
let offlinePending = null
let toastTimer = null
let saveAccum = 0
let lastHudSync = 0

function saveNow() {
  try {
    localStorage.setItem(SAVE_KEY, serializeState(state, Date.now()))
  } catch {
    // Ignore storage quota errors in sandboxed WebViews
  }
}

function showToast(msg, duration = 2100) {
  const el = $('toast')
  el.textContent = msg
  el.classList.remove('hidden')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.add('hidden'), duration)
}

// ==================== TapTap / Mock Rewarded Ad Presenter ====================
let adAbortFn = null
const ads = new AdManager({
  mockPresenter(cfg) {
    return new Promise(resolve => {
      $('ad-title').textContent = cfg.title
      $('ad-desc').textContent = cfg.desc
      $('ad-progress-bar').style.width = '0%'
      $('ad-countdown').textContent = '还剩 3 秒可领取奖励…'
      openModal('ad')

      const totalMs = 2600
      const start = performance.now()
      let settled = false
      const finish = ok => {
        if (settled) return
        settled = true
        clearInterval(timer)
        adAbortFn = null
        closeModal('ad')
        resolve(ok)
      }
      adAbortFn = () => finish(false)

      const timer = setInterval(() => {
        const elapsed = performance.now() - start
        const pct = Math.min(100, (elapsed / totalMs) * 100)
        $('ad-progress-bar').style.width = `${pct}%`
        const left = Math.max(0, Math.ceil((totalMs - elapsed) / 1000))
        $('ad-countdown').textContent = left > 0 ? `还剩 ${left} 秒可领取奖励…` : '奖励已就绪！'
        if (elapsed >= totalMs) finish(true)
      }, 60)
    })
  }
})

// ==================== Modal Helpers ====================
const MODAL_IDS = ['settlement', 'overtime', 'offline', 'realms', 'settings', 'ad']

function openModal(name) {
  activeModal = name
  $('modal-backdrop').classList.remove('hidden')
  for (const id of MODAL_IDS) {
    $(`modal-${id}`).classList.toggle('hidden', id !== name)
  }
}

function closeModal(name = null) {
  if (name && activeModal !== name) return
  activeModal = null
  $('modal-backdrop').classList.add('hidden')
  for (const id of MODAL_IDS) {
    $(`modal-${id}`).classList.add('hidden')
  }
}

// ==================== Session Management ====================
function getActiveRealm() {
  return REALM_BY_ID[state.activeRealmId] || REALMS[0]
}

function createFreshPitSession() {
  const realm = getActiveRealm()
  const stats = computeStats(state)
  const Mode = puzzle ? Hunt : DigSession
  session = new Mode(realm, stats, (ev, payload) => {
    scene3d.pit.handleDigEvent(ev, payload)
    sound.play(ev, payload)

    if (ev === 'start') {
      updateModeUI()
    } else if (ev === 'treasureFound') {
      if(session.hunt) return
      const reg = registerTreasure(state, payload.treasure.id)
      if (reg?.isNew) {
        showToast(`新寻得【${payload.rarity.name}·${payload.treasure.name}】，已入藏宝阁！`, 2400)
      } else if (reg?.upgraded) {
        showToast(`${payload.treasure.name} 升至 ${reg.stars} 星！`, 2200)
      }
      updateRealmRibbon()
      updateHudCounters()
      saveNow()
    } else if (ev === 'overtimePrompt') {
      openModal('overtime')
    } else if (ev === 'finish') {
      onDigFinished()
    }
  })

  scene3d.pit.bindSession(session)
  scene3d.applyBackdrop(realm)
  updateRealmRibbon()
  updateModeUI()
}

function onDigFinished() {
  if (!session) return
  if(session.hunt){bankHunt(state,session);updateRealmRibbon()}
  document.querySelector('#modal-settlement .plaque-crest').textContent=session.failed?'体力耗尽 · 紧急撤离':session.hunt?'安全撤离':'寻宝满载归来'
  const digCoins = session.runCoins
  const vaultCoins = Math.round(session.vaultEarnedDuringRun)
  addCoins(state, digCoins)
  state.runs += 1
  state.totalTilesCleared += session.tilesCleared
  saveNow()

  lastRunSummary = {
    realmName: session.realm.name,
    digCoins,
    vaultCoins,
    clearPct: Math.round(session.clearRatio * 100),
    found: session.foundTreasures.slice(),
    doubled: false
  }

  $('settle-realm-name').textContent = session.failed ? "金币减半 · 仅保留首件宝物" : lastRunSummary.realmName
  $('settle-dig-coins').textContent = `+${formatNum(digCoins)}`
  $('settle-vault-coins').textContent = `+${formatNum(vaultCoins)}`
  $('settle-clear').previousElementSibling.textContent=session.hunt?'星辉步限':'矿床清扫'
  $('settle-clear').textContent = session.hunt?session.moves+'/'+session.limit:`${lastRunSummary.clearPct}%`

  const strip = $('settle-treasures')
  if (!lastRunSummary.found.length) {
    strip.innerHTML = '<span class="treasure-chip-empty">本次没有带回宝物</span>'
  } else {
    strip.innerHTML = lastRunSummary.found
      .map(item => {
        const r = RARITIES[item.treasure.rarity] || RARITIES.common
        if(session.hunt)return `<button class="treasure-chip" data-photo="${item.treasure.id}">${item.foil?'星辉 · ':''}${item.treasure.name} ${item.quality}% · 留影</button>`
        return `<span class="treasure-chip"><span class="chip-tag" style="background:${r.color}">${r.name}</span>${item.treasure.name}</span>`
      })
      .join('')
  }

  const dblBtn = $('btn-settle-double')
  dblBtn.disabled = digCoins <= 0
  $('btn-settle-double-text').textContent = `观看激励视频 · 额外再领 +${formatNum(digCoins)}`

  updateHudCounters()
  updateModeUI()
  openModal('settlement')
}

// ==================== View Mode Switching ====================
function setMode(mode) {
  if (session && session.state === 'running' && mode !== 'pit') {
    showToast('寻宝进行中，结束后即可切换！')
    return
  }
  currentMode = mode
  const realm = getActiveRealm()
  scene3d.setMode(mode, realm)

  if (mode === 'vault') {
    scene3d.vault.syncState(state)
    scene3d.vault.selectTreasure(null)
    $('vault-inspect-card').classList.add('hidden')
  } else if (mode === 'orrery') {
    scene3d.orrery.syncState(state)
    renderSelectedSkillCard()
  } else if (mode === 'pit') {
    if (!session || session.state === 'finished' || session.realm.id !== realm.id) {
      createFreshPitSession()
    }
  }

  updateModeUI()
  updateHudCounters()
}

function updateModeUI() {
  const isTitle = currentMode === 'title'
  const isPit = currentMode === 'pit'
  const isVault = currentMode === 'vault'
  const isOrrery = currentMode === 'orrery'
  const isRunning = isPit && session && session.state === 'running'

  $('title-overlay').classList.toggle('hidden', !isTitle)
  $('hud-layer').classList.toggle('hidden', isTitle)

  $('hunt-panel').hidden=!(isRunning&&session.hunt)
  $('switch-game').hidden=!isPit
  $('switch-game').textContent=puzzle?'切换到限时挖矿':'切换到推理寻宝'
  document.body.classList.toggle('hunting',!$('hunt-panel').hidden)
  $('dig-run-hud').classList.toggle('hidden', !isRunning)
  $('dig-touch-hint').classList.toggle('hidden', !(isRunning && !session.hunt && session.elapsed < 2.2))

  $('bottom-zone').classList.toggle('hidden', isRunning)
  $('pit-goal-pill').classList.toggle('hidden', !isPit)
  $('realm-ribbon').classList.toggle('hidden', !isPit || isRunning)
  $('orrery-forge-card').classList.toggle('hidden', !isOrrery)
  $('vault-boost-rail').classList.toggle('hidden', !isVault)

  if (isPit && session) {
    const totalHidden = session.treasurePlacements.length
    $('pit-goal-pill').textContent = puzzle ? "双宝挑战 · 无伤双宝，最多多走 1 步得星辉" : `本层岩下暗藏 ${totalHidden} 件奇珍 · 按住矿块滑动破岩`
  }

  if (!isVault) {
    $('vault-inspect-card').classList.add('hidden')
  }

  // Context top banner for Vault / Orrery
  const banner = $('mode-banner')
  if (isVault) {
    const stats = computeStats(state)
    $('mode-banner-title').textContent = `${vaultRankTitle(stats.discoveredCount, stats.totalStars)} · ${stats.discoveredCount}/${ALL_TREASURES.length}`
    $('mode-banner-sub').textContent =
      stats.discoveredCount > 0
        ? '左右拖动环视 3D 宝阁 · 点击展台近距鉴宝'
        : '去秘境挖出奇珍将自动陈列于此，每秒为你持续生金'
    banner.classList.remove('hidden')
  } else if (isOrrery) {
    $('mode-banner-title').textContent = '宝具星盘'
    $('mode-banner-sub').textContent = '拖动星盘浏览 · 点击晶座淬炼升级'
    banner.classList.remove('hidden')
  } else {
    banner.classList.add('hidden')
  }

  // Update dock buttons cleanly for current mode
  $('btn-go-vault').classList.toggle('active', isVault)
  $('btn-go-orrery').classList.toggle('active', isOrrery)

  const primaryBtn = $('btn-primary-action')
  if (isPit) {
    primaryBtn.className = 'game-btn game-btn-primary'
    $('primary-action-ico').innerHTML = ICONS.pickaxe
    $('primary-action-label').textContent = puzzle ? '推理寻宝' : '限时挖矿'
  } else {
    primaryBtn.className = 'game-btn game-btn-emerald game-btn-primary'
    $('primary-action-ico').innerHTML = ICONS.compass
    $('primary-action-label').textContent = '返回秘境'
  }
}

function updateRealmRibbon() {
  const realm = getActiveRealm()
  const foundInRealm = realm.treasures.filter(t => (state.treasures[t.id]?.stars || 0) > 0).length
  $('realm-name').textContent = realm.name
  $('realm-progress').textContent = `奇珍 ${foundInRealm}/${realm.treasures.length}`
}

function updateHudCounters() {
  const stats = computeStats(state)
  $('hud-coins').textContent = formatNum(state.coins)
  $('hud-rate').textContent = `+${formatRate(stats.incomePerSec)}/秒`
  $('badge-vault-count').textContent = `${stats.discoveredCount}/${ALL_TREASURES.length}`
  $('badge-skill-dot').classList.toggle('hidden', !hasAffordableSkill(state))

  // 3x Rush top badge
  const rushChip = $('btn-rush-badge')
  if (stats.rushActive) {
    rushChip.classList.remove('hidden')
    $('hud-rush-text').textContent = `×3 ${formatClock(stats.rushRemainingSec)}`
  } else {
    rushChip.classList.add('hidden')
  }

  // Vault side boost tickets
  if (currentMode === 'vault') {
    const rushCd = ads.cooldownRemaining('vault_rush')
    const rushBtn = $('btn-ad-rush')
    rushBtn.disabled = stats.rushActive || rushCd > 0
    $('rush-btn-sub').textContent = stats.rushActive
      ? `生效中 ${formatClock(stats.rushRemainingSec)}`
      : rushCd > 0
        ? `冷却 ${formatClock(rushCd)}`
        : '3分钟收益翻三倍'

    const grantCd = ads.cooldownRemaining('merchant_grant')
    const grantBtn = $('btn-ad-grant')
    grantBtn.disabled = grantCd > 0
    $('grant-btn-sub').textContent = grantCd > 0 ? `冷却 ${formatClock(grantCd)}` : `+${formatNum(merchantGrantAmount(state))} 金币`
  }

  // Sound icon sync
  $('btn-sound').querySelector('.btn-ico').innerHTML = state.settings.sound ? ICONS.soundOn : ICONS.soundOff

  // Keep Orrery forge card affordability synced as passive gold ticks in!
  if (currentMode === 'orrery') {
    scene3d.orrery.syncState(state)
    renderSelectedSkillCard()
  }
}

function renderSelectedSkillCard() {
  const skill = SKILL_BY_ID[scene3d.orrery.selectedId] || SKILLS[0]
  const branch = BRANCHES[skill.branch] || BRANCHES.pick
  const lv = state.skills[skill.id] || 0
  const maxed = lv >= skill.maxLevel
  const unlocked = isSkillUnlocked(skill, state.skills)
  const cost = skillCost(skill, lv)

  const tag = $('skill-branch-tag')
  tag.textContent = branch.name
  tag.style.background = branch.color
  $('skill-name').textContent = skill.name
  $('skill-level').textContent = `Lv.${lv} / ${skill.maxLevel}`
  $('skill-desc').textContent = skill.desc
  $('skill-effect').textContent = skill.effectText(lv)

  const buyBtn = $('btn-buy-skill')
  const buyText = $('btn-buy-skill-text')
  if (maxed) {
    buyBtn.disabled = true
    buyText.textContent = '已满级'
  } else if (!unlocked) {
    const reqNames = skill.requires.map(id => SKILL_BY_ID[id]?.name || id).join('、')
    buyBtn.disabled = true
    buyText.textContent = `需前置`
    $('skill-effect').textContent = `前置条件：先开启「${reqNames}」`
  } else {
    buyBtn.disabled = state.coins < cost
    buyText.textContent = formatNum(cost)
  }
}

function openVaultInspect(treasureId) {
  const treasure = TREASURE_BY_ID[treasureId]
  if (!treasure) return
  const rarity = RARITIES[treasure.rarity] || RARITIES.common
  const owned = state.treasures[treasureId]
  const stats = computeStats(state)

  $('photo').hidden=!owned
  $('photo').onclick=()=>displayCard(scene3d,treasure,owned)
  scene3d.vault.selectTreasure(treasureId)
  const seal = $('inspect-rarity')
  seal.textContent = rarity.name
  seal.style.background = rarity.color

  if (owned && owned.stars > 0) {
    $('inspect-name').textContent = (owned.foil?'星辉 · ':'')+treasure.name
    $('inspect-stars').innerHTML = renderStarsHtml(owned.stars)
    $('inspect-lore').textContent = treasure.lore
    const rate = treasureIncomeAt(treasure, owned.stars, stats.vaultMult, stats.starBonusPerStar)
    $('inspect-rate').textContent = `宝阁聚宝 +${formatRate(rate)}/秒`
    $('inspect-count').textContent = `累计寻获 ${owned.count} 件 · ${treasure.realmName}`
  } else {
    $('inspect-name').textContent = '未发现的奇珍'
    $('inspect-stars').innerHTML = renderStarsHtml(0)
    $('inspect-lore').textContent = `传闻此宝深埋于「${treasure.realmName}」的岩层之下，待你挥镐掘出！`
    $('inspect-rate').textContent = `所属秘境：${treasure.realmName}`
    $('inspect-count').textContent = '尚未收录'
  }
  $('vault-inspect-card').classList.remove('hidden')
}

function renderRealmsModal() {
  const list = $('realms-list')
  list.innerHTML = REALMS.map(r => {
    const unlocked = isRealmUnlocked(state, r)
    const active = r.id === state.activeRealmId
    const found = r.treasures.filter(t => (state.treasures[t.id]?.stars || 0) > 0).length
    const tag = unlocked
      ? active
        ? `当前 · ${found}/${r.treasures.length}`
        : `奇珍 ${found}/${r.treasures.length}`
      : `${ICONS.lock} 宝具星盘解锁`
    return `
      <button class="realm-item ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-realm-id="${r.id}">
        <div class="realm-item-info">
          <strong>${r.name}</strong>
          <span>${r.subtitle}</span>
        </div>
        <span class="realm-item-tag">${tag}</span>
      </button>
    `
  }).join('')

  list.querySelectorAll('.realm-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-realm-id')
      const realm = REALM_BY_ID[id]
      if (!realm) return
      if (!isRealmUnlocked(state, realm)) {
        sound.play('error')
        closeModal('realms')
        setMode('orrery')
        if (realm.unlockSkill) {
          scene3d.orrery.selectSkill(realm.unlockSkill, true)
          renderSelectedSkillCard()
        }
        showToast(`在宝具星盘中解锁「${realm.name}」`)
        return
      }
      sound.play('uiTap')
      state.activeRealmId = realm.id
      saveNow()
      closeModal('realms')
      createFreshPitSession()
    })
  })
}

function cycleRealm(dir) {
  const list = unlockedRealms(state)
  if (list.length <= 1) {
    sound.play('uiTap')
    renderRealmsModal()
    openModal('realms')
    return
  }
  const idx = list.findIndex(r => r.id === state.activeRealmId)
  const next = list[(idx + dir + list.length) % list.length]
  state.activeRealmId = next.id
  sound.play('uiTap')
  saveNow()
  createFreshPitSession()
}

// ==================== 3D Canvas Unified Pointer Handling ====================
const canvas3d = $('scene-3d')
let pointerDown = false
let pointerStartX = 0
let pointerStartY = 0
let lastPointerX = 0
let lastPointerY = 0
let pointerDragged = false

canvas3d.addEventListener('pointerdown', e => {
  if (activeModal || currentMode === 'title') return
  sound.unlock()
  pointerDown = true
  pointerDragged = false
  pointerStartX = lastPointerX = e.clientX
  pointerStartY = lastPointerY = e.clientY
  try {
    canvas3d.setPointerCapture(e.pointerId)
  } catch {
    // Synthetic pointer events in tests may not support capture
  }

  if (currentMode === 'pit' && session && (session.state === 'ready' || session.state === 'running')) {
    const ray = scene3d.raycastFromClient(e.clientX, e.clientY)
    const hit = scene3d.pit.pickGridFromRay(ray)
    if (hit) {
      if(session.hunt){
        if(session.state==='ready')session.start()
        else session.act(session.cellAt(Math.floor(hit.gx),Math.floor(hit.gy)))
      }else session.setPointer(true, hit.gx, hit.gy)
    }
  }
})

canvas3d.addEventListener('pointermove', e => {
  if (!pointerDown || activeModal) return
  const dx = e.clientX - lastPointerX
  const dy = e.clientY - lastPointerY
  if (Math.hypot(e.clientX - pointerStartX, e.clientY - pointerStartY) > 7) {
    pointerDragged = true
  }
  lastPointerX = e.clientX
  lastPointerY = e.clientY

  if (currentMode === 'pit' && session && session.state === 'running') {
    const ray = scene3d.raycastFromClient(e.clientX, e.clientY)
    const hit = scene3d.pit.pickGridFromRay(ray)
    if (hit && !session.hunt) session.setPointer(true, hit.gx, hit.gy)
  } else if (currentMode === 'vault' && pointerDragged) {
    scene3d.vault.dragOrbit(dx)
    $('vault-inspect-card').classList.add('hidden')
  } else if (currentMode === 'orrery' && pointerDragged) {
    scene3d.orrery.dragPan(dx, dy)
  }
})

const endPointer = e => {
  if (!pointerDown) return
  pointerDown = false
  if (session) session.setPointer(false)

  // Clean tap handling for 3D picking in Vault & Orrery
  if (!pointerDragged && !activeModal) {
    const ray = scene3d.raycastFromClient(e.clientX, e.clientY)
    if (currentMode === 'vault') {
      const tid = scene3d.vault.pickPedestal(ray)
      if (tid) {
        sound.play('uiTap')
        openVaultInspect(tid)
      } else {
        scene3d.vault.selectTreasure(null)
        $('vault-inspect-card').classList.add('hidden')
      }
    } else if (currentMode === 'orrery') {
      const sid = scene3d.orrery.pickNode(ray)
      if (sid) {
        sound.play('uiTap')
        scene3d.orrery.selectSkill(sid, false)
        renderSelectedSkillCard()
      }
    }
  }
}

canvas3d.addEventListener('pointerup', endPointer)
canvas3d.addEventListener('pointercancel', endPointer)

// ==================== UI Button Wiring ====================
$('btn-enter-game').addEventListener('click', () => {
  sound.unlock()
  sound.play('upgrade')
  setMode('pit')
  // Present offline vault earnings if eligible
  const off = calculateOfflineIncome(state, Date.now())
  if (off.coins >= 5) {
    offlinePending = off
    const mins = Math.max(1, Math.round(off.elapsedSec / 60))
    $('offline-desc').textContent = `离开秘境约 ${mins} 分钟，藏宝阁持续聚宝为你积攒了：`
    $('offline-amount').textContent = `+${formatNum(off.coins)}`
    openModal('offline')
  }
})

$('btn-primary-action').addEventListener('click', () => {
  sound.unlock()
  if (currentMode === 'pit') {
    if (!session || session.state === 'finished') {
      createFreshPitSession()
    }
    session.start()
    sound.play('uiTap')
    updateModeUI()
  } else {
    sound.play('uiTap')
    setMode('pit')
  }
})

$('btn-go-vault').addEventListener('click', () => {
  sound.unlock()
  sound.play('uiTap')
  setMode(currentMode === 'vault' ? 'pit' : 'vault')
})

$('btn-go-orrery').addEventListener('click', () => {
  sound.unlock()
  sound.play('uiTap')
  setMode(currentMode === 'orrery' ? 'pit' : 'orrery')
})

$('btn-realm-prev').addEventListener('click', () => cycleRealm(-1))
$('btn-realm-next').addEventListener('click', () => cycleRealm(1))
$('btn-realm-open').addEventListener('click', () => {
  sound.play('uiTap')
  renderRealmsModal()
  openModal('realms')
})
$('btn-realms-close').addEventListener('click', () => closeModal('realms'))

$('btn-close-inspect').addEventListener('click', () => {
  scene3d.vault.selectTreasure(null)
  $('vault-inspect-card').classList.add('hidden')
})

$('btn-buy-skill').addEventListener('click', () => {
  sound.unlock()
  const skillId = scene3d.orrery.selectedId
  const res = purchaseSkill(state, skillId)
  if (!res.ok) {
    sound.play('error')
    return
  }
  sound.play('upgrade')
  scene3d.orrery.burstUpgrade(skillId)
  scene3d.orrery.syncState(state)
  renderSelectedSkillCard()
  updateHudCounters()
  saveNow()

  // Notify if a new realm just opened!
  const unlockedRealm = REALMS.find(r => r.unlockSkill === skillId)
  if (unlockedRealm) {
    state.activeRealmId = unlockedRealm.id
    saveNow()
    showToast(`已开启新秘境【${unlockedRealm.name}】！`, 2600)
  } else {
    showToast(`${res.skill.name} 升至 Lv.${res.level}`)
  }
})

// Settlement modal buttons
$('btn-settle-double').addEventListener('click', async () => {
  if (!lastRunSummary || lastRunSummary.doubled || lastRunSummary.digCoins <= 0) return
  const res = await ads.showRewarded('double_reward')
  if (res.rewarded) {
    lastRunSummary.doubled = true
    state.adCounts.double_reward = (state.adCounts.double_reward || 0) + 1
    addCoins(state, lastRunSummary.digCoins)
    sound.play('upgrade')
    saveNow()
    $('btn-settle-double').disabled = true
    $('btn-settle-double-text').textContent = '已双倍领取！'
    $('settle-dig-coins').textContent = `+${formatNum(lastRunSummary.digCoins * 2)}`
    updateHudCounters()
    showToast(`额外获得 +${formatNum(lastRunSummary.digCoins)} 金币！`)
  }
})

$('btn-settle-again').addEventListener('click', () => {
  sound.play('uiTap')
  closeModal('settlement')
  createFreshPitSession()
  session.start()
  updateModeUI()
})

$('btn-settle-orrery').addEventListener('click', () => {
  sound.play('uiTap')
  closeModal('settlement')
  createFreshPitSession()
  setMode('orrery')
})

// Overtime rescue modal
$('btn-overtime-watch').addEventListener('click', async () => {
  const res = await ads.showRewarded('overtime_dig')
  if (res.rewarded && session) {
    state.adCounts.overtime_dig = (state.adCounts.overtime_dig || 0) + 1
    closeModal('overtime')
    session.grantOvertime(10)
    sound.play('timeBonus')
  } else if (session) {
    openModal('overtime')
  }
})

$('btn-overtime-skip').addEventListener('click', () => {
  closeModal('overtime')
  if (session) session.declineOvertime()
})

// Offline earnings modal
$('btn-offline-claim').addEventListener('click', () => {
  if (offlinePending) {
    addCoins(state, offlinePending.coins)
    showToast(`领取离线聚宝 +${formatNum(offlinePending.coins)} 金币`)
    offlinePending = null
    saveNow()
    updateHudCounters()
  }
  closeModal('offline')
})

$('btn-offline-double').addEventListener('click', async () => {
  if (!offlinePending) return
  const amt = offlinePending.coins
  const res = await ads.showRewarded('offline_double')
  if (res.rewarded) {
    state.adCounts.offline_double = (state.adCounts.offline_double || 0) + 1
    addCoins(state, amt * 2)
    sound.play('upgrade')
    showToast(`双倍领取 +${formatNum(amt * 2)} 金币！`)
    offlinePending = null
    saveNow()
    updateHudCounters()
    closeModal('offline')
  } else {
    openModal('offline')
  }
})

// Vault rewarded boost tickets
$('btn-ad-rush').addEventListener('click', async () => {
  const res = await ads.showRewarded('vault_rush')
  if (res.rewarded) {
    state.adCounts.vault_rush = (state.adCounts.vault_rush || 0) + 1
    state.rushUntil = Date.now() + 180_000
    sound.play('perfectClear')
    saveNow()
    updateHudCounters()
    showToast('财神巡阁开启！3 分钟宝阁收益 ×3')
  }
})

$('btn-ad-grant').addEventListener('click', async () => {
  const grant = merchantGrantAmount(state)
  const res = await ads.showRewarded('merchant_grant')
  if (res.rewarded) {
    state.adCounts.merchant_grant = (state.adCounts.merchant_grant || 0) + 1
    addCoins(state, grant)
    sound.play('upgrade')
    saveNow()
    updateHudCounters()
    showToast(`获得商行赞助 +${formatNum(grant)} 金币！`)
  }
})

$('btn-ad-cancel').addEventListener('click', () => {
  if (adAbortFn) adAbortFn()
})

// Sound & Settings
$('btn-sound').addEventListener('click', () => {
  sound.unlock()
  state.settings.sound = !state.settings.sound
  sound.syncVolume()
  $('opt-sound').checked = state.settings.sound
  saveNow()
  updateHudCounters()
})

$('btn-settings').addEventListener('click', () => {
  sound.play('uiTap')
  $('opt-sound').checked = state.settings.sound
  $('opt-bgm').checked = state.settings.bgm
  $('opt-shake').checked = state.settings.shake
  $('ad-provider-note').textContent = `激励视频通道：${ads.provider === 'mock-web' ? 'Web 演示模式（上架 TapTap 自动切换 TapADN）' : ads.provider}`
  openModal('settings')
})

$('btn-settings-close').addEventListener('click', () => closeModal('settings'))

$('opt-sound').addEventListener('change', e => {
  state.settings.sound = e.target.checked
  sound.syncVolume()
  saveNow()
  updateHudCounters()
})

$('opt-bgm').addEventListener('change', e => {
  state.settings.bgm = e.target.checked
  sound.syncVolume()
  saveNow()
})

$('opt-shake').addEventListener('change', e => {
  state.settings.shake = e.target.checked
  saveNow()
})

$('btn-reset-save').addEventListener('click', () => {
  if (!confirm('确定要清空所有寻宝进度并重新开始吗？')) return
  state = createInitialState(Date.now())
  sound.settings = state.settings
  sound.syncVolume()
  saveNow()
  closeModal('settings')
  createFreshPitSession()
  setMode('pit')
  showToast('已重置存档，重新启程寻宝！')
})

// ==================== Boot & Main 60fps Loop ====================
window.addEventListener('resize', () => scene3d.resize())
window.addEventListener('beforeunload', saveNow)

// Show returning progress note on Title screen if player already played
if (state.runs > 0 || Object.keys(state.treasures).length > 0) {
  const stats = computeStats(state)
  const note = $('title-continue-note')
  note.textContent = `继续寻宝 · 已藏奇珍 ${stats.discoveredCount}/${ALL_TREASURES.length} · ${formatNum(state.coins)} 金币`
  note.classList.remove('hidden')
}

createFreshPitSession()
scene3d.setMode('title', getActiveRealm())
updateHudCounters()

let prevTime = performance.now()
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000))
  prevTime = now

  // Passive Vault gold accrual ticks smoothly everywhere (except during title)
  const stats = computeStats(state, Date.now())
  if (currentMode !== 'title' && stats.incomePerSec > 0) {
    const earned = stats.incomePerSec * dt
    addCoins(state, earned)
    if (session && session.state === 'running') {
      session.vaultEarnedDuringRun += earned
    }
  }

  // Step active simulations
  if (session) {
    session.tick(dt)
    if (currentMode === 'pit' && session.state === 'running') {
      const tEl = $('hud-timer')
      if(session.hunt){
        renderHunt(session)
      }
      tEl.textContent = session.hunt?'体力 '+session.energy:`${session.timeLeft.toFixed(1)}秒`
      $('dig-timer-badge').classList.toggle('urgent', (session.hunt?session.energy:session.timeLeft) <= 4)
      $('hud-run-coins').textContent = `+${formatNum(session.runCoins)}`
      $('hud-run-found').textContent = `${session.foundTreasures.length}/${session.treasurePlacements.length} 宝`
      const comboPill = $('hud-combo-pill')
      if (!session.hunt && session.combo >= 2) {
        comboPill.textContent = `连击 ×${session.combo}`
        comboPill.classList.remove('hidden')
      } else {
        comboPill.classList.add('hidden')
      }
      if (session.elapsed >= 2.2) {
        $('dig-touch-hint').classList.add('hidden')
      }
    }
  }

  if (currentMode === 'vault') {
    vaultSim.tick(dt, state, stats)
  }

  // Render unified 3D world + projected world overlay
  scene3d.update(dt, {
    session,
    vaultSim,
    state,
    shakeEnabled: state.settings.shake
  })

  // Refresh DOM HUD counters at ~6Hz for smooth zero-jank UI
  if (now - lastHudSync > 160) {
    lastHudSync = now
    updateHudCounters()
  }

  saveAccum += dt
  if (saveAccum >= 6) {
    saveAccum = 0
    saveNow()
  }

  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)

$('switch-game').onclick=()=>{puzzle=!puzzle;createFreshPitSession()}
$('rules').onclick=()=>$('manual').showModal()
$('leave').onclick=()=>session.exit()
for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{
  session.tool=b.dataset.tool
  session.note={pick:'浅岩 −1 · 厚岩 −3 · 不伤宝物',hammer:'破岩 −1 · 击中宝物损伤 30%',scan:'点一格查看宝距与陷阱，不破岩'}[session.tool]
}
$('settle-treasures').onclick=e=>{
  const id=e.target.dataset.photo
  if(id)displayCard(scene3d,TREASURE_BY_ID[id],state.treasures[id])
}

let previousHunt = null
let previousView = ''
function renderHunt(run) {
  const p = run.target
  const view = [run.moves, run.tool, run.note].join('/')
  if (run === previousHunt && view === previousView) return
  previousHunt = run
  previousView = view
  $('target').textContent = p ? p.treasure.name : '双宝集齐'
  $('condition').textContent = p ? p.quality + '%' : '可撤离'
  $('footprint').style.gridTemplateColumns = 'repeat(' + (p?.w || 1) + ', 8px)'
  $('footprint').innerHTML = '<b></b>'.repeat(p?.cells.length || 0)
  $('footprint').setAttribute('aria-label', p ? p.w+'列'+p.h+'行' : '')
  $('par').textContent = '✦ ' + run.moves + '/' + run.limit
  $('par').classList.toggle('missed', run.moves > run.limit || run.traps > 0 || run.treasurePlacements.some(t => t.quality < 100))
  $('feedback').textContent = run.moves === 0 && run.tool === 'pick' ? '金数看宝距，红数看邻近陷阱' : run.note
  $('feedback').getAnimations().forEach(a=>a.cancel())
  $('feedback').animate([{opacity:1},{opacity:1,offset:.83},{opacity:0}],{duration:run.moves ? 2600 : 5500,fill:'forwards'})
  for (const b of document.querySelectorAll('[data-tool]')) {
    b.setAttribute('aria-pressed',String(run.tool === b.dataset.tool && !!p))
    b.disabled = !p
  }
  $('leave').classList.toggle('ready', !p)
}
