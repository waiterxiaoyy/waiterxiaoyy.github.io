// TapTap 小游戏 / TapADN (Dirichlet) 激励视频广告适配层
// 上线到 TapTap 小游戏时，只需在下方填入后台申请的真实 adUnitId 即可无缝切换。

export const AD_PLACEMENTS = {
  double_reward: {
    id: 'double_reward',
    title: '寻宝收益翻倍',
    desc: '观看激励视频，本局寻宝金币立即 ×2',
    adUnitId: 'TAP_REWARD_DOUBLE_REWARD',
    cooldownSec: 0
  },
  overtime_dig: {
    id: 'overtime_dig',
    title: '秘境延时 +10秒',
    desc: '岩下宝物近在咫尺，观看激励视频延长寻宝倒计时',
    adUnitId: 'TAP_REWARD_OVERTIME_DIG',
    cooldownSec: 0
  },
  vault_rush: {
    id: 'vault_rush',
    title: '财神巡阁（收益 ×3）',
    desc: '观看激励视频，未来 3 分钟藏宝阁宾客云集、宝阁收益 ×3',
    adUnitId: 'TAP_REWARD_VAULT_RUSH',
    cooldownSec: 180
  },
  merchant_grant: {
    id: 'merchant_grant',
    title: '商行寻宝赞助',
    desc: '观看激励视频，立即领取一笔丰厚的商行寻宝金币',
    adUnitId: 'TAP_REWARD_MERCHANT_GRANT',
    cooldownSec: 180
  },
  offline_double: {
    id: 'offline_double',
    title: '离线宝阁翻倍',
    desc: '观看激励视频，双倍领取离线期间的藏宝阁聚宝收入',
    adUnitId: 'TAP_REWARD_OFFLINE_DOUBLE',
    cooldownSec: 0
  }
}

export class AdManager {
  constructor({ mockPresenter = null, now = () => Date.now(), host = globalThis } = {}) {
    this.mockPresenter = mockPresenter
    this.now = now
    this.host = host
    this.lastCompletedAt = {}
    this.inFlight = false
    this.provider = this._detectProvider()
  }

  _detectProvider() {
    const h = this.host
    if (h?.tap && typeof h.tap.createRewardedVideoAd === 'function') return 'taptap-minigame'
    if (h?.TapADN && typeof h.TapADN.showRewardedVideo === 'function') return 'tapadn-bridge'
    if (h?.wx && typeof h.wx.createRewardedVideoAd === 'function') return 'wechat-minigame'
    if (h?.tt && typeof h.tt.createRewardedVideoAd === 'function') return 'douyin-minigame'
    return 'mock-web'
  }

  cooldownRemaining(placementId) {
    const cfg = AD_PLACEMENTS[placementId]
    if (!cfg || !cfg.cooldownSec) return 0
    const last = this.lastCompletedAt[placementId]
    if (!last) return 0
    const elapsed = (this.now() - last) / 1000
    return Math.max(0, Math.ceil(cfg.cooldownSec - elapsed))
  }

  canShow(placementId) {
    return !!AD_PLACEMENTS[placementId] && !this.inFlight && this.cooldownRemaining(placementId) <= 0
  }

  async showRewarded(placementId) {
    const cfg = AD_PLACEMENTS[placementId]
    if (!cfg) return { rewarded: false, reason: 'invalid_placement' }
    if (this.inFlight) return { rewarded: false, reason: 'busy' }
    const wait = this.cooldownRemaining(placementId)
    if (wait > 0) return { rewarded: false, reason: 'cooldown', wait }

    this.inFlight = true
    try {
      let result
      if (this.provider === 'taptap-minigame') {
        result = await this._showMiniGameAd(this.host.tap, cfg)
      } else if (this.provider === 'wechat-minigame') {
        result = await this._showMiniGameAd(this.host.wx, cfg)
      } else if (this.provider === 'douyin-minigame') {
        result = await this._showMiniGameAd(this.host.tt, cfg)
      } else if (this.provider === 'tapadn-bridge') {
        const ok = await this.host.TapADN.showRewardedVideo(cfg.adUnitId)
        result = { rewarded: !!ok, provider: this.provider }
      } else if (this.mockPresenter) {
        const ok = await this.mockPresenter(cfg)
        result = { rewarded: !!ok, provider: 'mock-web' }
      } else {
        result = { rewarded: true, provider: 'mock-headless' }
      }

      if (result.rewarded) {
        this.lastCompletedAt[placementId] = this.now()
      }
      return result
    } catch (error) {
      return { rewarded: false, reason: 'sdk_error', error: String(error?.message || error) }
    } finally {
      this.inFlight = false
    }
  }

  _showMiniGameAd(api, cfg) {
    return new Promise((resolve, reject) => {
      const ad = api.createRewardedVideoAd({ adUnitId: cfg.adUnitId })
      const cleanup = () => {
        ad.offClose?.(onClose)
        ad.offError?.(onError)
      }
      const onClose = res => {
        cleanup()
        const completed = !res || res.isEnded !== false
        resolve({ rewarded: completed, provider: this.provider })
      }
      const onError = err => {
        cleanup()
        reject(err)
      }
      ad.onClose(onClose)
      ad.onError(onError)
      ad.show().catch(() => ad.load().then(() => ad.show()).catch(onError))
    })
  }
}
