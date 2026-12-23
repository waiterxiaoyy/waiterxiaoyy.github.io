import * as THREE from 'three'
import { createStudioEnvMap, createSkyBackdropTexture } from './textures.js'
import { PitScene3D } from './pit-scene.js'
import { VaultScene3D } from './vault-scene.js'
import { OrreryScene3D } from './orrery-scene.js'

export class SceneManager3D {
  constructor(webglCanvas, overlayCanvas) {
    this.webglCanvas = webglCanvas
    this.overlayCanvas = overlayCanvas
    this.overlayCtx = overlayCanvas.getContext('2d')

    this.renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene = new THREE.Scene()
    this.envMap = createStudioEnvMap(this.renderer)
    this.scene.environment = this.envMap

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.2, 80)
    this.camPos = new THREE.Vector3(0, 9.5, 9.2)
    this.camLook = new THREE.Vector3(0, 0.2, 0.2)
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camLook)

    this.pit = new PitScene3D()
    this.vault = new VaultScene3D()
    this.orrery = new OrreryScene3D()
    this.scene.add(this.pit.group, this.vault.group, this.orrery.group)

    this.raycaster = new THREE.Raycaster()
    this.ndc = new THREE.Vector2()

    this.mode = 'title' // title | pit | vault | orrery
    this.skyCache = new Map()
    this.time = 0
    this.width = 1
    this.height = 1
    this.dpr = 1

    this.resize()
  }

  _getSky(key, top, mid, bottom) {
    if (this.skyCache.has(key)) return this.skyCache.get(key)
    const tex = createSkyBackdropTexture(top, mid, bottom)
    this.skyCache.set(key, tex)
    return tex
  }

  applyBackdrop(realm) {
    if (this.mode === 'vault') {
      this.scene.background = this._getSky('vault', '#211613', '#3b2720', '#18100d')
      this.scene.fog = new THREE.FogExp2(0x241814, 0.022)
    } else if (this.mode === 'orrery') {
      this.scene.background = this._getSky('orrery', '#10152a', '#21294f', '#0d1020')
      this.scene.fog = new THREE.FogExp2(0x161b33, 0.02)
    } else {
      const p = realm.palette
      this.scene.background = this._getSky(`realm_${realm.id}`, p.skyTop, p.skyBottom, p.skyTop)
      this.scene.fog = new THREE.FogExp2(p.fog, 0.018)
    }
  }

  setMode(mode, realm) {
    this.mode = mode
    this.pit.group.visible = mode === 'title' || mode === 'pit'
    this.vault.group.visible = mode === 'vault'
    this.orrery.group.visible = mode === 'orrery'
    if (realm) this.applyBackdrop(realm)
  }

  resize() {
    const w = Math.max(1, window.innerWidth)
    const h = Math.max(1, window.innerHeight)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.width = w
    this.height = h
    this.dpr = dpr

    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()

    this.overlayCanvas.width = Math.round(w * dpr)
    this.overlayCanvas.height = Math.round(h * dpr)
  }

  raycastFromClient(clientX, clientY) {
    const rect = this.webglCanvas.getBoundingClientRect()
    this.ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1
    this.ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    this.raycaster.setFromCamera(this.ndc, this.camera)
    return this.raycaster
  }

  projectToScreen(vec3) {
    const v = vec3.clone().project(this.camera)
    if (v.z > 1) return null
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height
    }
  }

  update(dt, { session, vaultSim, state, shakeEnabled = true } = {}) {
    this.time += dt
    const isPortrait = this.height > this.width
    const aspectScale = isPortrait ? Math.max(1.0, (this.height / this.width) * 0.68) : 0.92

    let desiredPos = new THREE.Vector3(0, 9, 9)
    let desiredLook = new THREE.Vector3(0, 0.2, 0)

    if (this.mode === 'title') {
      this.pit.update(dt, { isTitle: true })
      const a = this.time * 0.22
      const r = 11.4 * aspectScale
      desiredPos.set(Math.sin(a) * r, 6.6 * aspectScale, Math.cos(a) * r)
      desiredLook.set(0, 0.55, 0)
    } else if (this.mode === 'pit') {
      this.pit.update(dt, { isTitle: false })
      const pitSpan = Math.max(this.pit.cols, this.pit.rows)
      const running = session?.state === 'running'
      const zoom = (pitSpan * 1.16 + (running ? 1.25 : 2.15)) * aspectScale
      desiredPos.set(0, zoom * 1.02, zoom * 0.72)
      desiredLook.set(0, 0.15, running ? 0.35 : 0.75)

      if(session?.hunt && running){
        const z=Math.max(11.8/this.camera.aspect,17)
        desiredPos.set(0,z,z*.38)
        desiredLook.set(0,0,.45)
      }
      if (shakeEnabled && session && session.shake > 0.01) {
        const s = session.shake * 0.26
        desiredPos.x += (Math.random() - 0.5) * s
        desiredPos.y += (Math.random() - 0.5) * s
      }
    } else if (this.mode === 'vault') {
      this.vault.update(dt, vaultSim)
      const tgt = this.vault.getCameraTarget()
      desiredPos.copy(tgt.pos)
      if (!this.vault.selectedTreasureId) {
        desiredPos.multiplyScalar(aspectScale * 0.96)
      }
      desiredLook.copy(tgt.lookAt)
    } else if (this.mode === 'orrery') {
      this.orrery.update(dt)
      const tgt = this.orrery.getCameraTarget()
      desiredPos.set(tgt.pos.x, tgt.pos.y * aspectScale, tgt.pos.z + (aspectScale - 1) * 2.2)
      desiredLook.copy(tgt.lookAt)
    }

    const lerpRate = Math.min(1, dt * (this.mode === 'pit' ? 8.5 : 5.5))
    this.camPos.lerp(desiredPos, lerpRate)
    this.camLook.lerp(desiredLook, lerpRate)
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camLook)

    this.renderer.render(this.scene, this.camera)
    this._renderOverlay(session, vaultSim, state)
  }

  _renderOverlay(session, vaultSim, state) {
    const ctx = this.overlayCtx
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if(this.mode==='pit'&&session?.hunt&&session.state==='running'){
      for(const c of session.cells){
        if(!c.read)continue
        const pt=this.projectToScreen(this.pit.gridToWorld(c.x+.5,c.y+.5,c.cleared?.08:c.layers*.34+.04))
        if(!pt)continue
        const {x,y}=pt
        ctx.fillStyle='#102226ed'
        ctx.beginPath()
        ctx.roundRect(x-15,y-10,30,20,6)
        ctx.fill()
        ctx.font='bold 15px sans-serif'
        ctx.fillStyle='#ffe283'
        ctx.fillText(session.clue(c),x-6,y+1)
        ctx.fillStyle='#ff9186'
        ctx.fillText(c.trap?'×':c.danger,x+7,y+1)
      }
    }
    // 1) Pit world-projected floating combat/treasure numbers
    if (this.mode === 'pit' && session && session.floaters.length) {
      for (const f of session.floaters) {
        const wp = this.pit.gridToWorld(f.gx, f.gy, 1.35 + f.age * 1.4)
        const sp = this.projectToScreen(wp)
        if (!sp) continue
        const alpha = Math.max(0, 1 - f.age / f.life)
        ctx.save()
        ctx.globalAlpha = alpha
        const size = f.big ? 19 : 14
        ctx.font = `800 ${size}px "PingFang SC", "Noto Sans SC", system-ui, sans-serif`
        ctx.lineWidth = 4
        ctx.strokeStyle = 'rgba(28, 16, 8, 0.88)'
        ctx.strokeText(f.text, sp.x, sp.y)
        ctx.fillStyle = f.color
        ctx.fillText(f.text, sp.x, sp.y)
        ctx.restore()
      }
    }

    // 2) Vault world-projected guest gold tips
    if (this.mode === 'vault' && vaultSim && vaultSim.tips.length) {
      for (const tip of vaultSim.tips) {
        const sp = this.projectToScreen(new THREE.Vector3(tip.x, tip.y, tip.z))
        if (!sp) continue
        const alpha = Math.max(0, 1 - tip.age / tip.life)
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.font = '800 14px "PingFang SC", "Noto Sans SC", system-ui, sans-serif'
        ctx.lineWidth = 3.5
        ctx.strokeStyle = 'rgba(24, 14, 10, 0.85)'
        ctx.strokeText(tip.text, sp.x, sp.y)
        ctx.fillStyle = tip.color
        ctx.fillText(tip.text, sp.x, sp.y)
        ctx.restore()
      }
    }

    // 3) Orrery crisp projected node nameplates & levels
    if (this.mode === 'orrery' && state) {
      for (const [id, n] of this.orrery.nodes.entries()) {
        const sp = this.projectToScreen(n.root.position.clone().add(new THREE.Vector3(0, 0.1, 0.68)))
        if (!sp || sp.x < -40 || sp.x > this.width + 40 || sp.y < 60 || sp.y > this.height - 150) continue
        const lv = state.skills[id] || 0
        const selected = id === this.orrery.selectedId
        ctx.save()
        ctx.globalAlpha = n.status === 'locked' ? 0.45 : 1
        ctx.font = `${selected ? 800 : 700} ${selected ? 12.5 : 11}px "PingFang SC", "Noto Sans SC", system-ui, sans-serif`
        const label = `${n.skill.name.replace(/^解锁：/, '')} ${lv}/${n.skill.maxLevel}`
        ctx.lineWidth = 3.5
        ctx.strokeStyle = 'rgba(10, 12, 24, 0.92)'
        ctx.strokeText(label, sp.x, sp.y)
        ctx.fillStyle = selected ? '#ffe680' : n.status === 'affordable' ? '#fff3c4' : '#d2dcf5'
        ctx.fillText(label, sp.x, sp.y)
        ctx.restore()
      }
    }
  }
}
