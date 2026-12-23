import * as THREE from 'three'
import { SKILLS, SKILL_BY_ID, BRANCHES, skillCost, isSkillUnlocked } from '../data/skills.js'

const UNIT = 1.48

// 3D Arcane Upgrade Orrery (宝具星盘)
export class OrreryScene3D {
  constructor() {
    this.group = new THREE.Group()
    this.group.visible = false
    this.time = 0

    this.panX = 0
    this.panZ = 0
    this.targetPanX = 0
    this.targetPanZ = 0
    this.selectedId = SKILLS[0].id

    this.hemi = new THREE.HemisphereLight(0xd9e4ff, 0x241a35, 1.05)
    this.key = new THREE.DirectionalLight(0xffe7b3, 1.9)
    this.key.position.set(5, 11, 6)
    this.rim = new THREE.PointLight(0x88b4ff, 1.8, 20)
    this.rim.position.set(-4, 5, -5)
    this.group.add(this.hemi, this.key, this.rim)

    // Engraved celestial compass dial & rotating brass astrolabe rings beneath the skill constellation!
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3b152, metalness: 0.88, roughness: 0.25 })
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e2236, roughness: 0.65, metalness: 0.3 })

    const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.35, 48), slateMat)
    tableBase.position.y = -0.35
    this.group.add(tableBase)

    this.ringOuter = new THREE.Mesh(new THREE.TorusGeometry(7.9, 0.09, 10, 64), brassMat)
    this.ringOuter.rotation.x = Math.PI / 2
    this.ringOuter.position.y = -0.14
    this.group.add(this.ringOuter)

    this.ringMid = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.06, 10, 48), brassMat)
    this.ringMid.rotation.x = Math.PI / 2
    this.ringMid.position.y = -0.13
    this.group.add(this.ringMid)

    this.ringInner = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.045, 8, 36), brassMat)
    this.ringInner.rotation.x = Math.PI / 2
    this.ringInner.position.y = -0.12
    this.group.add(this.ringInner)

    // Build 3D nodes & conduits
    this.nodes = new Map()
    this.links = []
    this.pickTargets = []
    this.sparks = []
    this.sparkGeo = new THREE.OctahedronGeometry(0.1, 0)
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe46b })
    this.fxGroup = new THREE.Group()
    this.group.add(this.fxGroup)

    this._buildGraph()

    // Golden selection halo
    this.selectHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.055, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe46b })
    )
    this.selectHalo.rotation.x = Math.PI / 2
    this.selectHalo.position.y = 0.32
    this.group.add(this.selectHalo)
  }

  _buildGraph() {
    const stoneBaseMat = new THREE.MeshStandardMaterial({ color: 0x383e54, roughness: 0.55, metalness: 0.25 })
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe8ba5a, metalness: 0.88, roughness: 0.22 })

    // 3D conduits between parent & child skills
    for (const skill of SKILLS) {
      for (const reqId of skill.requires) {
        const parent = SKILL_BY_ID[reqId]
        if (!parent) continue
        const p1 = new THREE.Vector3(parent.gx * UNIT, 0.08, parent.gy * UNIT)
        const p2 = new THREE.Vector3(skill.gx * UNIT, 0.08, skill.gy * UNIT)
        const dist = p1.distanceTo(p2)
        const mat = new THREE.MeshStandardMaterial({
          color: 0x3d435a,
          emissive: 0x000000,
          metalness: 0.5,
          roughness: 0.35
        })
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, dist, 8), mat)
        cyl.position.copy(p1).lerp(p2, 0.5)
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize())
        this.group.add(cyl)
        this.links.push({ mesh: cyl, mat, skill, parent })
      }
    }

    // 3D beveled gemstone pedestals for each skill
    for (const skill of SKILLS) {
      const branch = BRANCHES[skill.branch] || BRANCHES.pick
      const isRealm = skill.branch === 'realms'
      const pos = new THREE.Vector3(skill.gx * UNIT, 0, skill.gy * UNIT)

      const root = new THREE.Group()
      root.position.copy(pos)

      const pedMat = stoneBaseMat.clone()
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(isRealm ? 0.5 : 0.44, isRealm ? 0.58 : 0.52, 0.28, isRealm ? 8 : 6),
        pedMat
      )
      ped.position.y = 0.14
      root.add(ped)

      const rim = new THREE.Mesh(new THREE.TorusGeometry(isRealm ? 0.49 : 0.43, 0.04, 8, 24), brassMat.clone())
      rim.rotation.x = Math.PI / 2
      rim.position.y = 0.28
      root.add(rim)

      // Floating crystal emblem unique per branch
      const crystalGeo =
        skill.branch === 'pick'
          ? new THREE.OctahedronGeometry(0.26, 0)
          : skill.branch === 'scout'
            ? new THREE.ConeGeometry(0.24, 0.46, 6)
            : skill.branch === 'vault'
              ? new THREE.DodecahedronGeometry(0.24, 0)
              : new THREE.IcosahedronGeometry(0.29, 0)
      const crystalMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(branch.color),
        emissive: new THREE.Color(branch.color),
        emissiveIntensity: 0.35,
        metalness: 0.35,
        roughness: 0.18
      })
      const crystal = new THREE.Mesh(crystalGeo, crystalMat)
      crystal.position.y = 0.66
      root.add(crystal)

      // Pulsing affordable beacon ring
      const beacon = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.68, 28),
        new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
      )
      beacon.rotation.x = -Math.PI / 2
      beacon.position.y = 0.06
      root.add(beacon)

      // Tap hitbox
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 1.2, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      )
      hit.position.y = 0.5
      hit.userData.skillId = skill.id
      root.add(hit)
      this.pickTargets.push(hit)

      this.group.add(root)
      this.nodes.set(skill.id, {
        skill,
        branch,
        root,
        pedMat,
        rimMat: rim.material,
        crystal,
        crystalMat,
        beacon,
        status: 'locked'
      })
    }
  }

  syncState(state) {
    for (const link of this.links) {
      const parentOwned = (state.skills[link.parent.id] || 0) > 0
      const childOwned = (state.skills[link.skill.id] || 0) > 0
      const col = childOwned ? 0xf5c852 : parentOwned ? 0x67b3a8 : 0x2f354a
      link.mat.color.setHex(col)
      link.mat.emissive.setHex(childOwned ? 0x8f5b0c : parentOwned ? 0x16423d : 0x000000)
      link.mat.emissiveIntensity = childOwned ? 0.7 : 0.3
    }

    for (const [id, n] of this.nodes.entries()) {
      const lv = state.skills[id] || 0
      const maxed = lv >= n.skill.maxLevel
      const unlocked = isSkillUnlocked(n.skill, state.skills)
      const cost = skillCost(n.skill, lv)
      const affordable = unlocked && !maxed && state.coins >= cost

      n.status = maxed ? 'maxed' : affordable ? 'affordable' : unlocked ? 'unlocked' : 'locked'
      const bCol = new THREE.Color(n.branch.color)

      if (n.status === 'locked') {
        n.pedMat.color.setHex(0x282e45)
        n.rimMat.color.setHex(0x6b7496)
        n.crystalMat.color.setHex(0x626c8f)
        n.crystalMat.emissive.setHex(0x131726)
        n.crystalMat.emissiveIntensity = 0.25
        n.beacon.material.opacity = 0
      } else if (n.status === 'maxed') {
        n.pedMat.color.setHex(0x524024)
        n.rimMat.color.setHex(0xffe066)
        n.crystalMat.color.setHex(0xffe680)
        n.crystalMat.emissive.setHex(0xd99b1e)
        n.crystalMat.emissiveIntensity = 0.85
        n.beacon.material.opacity = 0.28
        n.beacon.material.color.setHex(0x69f2c8)
      } else if (n.status === 'affordable') {
        n.pedMat.color.setHex(0x3f435e)
        n.rimMat.color.setHex(0xffdb66)
        n.crystalMat.color.copy(bCol)
        n.crystalMat.emissive.copy(bCol)
        n.crystalMat.emissiveIntensity = 0.85
        n.beacon.material.color.setHex(0xffe46b)
      } else {
        n.pedMat.color.setHex(0x31374d)
        n.rimMat.color.copy(bCol)
        n.crystalMat.color.copy(bCol).multiplyScalar(0.75)
        n.crystalMat.emissive.copy(bCol)
        n.crystalMat.emissiveIntensity = 0.25
        n.beacon.material.opacity = 0
      }
    }
  }

  burstUpgrade(skillId) {
    const n = this.nodes.get(skillId)
    if (!n) return
    const origin = n.root.position.clone().add(new THREE.Vector3(0, 0.7, 0))
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(this.sparkGeo, this.sparkMat)
      m.position.copy(origin)
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.2
      const sp = 2.2 + Math.random() * 2.5
      this.fxGroup.add(m)
      this.sparks.push({
        mesh: m,
        vx: Math.cos(a) * sp,
        vy: 2.2 + Math.random() * 2.6,
        vz: Math.sin(a) * sp,
        age: 0,
        life: 0.65
      })
    }
  }

  selectSkill(skillId, centerCamera = false) {
    if (!this.nodes.has(skillId)) return
    this.selectedId = skillId
    if (centerCamera) {
      const n = this.nodes.get(skillId)
      this.targetPanX = Math.max(-7.2, Math.min(7.2, n.root.position.x))
      this.targetPanZ = Math.max(-5.5, Math.min(5.5, n.root.position.z))
    }
  }

  dragPan(deltaX, deltaY) {
    this.targetPanX = Math.max(-7.5, Math.min(7.5, this.targetPanX - deltaX * 0.016))
    this.targetPanZ = Math.max(-5.8, Math.min(5.8, this.targetPanZ - deltaY * 0.016))
  }

  pickNode(raycaster) {
    const hits = raycaster.intersectObjects(this.pickTargets, false)
    if (!hits.length) return null
    return hits[0].object.userData.skillId || null
  }

  getCameraTarget() {
    return {
      pos: new THREE.Vector3(this.panX, 7.8, this.panZ + 6.4),
      lookAt: new THREE.Vector3(this.panX, 0.25, this.panZ + 0.2)
    }
  }

  update(dt) {
    this.time += dt
    this.panX += (this.targetPanX - this.panX) * Math.min(1, dt * 10)
    this.panZ += (this.targetPanZ - this.panZ) * Math.min(1, dt * 10)

    this.ringOuter.rotation.z = this.time * 0.08
    this.ringMid.rotation.z = -this.time * 0.13
    this.ringInner.rotation.z = this.time * 0.2

    for (const [id, n] of this.nodes.entries()) {
      const active = n.status !== 'locked'
      n.crystal.rotation.y = this.time * (active ? 1.5 : 0.35) + n.skill.gx
      n.crystal.position.y = (active ? 0.68 : 0.56) + Math.sin(this.time * 2.5 + n.skill.gx + n.skill.gy) * (active ? 0.07 : 0.02)
      if (n.status === 'affordable') {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 5 + n.skill.gx)
        n.beacon.material.opacity = 0.35 + pulse * 0.55
        n.beacon.scale.setScalar(0.95 + pulse * 0.24)
      }
      if (id === this.selectedId) {
        this.selectHalo.position.set(n.root.position.x, 0.31, n.root.position.z)
        this.selectHalo.scale.setScalar(1 + Math.sin(this.time * 4) * 0.06)
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i]
      sp.age += dt
      sp.vy -= 9 * dt
      sp.mesh.position.x += sp.vx * dt
      sp.mesh.position.y += sp.vy * dt
      sp.mesh.position.z += sp.vz * dt
      sp.mesh.scale.setScalar(Math.max(0.01, 1 - sp.age / sp.life))
      if (sp.age >= sp.life) {
        this.fxGroup.remove(sp.mesh)
        this.sparks.splice(i, 1)
      }
    }
  }
}
