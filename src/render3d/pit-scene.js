import * as THREE from 'three'
import { RARITIES } from '../data/realms.js'
import { createTopStrataTextures, createSideStrataTextures, createGlowTexture } from './textures.js'
import { createTreasureMesh, createPickaxeMesh, createDroneMesh } from './treasure-meshes.js'

const LAYER_H = 0.34
const CAVITY_DEPTH = 0.44 // Deep recessed underground pit bed (y = -0.44 to y = 0)
const CELL_SIZE = 1.0
const BLOCK_W = 0.955

// Treasures that naturally lie flat inside an excavated cavity
const FLAT_TREASURES = new Set([
  'star_coin',
  'elven_flute',
  'obsidian_crest',
  'dragon_aegis',
  'coral_compass',
  'gilded_anchor',
  'lunar_grimoire',
  'solar_blade'
])

export class PitScene3D {
  constructor() {
    this.group = new THREE.Group()
    this.realmId = null
    this.cols = 6
    this.rows = 7

    this.islandGroup = new THREE.Group()
    this.blocksGroup = new THREE.Group()
    this.buriedGroup = new THREE.Group()
    this.fxGroup = new THREE.Group()
    this.dronesGroup = new THREE.Group()
    this.heroGroup = new THREE.Group()

    this.group.add(this.islandGroup, this.blocksGroup, this.buriedGroup, this.fxGroup, this.dronesGroup, this.heroGroup)

    this.ambient = new THREE.HemisphereLight(0xfff0d4, 0x3b2c22, 1.1)
    this.sun = new THREE.DirectionalLight(0xffe7b8, 2.15)
    this.sun.position.set(5.5, 11.5, 6.8)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.camera.near = 2
    this.sun.shadow.camera.far = 28
    const d = 7.5
    this.sun.shadow.camera.left = -d
    this.sun.shadow.camera.right = d
    this.sun.shadow.camera.top = d
    this.sun.shadow.camera.bottom = -d
    this.sun.shadow.bias = -0.0008

    this.rimLight = new THREE.DirectionalLight(0x63f0c8, 1.15)
    this.rimLight.position.set(-7, 5, -6)

    this.cursorLight = new THREE.PointLight(0xffd773, 0, 5.5)
    this.group.add(this.ambient, this.sun, this.rimLight, this.cursorLight)

    // 3D Crystal Pickaxe + glowing excavation ring cursor
    this.pickaxe = createPickaxeMesh()
    this.pickaxe.visible = false
    this.group.add(this.pickaxe)
    this.pickSwing = 0

    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 40)
    ringGeo.rotateX(-Math.PI / 2)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe073,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    })
    this.cursorRing = new THREE.Mesh(ringGeo, ringMat)
    this.cursorRing.visible = false
    this.group.add(this.cursorRing)

    const diskGeo = new THREE.CircleGeometry(0.84, 36)
    diskGeo.rotateX(-Math.PI / 2)
    const diskMat = new THREE.MeshBasicMaterial({
      color: 0xffd55c,
      transparent: true,
      opacity: 0.16,
      depthWrite: false
    })
    this.cursorDisk = new THREE.Mesh(diskGeo, diskMat)
    this.cursorRing.add(this.cursorDisk)

    // Fallback raycast plane at surface height
    this.hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ visible: false })
    )
    this.hitPlane.rotation.x = -Math.PI / 2
    this.hitPlane.position.y = 0.25
    this.group.add(this.hitPlane)

    this.glowTex = createGlowTexture('rgba(255,248,214,1)', 'rgba(255,210,110,0)')
    this.motes = this._buildMotes()
    this.group.add(this.motes)

    // Shared geometries & material caches
    this.unitBoxGeo = new THREE.BoxGeometry(BLOCK_W, 1, BLOCK_W)
    this.shardGeo = new THREE.DodecahedronGeometry(0.11, 0)
    this.goldSpikeGeo = new THREE.OctahedronGeometry(0.15, 0)
    this.bombOrbGeo = new THREE.IcosahedronGeometry(0.24, 0)
    this.timeCrystalGeo = new THREE.OctahedronGeometry(0.22, 0)

    this.strataMatSetCache = new Map() // key -> 6-material array [side, side, top, side, side, side]
    this.debrisMatCache = new Map()
    this.specialMats = {
      gold: new THREE.MeshStandardMaterial({
        color: 0xffe366,
        metalness: 0.92,
        roughness: 0.14,
        emissive: 0xa66e00,
        emissiveIntensity: 0.55
      }),
      bomb: new THREE.MeshStandardMaterial({
        color: 0xff4b2b,
        metalness: 0.25,
        roughness: 0.2,
        emissive: 0xd92600,
        emissiveIntensity: 0.85
      }),
      time: new THREE.MeshStandardMaterial({
        color: 0x56f5d8,
        metalness: 0.2,
        roughness: 0.12,
        emissive: 0x16a89c,
        emissiveIntensity: 0.85
      })
    }

    this.cellMeshes = []
    this.buriedEntries = []
    this.debris = []
    this.waves = []
    this.beams = []
    this.pillars = []
    this.droneMeshes = []
    this.islandProps = []
    this.heroTreasure = null
    this.time = 0
  }

  _buildMotes() {
    const count = 52
    const pos = new Float32Array(count * 3)
    this.moteSeeds = []
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 3.2 + Math.random() * 5.0
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = -1.2 + Math.random() * 5.0
      pos[i * 3 + 2] = Math.sin(a) * r
      this.moteSeeds.push({
        baseX: pos[i * 3],
        baseZ: pos[i * 3 + 2],
        speed: 0.35 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2
      })
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.glowTex,
      color: 0xffeab3,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    return new THREE.Points(geo, mat)
  }

  // Returns a 6-face material array: sculpted top tile vs darker sedimentary side walls!
  _getStrataMaterialArray(realmId, layerIdx, hex, dmgLevel, hintGlow) {
    const key = `${realmId}_${layerIdx}_${dmgLevel}_${hintGlow ? 1 : 0}`
    if (this.strataMatSetCache.has(key)) return this.strataMatSetCache.get(key)

    const topTex = createTopStrataTextures(hex, layerIdx + 1 + realmId.length * 0.37, dmgLevel, hintGlow)
    const sideTex = createSideStrataTextures(hex, layerIdx + 1 + realmId.length * 0.37, dmgLevel)

    const topMat = new THREE.MeshStandardMaterial({
      map: topTex.map,
      bumpMap: topTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.68 - layerIdx * 0.05,
      metalness: 0.08 + layerIdx * 0.03,
      emissive: hintGlow ? new THREE.Color(0x523900) : new THREE.Color(0x000000),
      emissiveIntensity: hintGlow ? 0.65 : 0
    })
    const sideMat = new THREE.MeshStandardMaterial({
      map: sideTex.map,
      bumpMap: sideTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.78 - layerIdx * 0.05,
      metalness: 0.08 + layerIdx * 0.03
    })

    // BoxGeometry face order: +x, -x, +y (top), -y (bottom), +z, -z
    const arr = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
    this.strataMatSetCache.set(key, arr)
    return arr
  }

  gridToWorld(gx, gy, y = 0) {
    return new THREE.Vector3(
      (gx - this.cols / 2) * CELL_SIZE,
      y,
      (gy - this.rows / 2) * CELL_SIZE
    )
  }

  worldToGrid(wx, wz) {
    return {
      gx: wx / CELL_SIZE + this.cols / 2,
      gy: wz / CELL_SIZE + this.rows / 2
    }
  }

  _clearGroup(grp) {
    while (grp.children.length) {
      grp.remove(grp.children[0])
    }
  }

  _buildIsland(realm, cols, rows) {
    this._clearGroup(this.islandGroup)
    this.islandProps = []
    const p = realm.palette

    this.ambient.color.setHex(p.ambient)
    this.sun.color.setHex(p.sun)
    this.rimLight.color.setHex(p.rimLight)
    this.motes.material.color.setHex(p.particle)

    const pitW = cols * CELL_SIZE
    const pitH = rows * CELL_SIZE

    // Deep sunken bedrock floor (y = -CAVITY_DEPTH) so cleared cells reveal a real 3D excavated trench!
    const floorMat = new THREE.MeshStandardMaterial({
      color: p.bedrock,
      roughness: 0.88,
      metalness: 0.14
    })
    const floor = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.2, 0.36, pitH + 0.2), floorMat)
    floor.position.y = -CAVITY_DEPTH - 0.18
    floor.receiveShadow = true
    this.islandGroup.add(floor)

    // Subtle carved grid etching lines on sunken bedrock floor
    const lineMat = new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0.18 })
    for (let x = 0; x <= cols; x++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.01, pitH), lineMat)
      strip.position.set((x - cols / 2) * CELL_SIZE, -CAVITY_DEPTH + 0.008, 0)
      this.islandGroup.add(strip)
    }
    for (let y = 0; y <= rows; y++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(pitW, 0.01, 0.024), lineMat)
      strip.position.set(0, -CAVITY_DEPTH + 0.008, (y - rows / 2) * CELL_SIZE)
      this.islandGroup.add(strip)
    }

    // Thick beveled rim framing the sunken pit (extending cleanly down to -CAVITY_DEPTH!)
    const rimMat = new THREE.MeshStandardMaterial({
      color: p.islandRim,
      roughness: 0.65,
      metalness: 0.1
    })
    const stoneTrimMat = new THREE.MeshStandardMaterial({
      color: p.islandRock,
      roughness: 0.78,
      metalness: 0.14
    })
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe8b954,
      metalness: 0.85,
      roughness: 0.28
    })

    const rimThick = 0.76
    const rimHeight = CAVITY_DEPTH + 0.56 // reaches from -0.44 to +0.56 cleanly
    const rimCenterY = (-CAVITY_DEPTH + 0.56) / 2
    const makeRimBar = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rimMat)
      m.position.set(x, y, z)
      m.castShadow = true
      m.receiveShadow = true
      this.islandGroup.add(m)
    }
    makeRimBar(pitW + rimThick * 2, rimHeight, rimThick, 0, rimCenterY, -pitH / 2 - rimThick / 2)
    makeRimBar(pitW + rimThick * 2, rimHeight, rimThick, 0, rimCenterY, pitH / 2 + rimThick / 2)
    makeRimBar(rimThick, rimHeight, pitH, -pitW / 2 - rimThick / 2, rimCenterY, 0)
    makeRimBar(rimThick, rimHeight, pitH, pitW / 2 + rimThick / 2, rimCenterY, 0)

    // Inner stone retaining curb along pit inner edge for crisp architectural framing
    const curbMat = stoneTrimMat
    const makeCurb = (w, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), curbMat)
      m.position.set(x, 0.58, z)
      m.receiveShadow = true
      this.islandGroup.add(m)
    }
    makeCurb(pitW + 0.24, 0.12, 0, -pitH / 2 - 0.06)
    makeCurb(pitW + 0.24, 0.12, 0, pitH / 2 + 0.06)
    makeCurb(0.12, pitH, -pitW / 2 - 0.06, 0)
    makeCurb(0.12, pitH, pitW / 2 + 0.06, 0)

    // Tapered floating island underside seated strictly below -CAVITY_DEPTH
    const islandRadius = Math.max(pitW, pitH) * 0.72
    const cliffUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(islandRadius * 0.94, islandRadius * 0.66, 1.35, 8),
      stoneTrimMat
    )
    cliffUpper.rotation.y = Math.PI / 8
    cliffUpper.position.y = -CAVITY_DEPTH - 0.68
    cliffUpper.scale.set((pitW / Math.max(pitW, pitH)) * 1.08, 1, (pitH / Math.max(pitW, pitH)) * 1.08)
    this.islandGroup.add(cliffUpper)

    const cliffTip = new THREE.Mesh(new THREE.ConeGeometry(islandRadius * 0.62, 2.5, 7), stoneTrimMat)
    cliffTip.rotation.x = Math.PI
    cliffTip.position.y = -CAVITY_DEPTH - 2.6
    this.islandGroup.add(cliffTip)

    // Clean non-clipping floating miniature rock islets (flat cap seated strictly ON TOP of tapered cliff!)
    const isletOffsets = [
      [-pitW / 2 - 1.65, -0.35, -pitH / 2 + 0.9, 0.58],
      [pitW / 2 + 1.72, -0.15, -pitH / 2 + 1.2, 0.64],
      [-pitW / 2 - 1.48, -0.55, pitH / 2 - 1.3, 0.5],
      [pitW / 2 + 1.55, -0.45, pitH / 2 - 0.9, 0.54]
    ]
    isletOffsets.forEach(([ix, iy, iz, sc], i) => {
      const islet = new THREE.Group()
      // Tapered rocky underside strictly below y = 0
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(sc * 0.88, sc * 0.24, sc * 1.05, 6), stoneTrimMat)
      rock.position.y = -sc * 0.525
      islet.add(rock)
      // Grass/stone top cap seated cleanly at y = +0.08 (ZERO overlap!)
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(sc * 0.84, sc * 0.92, 0.16, 6), rimMat)
      cap.position.y = 0.08
      islet.add(cap)
      islet.position.set(ix, iy, iz)
      islet.userData = { baseY: iy, phase: i * 1.6, kind: 'bob' }
      this.islandGroup.add(islet)
      this.islandProps.push(islet)
    })

    // 4 Corner Realm Brazier Pillars with floating glowing crystals
    const crystalGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(p.accent),
      emissive: new THREE.Color(p.accent),
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.2
    })
    const corners = [
      [-pitW / 2 - 0.38, -pitH / 2 - 0.38],
      [pitW / 2 + 0.38, -pitH / 2 - 0.38],
      [-pitW / 2 - 0.38, pitH / 2 + 0.38],
      [pitW / 2 + 0.38, pitH / 2 + 0.38]
    ]
    corners.forEach(([cx, cz], idx) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 8), stoneTrimMat)
      base.position.set(cx, 0.65, cz)
      this.islandGroup.add(base)

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.62, 8), goldTrimMat)
      pillar.position.set(cx, 1.04, cz)
      pillar.castShadow = true
      this.islandGroup.add(pillar)

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalGlowMat)
      gem.position.set(cx, 1.56, cz)
      gem.userData = { baseY: 1.56, phase: idx * 1.4, kind: 'spinBob' }
      this.islandGroup.add(gem)
      this.islandProps.push(gem)
    })

    // Realm-signature border props seated cleanly on y = 0.56
    if (realm.id === 'emerald_vale') {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a8c58, roughness: 0.62 })
      const leafTopMat = new THREE.MeshStandardMaterial({ color: 0x53b070, roughness: 0.58 })
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.8 })
      const spots = [
        [-pitW / 2 - 0.38, -pitH / 2 + 1.2],
        [pitW / 2 + 0.38, -pitH / 2 + 1.4],
        [-pitW / 2 + 1.2, -pitH / 2 - 0.38],
        [pitW / 2 - 1.2, -pitH / 2 - 0.38]
      ]
      spots.forEach(([tx, tz], i) => {
        const tree = new THREE.Group()
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.32, 7), trunkMat)
        trunk.position.y = 0.16
        tree.add(trunk)
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.52, 7), leafMat)
        c1.position.y = 0.48
        tree.add(c1)
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 7), leafTopMat)
        c2.position.y = 0.78
        tree.add(c2)
        const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 7), leafTopMat)
        c3.position.y = 1.04
        tree.add(c3)
        tree.position.set(tx, 0.56, tz)
        tree.scale.setScalar(0.82 + (i % 2) * 0.16)
        this.islandGroup.add(tree)
      })
    } else if (realm.id === 'magma_vault') {
      const spireMat = new THREE.MeshStandardMaterial({ color: 0x261c21, roughness: 0.4, metalness: 0.3 })
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95 + (i % 3) * 0.2, 5), spireMat)
        spire.position.set(side * (pitW / 2 + 0.42), 0.96, -pitH / 2 + 1.2 + i * 0.9)
        spire.rotation.z = -side * 0.15
        this.islandGroup.add(spire)
      }
    } else if (realm.id === 'sunken_cove') {
      const coralMat = new THREE.MeshStandardMaterial({ color: 0xf26d63, roughness: 0.45 })
      const coral2 = new THREE.MeshStandardMaterial({ color: 0x45d6d6, roughness: 0.4 })
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), i % 3 === 0 ? coral2 : coralMat)
        c.scale.set(0.8, 1.35, 0.8)
        c.position.set(side * (pitW / 2 + 0.4), 0.75, -pitH / 2 + 1 + i * 0.95)
        this.islandGroup.add(c)
      }
    } else if (realm.id === 'astral_sanctum') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(islandRadius * 0.98, 0.055, 10, 48), goldTrimMat)
      ring.rotation.x = Math.PI / 2 + 0.16
      ring.position.y = -0.35
      ring.userData = { kind: 'orbitRing' }
      this.islandGroup.add(ring)
      this.islandProps.push(ring)
    }

    // Hero treasure preview (shown ONLY on Title screen, positioned cleanly below logo crest!)
    this._clearGroup(this.heroGroup)
    const heroId = realm.treasures[realm.treasures.length - 1]?.id || 'forest_heart'
    this.heroTreasure = createTreasureMesh(heroId)
    this.heroTreasure.scale.setScalar(1.38)
    this.heroTreasure.position.set(0, 1.48, 0)
    this.heroGroup.add(this.heroTreasure)

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.03, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.68 })
    )
    halo.rotation.x = Math.PI / 2
    halo.position.y = 1.56
    this.heroGroup.add(halo)
    this.heroHalo = halo
  }

  // Strictly fit a buried 3D treasure mesh INSIDE the sunken underground pit bed (y = -CAVITY_DEPTH .. -0.06)
  // so it can NEVER clip above y = 0 or poke through any uncleared dirt block!
  _fitBuriedTreasure(tMesh, placement) {
    const wrapper = new THREE.Group()
    if (FLAT_TREASURES.has(placement.treasure.id)) {
      tMesh.rotation.x = -Math.PI / 2
    }
    wrapper.add(tMesh)
    wrapper.updateMatrixWorld(true)

    const box = new THREE.Box3().setFromObject(wrapper)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxW = placement.w * 0.72
    const maxD = placement.h * 0.72
    const maxH = CAVITY_DEPTH - 0.09 // <= 0.35 strictly below y = 0!
    const scale = Math.min(
      maxW / Math.max(0.01, size.x),
      maxD / Math.max(0.01, size.z),
      maxH / Math.max(0.01, size.y)
    )

    tMesh.scale.multiplyScalar(scale)
    wrapper.updateMatrixWorld(true)
    const box2 = new THREE.Box3().setFromObject(wrapper)
    const center2 = new THREE.Vector3()
    box2.getCenter(center2)

    // Center X/Z in footprint and seat bottom cleanly on the sunken bedrock floor (-CAVITY_DEPTH + 0.03)
    tMesh.position.x -= center2.x
    tMesh.position.z -= center2.z
    tMesh.position.y -= box2.min.y - (-CAVITY_DEPTH + 0.03)

    return wrapper
  }

  bindSession(session) {
    this.session = session
    const realm = session.realm
    const rebuildIsland = this.realmId !== realm.id || this.cols !== session.cols || this.rows !== session.rows
    this.realmId = realm.id
    this.cols = session.cols
    this.rows = session.rows

    if (rebuildIsland) {
      this._buildIsland(realm, session.cols, session.rows)
    }

    this._clearGroup(this.blocksGroup)
    this._clearGroup(this.buriedGroup)
    this._clearGroup(this.dronesGroup)
    this._clearGroup(this.fxGroup)
    this.cellMeshes = []
    this.buriedEntries = []
    this.debris = []
    this.waves = []
    this.beams = []
    this.pillars = []
    this.droneMeshes = []

    const strataHex = realm.palette.strata
    const { gold: goldMat, bomb: bombMat, time: timeMat } = this.specialMats

    // Build solid 3D strata blocks extending from sunken floor (-CAVITY_DEPTH) up to (+layers * LAYER_H)!
    for (const cell of session.cells) {
      const holder = new THREE.Group()
      const pos = this.gridToWorld(cell.x + 0.5, cell.y + 0.5, 0)
      holder.position.set(pos.x, 0, pos.z)

      const layerIdx = Math.max(0, Math.min(3, cell.layers - 1))
      const matArr = this._getStrataMaterialArray(realm.id, layerIdx, strataHex[layerIdx], 0, false)
      const body = new THREE.Mesh(this.unitBoxGeo, matArr)
      body.castShadow = true
      body.receiveShadow = true
      holder.add(body)

      let specialProp = null
      if (cell.special === 'gold') {
        specialProp = new THREE.Group()
        for (let k = 0; k < 3; k++) {
          const spike = new THREE.Mesh(this.goldSpikeGeo, goldMat)
          const a = (k / 3) * Math.PI * 2 + cell.seed * 4
          spike.position.set(Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2)
          spike.scale.set(0.75, 1.2 + k * 0.22, 0.75)
          spike.rotation.set(0.24 * Math.cos(a), a, 0.24 * Math.sin(a))
          specialProp.add(spike)
        }
        holder.add(specialProp)
      } else if (cell.special === 'bomb') {
        specialProp = new THREE.Mesh(this.bombOrbGeo, bombMat)
        holder.add(specialProp)
      } else if (cell.special === 'time') {
        specialProp = new THREE.Mesh(this.timeCrystalGeo, timeMat)
        holder.add(specialProp)
      }

      this.blocksGroup.add(holder)
      this.cellMeshes.push({
        cell,
        holder,
        body,
        specialProp,
        currentLayer: cell.layers,
        currentDmg: 0,
        currentHint: false,
        lastTopY: cell.layers * LAYER_H
      })
    }

    // Place buried 3D treasures STRICTLY hidden & recessed inside the sunken bedrock cavity!
    for (const placement of session.treasurePlacements) {
      const rarity = RARITIES[placement.treasure.rarity] || RARITIES.common
      const center = this.gridToWorld(placement.x + placement.w / 2, placement.y + placement.h / 2, 0)

      // 1) Recessed buried sculpture (strictly <= -0.06 height, hidden until >=1 covering tile is cleared!)
      const rawBuried = createTreasureMesh(placement.treasure.id)
      const buriedWrapper = this._fitBuriedTreasure(rawBuried, placement)
      buriedWrapper.position.set(center.x, 0, center.z)
      buriedWrapper.visible = false
      this.buriedGroup.add(buriedWrapper)

      // 2) Heroic upright unearth showcase sculpture (appears and levitates when all cells cleared!)
      const showcaseMesh = createTreasureMesh(placement.treasure.id)
      showcaseMesh.position.set(center.x, 0.1, center.z)
      showcaseMesh.scale.setScalar(1.25)
      showcaseMesh.visible = false
      this.buriedGroup.add(showcaseMesh)

      // Glowing sunken cavity aura plate seated right on bedrock (-CAVITY_DEPTH + 0.015)
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(placement.w * 0.88, 0.02, placement.h * 0.88),
        new THREE.MeshBasicMaterial({ color: rarity.glow, transparent: true, opacity: 0.45 })
      )
      plate.position.set(center.x, -CAVITY_DEPTH + 0.015, center.z)
      plate.visible = false
      this.buriedGroup.add(plate)

      // Radar pulse ring hovering softly ABOVE surface when Compass skill is unlocked
      const rRing = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.36, 28),
        new THREE.MeshBasicMaterial({
          color: rarity.glow,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      )
      rRing.rotation.x = -Math.PI / 2
      rRing.position.set(center.x, 1.48, center.z)
      this.buriedGroup.add(rRing)

      this.buriedEntries.push({
        placement,
        buriedMesh: buriedWrapper,
        showcaseMesh,
        plate,
        radarRing: rRing,
        basePos: center.clone(),
        rarity,
        unearthAge: -1,
        exposedAnnounced: false
      })
    }

    // 3D floating auto-drones
    for (const d of session.drones) {
      const dm = createDroneMesh()
      const wp = this.gridToWorld(d.gx, d.gy, 1.75)
      dm.position.copy(wp)
      this.dronesGroup.add(dm)
      this.droneMeshes.push({ data: d, mesh: dm })
    }

    this._syncBlockGeometry(0)
  }

  handleDigEvent(event, payload = {}) {
    if (!this.session) return
    const realm = this.session.realm

    if (event === 'digHit') {
      const { cell, isCrit, layerDropped } = payload
      const wp = this.gridToWorld(cell.x + 0.5, cell.y + 0.5, cell.layers * LAYER_H)
      const color = isCrit ? 0xffe066 : new THREE.Color(realm.palette.strata[Math.max(0, cell.layers - 1)]).getHex()
      this._spawnDebris(wp, isCrit ? 8 : layerDropped ? 7 : 3, color, isCrit ? 4.8 : 3.2)
      this.pickSwing = 1
    } else if (event === 'tileBreak') {
      const { cell, isGold, isCrit } = payload
      const wp = this.gridToWorld(cell.x + 0.5, cell.y + 0.5, 0.25)
      const color = isGold ? 0xffe055 : new THREE.Color(realm.palette.strata[0]).getHex()
      this._spawnDebris(wp, isGold ? 16 : 9, color, isGold ? 5.8 : 4.2)
      this.pickSwing = 1
      if (isGold || isCrit) {
        this._spawnWave(wp, 1.35, isGold ? 0xffe066 : 0xffb347, 0.36)
      }
    } else if (event === 'strikeWave') {
      const wp = this.gridToWorld(payload.gx, payload.gy, 0.55)
      this._spawnWave(wp, payload.radius * 1.15, new THREE.Color(payload.color || '#ffd666').getHex(), 0.24)
      this.pickSwing = 1
    } else if (event === 'bomb') {
      const wp = this.gridToWorld(payload.gx, payload.gy, 0.45)
      this._spawnWave(wp, 2.7, 0xff5a2c, 0.48)
      this._spawnDebris(wp, 26, 0xff7b36, 7.2)
    } else if (event === 'timeBonus') {
      const wp = this.gridToWorld(payload.gx, payload.gy, 0.55)
      this._spawnWave(wp, payload.big ? 4.4 : 2.3, 0x5ef2c2, 0.55)
    } else if (event === 'chain') {
      const p1 = this.gridToWorld(payload.x1, payload.y1, 0.65)
      const p2 = this.gridToWorld(payload.x2, payload.y2, 0.65)
      this._spawnBeam(p1, p2, 0xffe46b)
    } else if (event === 'treasureFound') {
      const entry = this.buriedEntries[payload.placementIndex]
      if (entry) {
        entry.unearthAge = 0
        entry.buriedMesh.visible = false
        entry.showcaseMesh.visible = true
        const wp = entry.basePos.clone()
        this._spawnPillar(wp, entry.rarity.glow)
        this._spawnWave(wp, 2.5, entry.rarity.glow, 0.65)
        this._spawnDebris(wp.clone().add(new THREE.Vector3(0, 0.35, 0)), 22, entry.rarity.glow, 6.2)
      }
    }
  }

  _spawnDebris(origin, count, hexColor, speed) {
    let mat = this.debrisMatCache.get(hexColor)
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: hexColor,
        roughness: 0.45,
        metalness: hexColor === 0xffe055 || hexColor === 0xffe066 ? 0.85 : 0.15
      })
      this.debrisMatCache.set(hexColor, mat)
    }
    for (let i = 0; i < count; i++) {
      if (this.debris.length > 140) {
        const oldest = this.debris.shift()
        this.fxGroup.remove(oldest.mesh)
      }
      const m = new THREE.Mesh(this.shardGeo, mat)
      m.position.copy(origin)
      m.scale.setScalar(0.55 + Math.random() * 0.95)
      const a = Math.random() * Math.PI * 2
      const sp = speed * (0.35 + Math.random() * 0.75)
      this.fxGroup.add(m)
      this.debris.push({
        mesh: m,
        vx: Math.cos(a) * sp,
        vy: 2.8 + Math.random() * speed * 0.75,
        vz: Math.sin(a) * sp,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        age: 0,
        life: 0.48 + Math.random() * 0.34
      })
    }
  }

  _spawnWave(origin, maxRadius, hexColor, life) {
    const geo = new THREE.RingGeometry(0.75, 1.0, 32)
    geo.rotateX(-Math.PI / 2)
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(origin.x, origin.y + 0.15, origin.z)
    mesh.scale.setScalar(0.15)
    this.fxGroup.add(mesh)
    this.waves.push({ mesh, maxRadius, age: 0, life })
  }

  _spawnBeam(p1, p2, hexColor) {
    const pts = []
    const segs = 6
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const v = new THREE.Vector3().lerpVectors(p1, p2, t)
      if (i > 0 && i < segs) {
        v.x += (Math.random() - 0.5) * 0.28
        v.y += 0.25 + Math.random() * 0.3
        v.z += (Math.random() - 0.5) * 0.28
      }
      pts.push(v)
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    const mat = new THREE.LineBasicMaterial({ color: hexColor, transparent: true, opacity: 1 })
    const line = new THREE.Line(geo, mat)
    this.fxGroup.add(line)
    this.beams.push({ line, age: 0, life: 0.26 })
  }

  _spawnPillar(origin, hexColor) {
    const geo = new THREE.CylinderGeometry(0.42, 0.68, 6.2, 20, 1, true)
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(origin.x, 2.8, origin.z)
    this.fxGroup.add(mesh)
    this.pillars.push({ mesh, age: 0, life: 1.05 })
  }

  _syncBlockGeometry(dt) {
    if (!this.session) return
    const realm = this.session.realm
    const strataHex = realm.palette.strata

    // Precompute which treasures are partially uncovered so remaining covering blocks glow with a warm golden edge!
    const partiallyUncoveredSet = new Set()
    for (let idx = 0; idx < this.session.treasurePlacements.length; idx++) {
      const p = this.session.treasurePlacements[idx]
      if (p.unearthed) continue
      const clearedCount = p.cells.filter(ci => this.session.cells[ci].cleared).length
      if (clearedCount > 0 && clearedCount < p.cells.length) {
        partiallyUncoveredSet.add(idx)
      }
    }

    for (const item of this.cellMeshes) {
      const { cell, holder, body, specialProp } = item
      if (cell.cleared) {
        holder.visible = false
        continue
      }
      holder.visible = true

      const targetTopY = Math.max(0.24, cell.layers * LAYER_H)
      item.lastTopY += (targetTopY - item.lastTopY) * Math.min(1, dt * 16 + (dt === 0 ? 1 : 0))
      const recoilSquash = 1 - cell.recoil * 0.12
      // Block spans solidly from -CAVITY_DEPTH up to topY — zero gap at bottom!
      const totalH = (item.lastTopY + CAVITY_DEPTH) * recoilSquash
      const actualTopY = -CAVITY_DEPTH + totalH

      body.scale.set(1 + cell.recoil * 0.04, totalH, 1 + cell.recoil * 0.04)
      body.position.y = -CAVITY_DEPTH + totalH / 2

      const hpRatio = cell.hp / Math.max(0.01, cell.maxHp)
      const dmg = hpRatio < 0.36 ? 2 : hpRatio < 0.74 ? 1 : 0
      const hintGlow = !this.session.hunt && cell.treasureIdx >= 0 && partiallyUncoveredSet.has(cell.treasureIdx)

      if (item.currentLayer !== cell.layers || item.currentDmg !== dmg || item.currentHint !== hintGlow) {
        item.currentLayer = cell.layers
        item.currentDmg = dmg
        item.currentHint = hintGlow
        const lIdx = Math.max(0, Math.min(3, cell.layers - 1))
        body.material = this._getStrataMaterialArray(realm.id, lIdx, strataHex[lIdx], dmg, hintGlow)
      }

      if (specialProp) {
        if (cell.special === 'gold') {
          specialProp.position.y = actualTopY + 0.02
        } else if (cell.special === 'bomb') {
          specialProp.position.y = actualTopY + 0.22
          const pulse = 1 + Math.sin(this.time * 6 + cell.seed * 6) * 0.1
          specialProp.scale.setScalar(pulse)
          specialProp.rotation.y = this.time * 1.1
        } else if (cell.special === 'time') {
          specialProp.position.y = actualTopY + 0.32 + Math.sin(this.time * 3.5 + cell.seed * 5) * 0.08
          specialProp.rotation.y = this.time * 2.2
        }
      }
    }
  }

  // Exact 3D block surface raycast first (zero parallax offset on tall strata), fallback to pit plane
  pickGridFromRay(raycaster) {
    const blockHits = raycaster.intersectObjects(this.blocksGroup.children, true)
    for (const h of blockHits) {
      if (!h.object.visible || !h.object.parent.visible) continue
      const { gx, gy } = this.worldToGrid(h.point.x, h.point.z)
      if (gx >= -0.25 && gx <= this.cols + 0.25 && gy >= -0.25 && gy <= this.rows + 0.25) {
        return {
          gx: Math.max(0, Math.min(this.cols, gx)),
          gy: Math.max(0, Math.min(this.rows, gy))
        }
      }
    }
    const hits = raycaster.intersectObject(this.hitPlane)
    if (!hits.length) return null
    const pt = hits[0].point
    const { gx, gy } = this.worldToGrid(pt.x, pt.z)
    if (gx < -0.3 || gx > this.cols + 0.3 || gy < -0.3 || gy > this.rows + 0.3) return null
    return {
      gx: Math.max(0, Math.min(this.cols, gx)),
      gy: Math.max(0, Math.min(this.rows, gy))
    }
  }

  update(dt, { isTitle = false } = {}) {
    this.time += dt

    this.islandGroup.position.y = isTitle ? Math.sin(this.time * 1.1) * 0.12 : 0
    this.blocksGroup.position.y = this.islandGroup.position.y
    this.buriedGroup.position.y = this.islandGroup.position.y

    this.heroGroup.visible = isTitle
    if (isTitle && this.heroTreasure) {
      this.heroTreasure.rotation.y = this.time * 0.75
      this.heroTreasure.position.y = 1.48 + Math.sin(this.time * 2.1) * 0.14
      this.heroTreasure.userData.animate?.(this.time)
      if (this.heroHalo) {
        this.heroHalo.position.y = this.heroTreasure.position.y - 0.08
        this.heroHalo.rotation.z = this.time * 0.6
      }
    }

    for (const prop of this.islandProps) {
      const { kind, baseY, phase } = prop.userData
      if (kind === 'bob') {
        prop.position.y = baseY + Math.sin(this.time * 1.3 + phase) * 0.14
      } else if (kind === 'spinBob') {
        prop.position.y = baseY + Math.sin(this.time * 2.4 + phase) * 0.09
        prop.rotation.y = this.time * 1.5 + phase
      } else if (kind === 'orbitRing') {
        prop.rotation.z = this.time * 0.25
      }
    }

    const posAttr = this.motes.geometry.attributes.position
    for (let i = 0; i < this.moteSeeds.length; i++) {
      const s = this.moteSeeds[i]
      let y = posAttr.getY(i) + s.speed * dt
      if (y > 4.6) y = -1.4
      posAttr.setXYZ(
        i,
        s.baseX + Math.sin(this.time * 0.8 + s.phase) * 0.32,
        y,
        s.baseZ + Math.cos(this.time * 0.7 + s.phase) * 0.32
      )
    }
    posAttr.needsUpdate = true

    if (!this.session) return

    this._syncBlockGeometry(dt)

    // Sync buried & unearthing 3D treasures — strictly hidden until at least 1 cell is dug open!
    const radarLevel = this.session.stats.radarLevel
    for (const entry of this.buriedEntries) {
      if (entry.unearthAge >= 0) {
        entry.unearthAge += dt
        entry.showcaseMesh.userData.animate?.(this.time)
        const p = Math.min(1, entry.unearthAge / 1.15)
        const lift = Math.sin(p * Math.PI * 0.72) * 3.0 + p * 1.1
        entry.showcaseMesh.position.set(entry.basePos.x, 0.1 + lift, entry.basePos.z)
        entry.showcaseMesh.rotation.y = entry.unearthAge * 5.2
        const sc = 1.25 * (1 + Math.sin(p * Math.PI) * 0.55) * (p > 0.8 ? Math.max(0.01, (1 - p) * 5) : 1)
        entry.showcaseMesh.scale.setScalar(sc)
        entry.plate.material.opacity = Math.max(0, 0.45 * (1 - p * 1.6))
        entry.radarRing.material.opacity = 0
        if (p >= 1) {
          entry.showcaseMesh.visible = false
          entry.plate.visible = false
        }
      } else {
        const clearedCount = entry.placement.cells.filter(ci => this.session.cells[ci].cleared).length
        const isExposed = clearedCount > 0
        entry.buriedMesh.visible = isExposed
        entry.plate.visible = isExposed
        if (isExposed && !entry.exposedAnnounced) {
          entry.exposedAnnounced = true
          // Celebratory sparkle cue the first time you glimpse a buried treasure beneath the dirt!
          this._spawnWave(
            new THREE.Vector3(entry.basePos.x, 0.15, entry.basePos.z),
            1.4,
            entry.rarity.glow,
            0.42
          )
        }
        if (isExposed) {
          entry.plate.material.opacity = 0.32 + Math.sin(this.time * 5) * 0.16
        }

        if (radarLevel > 0 && this.session.state === 'running') {
          const cycle = (this.session.radarPhase * (0.7 + radarLevel * 0.14) + entry.placement.x * 0.31) % 1.4
          if (cycle < 1.0) {
            entry.radarRing.scale.setScalar(0.5 + cycle * 2.2)
            entry.radarRing.material.opacity = (1 - cycle) * (0.28 + radarLevel * 0.14)
          } else {
            entry.radarRing.material.opacity = 0
          }
        } else {
          entry.radarRing.material.opacity = 0
        }
      }
    }

    // 3D Pickaxe + Excavation cursor ring
    const showTool = !isTitle && this.session.state === 'running' && this.session.pointer.active
    this.cursorRing.visible = showTool
    this.pickaxe.visible = showTool
    this.pickSwing = Math.max(0, this.pickSwing - dt * 6.5)

    if (showTool) {
      const { gx, gy } = this.session.pointer
      const cell = this.session.cellAt(Math.floor(gx), Math.floor(gy))
      const surfaceY = cell && !cell.cleared ? cell.layers * LAYER_H + 0.06 : -CAVITY_DEPTH + 0.08
      const wp = this.gridToWorld(gx, gy, surfaceY)
      this.cursorRing.position.lerp(wp, Math.min(1, dt * 24))
      this.cursorRing.scale.setScalar(this.session.stats.digRadius)
      this.cursorRing.rotation.z = this.time * 1.4

      this.cursorLight.position.set(wp.x, wp.y + 1.3, wp.z)
      this.cursorLight.intensity = 2.4

      this.pickaxe.position.set(wp.x + 0.52, wp.y + 0.65, wp.z + 0.25)
      const swingAngle = Math.sin(this.pickSwing * Math.PI) * 0.95
      this.pickaxe.rotation.set(0.15, -0.55, 0.38 + swingAngle)
    } else {
      this.cursorLight.intensity = 0
    }

    for (const dm of this.droneMeshes) {
      const wp = this.gridToWorld(dm.data.gx, dm.data.gy, 1.7 + Math.sin(this.time * 4 + dm.data.gx) * 0.14)
      dm.mesh.position.lerp(wp, Math.min(1, dt * 12))
      dm.mesh.rotation.y = this.time * 2.4
      if (dm.mesh.userData.halo) {
        dm.mesh.userData.halo.rotation.z = -this.time * 4
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]
      d.age += dt
      d.vy -= 14.5 * dt
      d.mesh.position.x += d.vx * dt
      d.mesh.position.y += d.vy * dt
      d.mesh.position.z += d.vz * dt
      if (d.mesh.position.y < -CAVITY_DEPTH + 0.08) {
        d.mesh.position.y = -CAVITY_DEPTH + 0.08
        d.vy *= -0.35
        d.vx *= 0.72
        d.vz *= 0.72
      }
      d.mesh.rotation.x += d.rx * dt
      d.mesh.rotation.y += d.ry * dt
      const fade = Math.max(0.01, 1 - d.age / d.life)
      d.mesh.scale.setScalar(fade * 0.9)
      if (d.age >= d.life) {
        this.fxGroup.remove(d.mesh)
        this.debris.splice(i, 1)
      }
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      w.age += dt
      const p = w.age / w.life
      w.mesh.scale.setScalar(0.2 + p * w.maxRadius)
      w.mesh.material.opacity = Math.max(0, (1 - p) * 0.9)
      if (p >= 1) {
        this.fxGroup.remove(w.mesh)
        w.mesh.geometry.dispose()
        w.mesh.material.dispose()
        this.waves.splice(i, 1)
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i]
      b.age += dt
      b.line.material.opacity = Math.max(0, 1 - b.age / b.life)
      if (b.age >= b.life) {
        this.fxGroup.remove(b.line)
        b.line.geometry.dispose()
        b.line.material.dispose()
        this.beams.splice(i, 1)
      }
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i]
      pl.age += dt
      const p = pl.age / pl.life
      pl.mesh.scale.set(1 + p * 0.8, 1, 1 + p * 0.8)
      pl.mesh.material.opacity = Math.max(0, 0.6 * (1 - p))
      if (p >= 1) {
        this.fxGroup.remove(pl.mesh)
        pl.mesh.geometry.dispose()
        pl.mesh.material.dispose()
        this.pillars.splice(i, 1)
      }
    }
  }
}
