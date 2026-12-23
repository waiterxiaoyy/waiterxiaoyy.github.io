import * as THREE from 'three'
import { ALL_TREASURES, RARITIES } from '../data/realms.js'
import { createVaultFloorTexture, createGlowTexture } from './textures.js'
import { createTreasureMesh } from './treasure-meshes.js'

// 3D Grand Circular Treasure Vault (藏宝阁)
export class VaultScene3D {
  constructor() {
    this.group = new THREE.Group()
    this.group.visible = false
    this.time = 0

    // Orbit angle controlled smoothly by touch drag!
    this.orbitAngle = 0
    this.targetOrbitAngle = 0
    this.selectedTreasureId = null

    // Lighting: warm golden hall illumination
    this.hemi = new THREE.HemisphereLight(0xffe7c2, 0x2b1d17, 1.05)
    this.keyLight = new THREE.DirectionalLight(0xffdfaa, 1.75)
    this.keyLight.position.set(4, 10, 6)
    this.keyLight.castShadow = true
    this.centerLight = new THREE.PointLight(0xffb854, 2.2, 16)
    this.centerLight.position.set(0, 4.8, 0)
    this.group.add(this.hemi, this.keyLight, this.centerLight)

    // Circular inlaid marble & brass hall floor
    const floorTex = createVaultFloorTexture()
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(8.6, 8.9, 0.5, 48),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.22 })
    )
    floor.position.y = -0.25
    floor.receiveShadow = true
    this.group.add(floor)

    // Outer brass gallery parapet & grand pillars
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca74c, metalness: 0.84, roughness: 0.28 })
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0x5c4c42, roughness: 0.52, metalness: 0.12 })
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(8.55, 0.12, 10, 48), brassMat)
    rimRing.rotation.x = Math.PI / 2
    rimRing.position.y = 0.04
    this.group.add(rimRing)

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8
      const px = Math.sin(a) * 8.1
      const pz = Math.cos(a) * 8.1
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 12), marbleMat)
      pillar.position.set(px, 3.1, pz)
      this.group.add(pillar)

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.35, 12), brassMat)
      cap.position.set(px, 6.25, pz)
      this.group.add(cap)

      const lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: 0xffd275 })
      )
      lantern.position.set(Math.sin(a) * 7.45, 4.4, Math.cos(a) * 7.45)
      this.group.add(lantern)
    }

    // Center raised grand emblem dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.7, 0.22, 24), marbleMat)
    dais.position.y = 0.11
    this.group.add(dais)
    const daisTrim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.055, 10, 32), brassMat)
    daisTrim.rotation.x = Math.PI / 2
    daisTrim.position.y = 0.22
    this.group.add(daisTrim)

    // Pedestals for all 16 treasures in two scenic rings (inner 6, outer 10)
    this.pedestals = new Map()
    this.pickTargets = []
    this._buildPedestals()

    // Guest 3D pool + shared geometry/material caches
    this.guestsGroup = new THREE.Group()
    this.group.add(this.guestsGroup)
    this.guestMeshes = new Map()
    this.guestAssets = {
      bodyGeo: new THREE.ConeGeometry(0.22, 0.62, 10),
      headGeo: new THREE.SphereGeometry(0.14, 12, 10),
      crownGeo: new THREE.ConeGeometry(0.12, 0.16, 6),
      skinMat: new THREE.MeshStandardMaterial({ color: 0xf4cfa8, roughness: 0.6 }),
      crownMat: new THREE.MeshStandardMaterial({ color: 0xffe055, metalness: 0.9, roughness: 0.2 }),
      cloakMats: new Map()
    }

    // Warm dust sparkles
    const glowTex = createGlowTexture('rgba(255,235,175,1)', 'rgba(255,190,80,0)')
    const pPos = new Float32Array(42 * 3)
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 1.2 + Math.random() * 6.5
      pPos[i * 3] = Math.cos(a) * r
      pPos[i * 3 + 1] = 0.5 + Math.random() * 4.5
      pPos[i * 3 + 2] = Math.sin(a) * r
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    this.dust = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.22,
        map: glowTex,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
    this.group.add(this.dust)
  }

  _buildPedestals() {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdfd3c0, roughness: 0.4, metalness: 0.12 })
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b54c, metalness: 0.88, roughness: 0.22 })
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0x7c222d, roughness: 0.85, metalness: 0.05 })
    const lockedMat = new THREE.MeshStandardMaterial({
      color: 0x788ba3,
      roughness: 0.25,
      metalness: 0.2,
      transparent: true,
      opacity: 0.28
    })
    const starGeo = new THREE.OctahedronGeometry(0.085, 0)
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffe266,
      emissive: 0xd99b1e,
      emissiveIntensity: 0.7,
      metalness: 0.9,
      roughness: 0.15
    })

    ALL_TREASURES.forEach((treasure, idx) => {
      const rarity = RARITIES[treasure.rarity] || RARITIES.common
      // Inner tier (first 6) vs Outer tier (remaining 10) arranged around the gallery
      const isInner = idx < 6
      const tierCount = isInner ? 6 : 10
      const tierIdx = isInner ? idx : idx - 6
      const radius = isInner ? 2.45 : 5.45
      const angle = (tierIdx / tierCount) * Math.PI * 2 - Math.PI / 2 + (isInner ? 0 : Math.PI / 10)
      const px = Math.sin(angle) * radius
      const pz = Math.cos(angle) * radius

      const root = new THREE.Group()
      root.position.set(px, 0, pz)

      // Pedestal base & column
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.22, 16), stoneMat)
      base.position.y = 0.11
      base.receiveShadow = true
      root.add(base)

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.86, 16), stoneMat)
      col.position.y = 0.62
      col.castShadow = true
      col.receiveShadow = true
      root.add(col)

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 10, 24), goldMat)
      trim.rotation.x = Math.PI / 2
      trim.position.y = 1.05
      root.add(trim)

      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.1, 16), velvetMat)
      cushion.position.y = 1.1
      root.add(cushion)

      // Rarity glowing halo ring on pedestal floor
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.54, 0.66, 28),
        new THREE.MeshBasicMaterial({ color: rarity.glow, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
      )
      halo.rotation.x = -Math.PI / 2
      halo.position.y = 0.03
      root.add(halo)

      // Volumetric spotlight cone shining down when unlocked
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.85, 3.8, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: rarity.glow,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
      cone.position.y = 2.95
      root.add(cone)

      // Unlocked 3D treasure mesh
      const treasureMesh = createTreasureMesh(treasure.id)
      treasureMesh.position.y = 1.32
      treasureMesh.scale.setScalar(0.95)
      treasureMesh.visible = false
      root.add(treasureMesh)

      // Locked placeholder crystal silhouette
      const lockedCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lockedMat)
      lockedCrystal.position.y = 1.62
      root.add(lockedCrystal)

      // 5 physical orbiting star pips (toggled per star level)
      const starMeshes = []
      for (let s = 0; s < 5; s++) {
        const sm = new THREE.Mesh(starGeo, starMat)
        sm.visible = false
        root.add(sm)
        starMeshes.push(sm)
      }

      // Invisible tap hitbox covering pedestal + treasure
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 2.5, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      )
      hitMesh.position.y = 1.25
      hitMesh.userData.treasureId = treasure.id
      root.add(hitMesh)
      this.pickTargets.push(hitMesh)

      this.group.add(root)
      this.pedestals.set(treasure.id, {
        treasure,
        root,
        treasureMesh,
        lockedCrystal,
        halo,
        cone,
        starMeshes,
        angle,
        radius,
        unlocked: false,
        stars: 0
      })
    })
  }

  syncState(state) {
    for (const [id, entry] of this.pedestals.entries()) {
      const owned = state.treasures[id]
      const stars = owned?.stars || 0
      entry.unlocked = stars > 0
      entry.stars = stars
      entry.treasureMesh.visible = entry.unlocked
      entry.lockedCrystal.visible = !entry.unlocked
      entry.halo.material.opacity = entry.unlocked ? 0.65 : 0.12
      entry.cone.material.opacity = entry.unlocked ? 0.14 : 0
      entry.starMeshes.forEach((sm, idx) => {
        sm.visible = idx < stars
      })
    }
  }

  selectTreasure(treasureId) {
    this.selectedTreasureId = treasureId
    if (treasureId && this.pedestals.has(treasureId)) {
      const p = this.pedestals.get(treasureId)
      // Smoothly bring the selected pedestal to the front!
      this.targetOrbitAngle = p.angle
    }
  }

  dragOrbit(deltaX) {
    this.selectedTreasureId = null
    this.targetOrbitAngle -= deltaX * 0.008
  }

  pickPedestal(raycaster) {
    const hits = raycaster.intersectObjects(this.pickTargets, false)
    if (!hits.length) return null
    return hits[0].object.userData.treasureId || null
  }

  getCameraTarget() {
    if (this.selectedTreasureId && this.pedestals.has(this.selectedTreasureId)) {
      const p = this.pedestals.get(this.selectedTreasureId)
      const pos = p.root.position
      const outDir = new THREE.Vector3(pos.x, 0, pos.z).normalize()
      return {
        pos: new THREE.Vector3(pos.x + outDir.x * 2.85, 2.65, pos.z + outDir.z * 2.85),
        lookAt: new THREE.Vector3(pos.x, 1.52, pos.z)
      }
    }
    const camR = 10.6
    return {
      pos: new THREE.Vector3(Math.sin(this.orbitAngle) * camR, 6.2, Math.cos(this.orbitAngle) * camR),
      lookAt: new THREE.Vector3(0, 1.15, 0)
    }
  }

  _makeGuestMesh(guest) {
    const g = new THREE.Group()
    const key = `${guest.color}_${guest.isVip ? 1 : 0}`
    let cloakMat = this.guestAssets.cloakMats.get(key)
    if (!cloakMat) {
      cloakMat = new THREE.MeshStandardMaterial({
        color: guest.color,
        roughness: 0.55,
        metalness: guest.isVip ? 0.6 : 0.1
      })
      this.guestAssets.cloakMats.set(key, cloakMat)
    }
    const body = new THREE.Mesh(this.guestAssets.bodyGeo, cloakMat)
    body.position.y = 0.34
    body.castShadow = true
    g.add(body)

    const head = new THREE.Mesh(this.guestAssets.headGeo, this.guestAssets.skinMat)
    head.position.y = 0.74
    head.castShadow = true
    g.add(head)

    if (guest.isVip) {
      const crown = new THREE.Mesh(this.guestAssets.crownGeo, this.guestAssets.crownMat)
      crown.position.y = 0.92
      g.add(crown)
    }
    return g
  }

  update(dt, vaultSim) {
    this.time += dt
    // Shortest-angle smooth orbit interpolation
    let diff = this.targetOrbitAngle - this.orbitAngle
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    this.orbitAngle += diff * Math.min(1, dt * 6.5)

    // Animate displayed treasures & orbiting stars
    for (const [id, entry] of this.pedestals.entries()) {
      const selected = id === this.selectedTreasureId
      if (entry.unlocked) {
        entry.treasureMesh.rotation.y = this.time * (selected ? 1.4 : 0.75) + entry.angle
        entry.treasureMesh.position.y = 1.32 + Math.sin(this.time * 2.2 + entry.angle) * 0.08
        entry.treasureMesh.userData.animate?.(this.time)
        entry.cone.material.opacity = selected ? 0.28 : 0.13

        // Orbit star crystals around pedestal rim
        for (let s = 0; s < entry.stars; s++) {
          const a = this.time * 1.4 + (s / entry.stars) * Math.PI * 2
          entry.starMeshes[s].position.set(Math.cos(a) * 0.56, 1.15 + Math.sin(a * 2) * 0.04, Math.sin(a) * 0.56)
          entry.starMeshes[s].rotation.y = this.time * 2.5
        }
      } else {
        entry.lockedCrystal.rotation.y = this.time * 0.6
        entry.lockedCrystal.position.y = 1.6 + Math.sin(this.time * 1.8 + entry.angle) * 0.06
      }
    }

    // Sync 3D strolling guests with VaultSim
    if (vaultSim) {
      const activeIds = new Set()
      for (const guest of vaultSim.guests) {
        activeIds.add(guest.id)
        let gm = this.guestMeshes.get(guest.id)
        if (!gm) {
          gm = this._makeGuestMesh(guest)
          this.guestsGroup.add(gm)
          this.guestMeshes.set(guest.id, gm)
        }
        const bob = guest.pause > 0 ? 0 : Math.abs(Math.sin(this.time * 9 + guest.phase)) * 0.08
        const x = Math.sin(guest.angle) * guest.radius
        const z = Math.cos(guest.angle) * guest.radius
        gm.position.set(x, bob, z)
        // Face direction of travel or face inward toward pedestal when admiring
        gm.rotation.y = guest.pause > 0 ? guest.angle + Math.PI : guest.angle + (guest.dir > 0 ? Math.PI / 2 : -Math.PI / 2)
      }
      for (const [id, gm] of this.guestMeshes.entries()) {
        if (!activeIds.has(id)) {
          this.guestsGroup.remove(gm)
          this.guestMeshes.delete(id)
        }
      }
    }

    this.dust.rotation.y = this.time * 0.06
  }
}
