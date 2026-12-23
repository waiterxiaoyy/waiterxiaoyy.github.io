import * as THREE from 'three'

// Shared PBR materials for authentic gleaming treasure craft
function makeMaterials() {
  return {
    gold: new THREE.MeshStandardMaterial({ color: 0xf7c957, metalness: 0.9, roughness: 0.2 }),
    roseGold: new THREE.MeshStandardMaterial({ color: 0xe89b6d, metalness: 0.88, roughness: 0.24 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xdbe5f2, metalness: 0.92, roughness: 0.18 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xb67a42, metalness: 0.82, roughness: 0.34 }),
    obsidian: new THREE.MeshStandardMaterial({ color: 0x231d29, metalness: 0.45, roughness: 0.22 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6b4428, metalness: 0.08, roughness: 0.65 }),
    ivory: new THREE.MeshStandardMaterial({ color: 0xf6ebd4, metalness: 0.1, roughness: 0.32 }),
    coral: new THREE.MeshStandardMaterial({ color: 0xf26457, metalness: 0.12, roughness: 0.35, emissive: 0x3b110d, emissiveIntensity: 0.3 }),
    emerald: new THREE.MeshStandardMaterial({ color: 0x26d99a, metalness: 0.25, roughness: 0.12, emissive: 0x0d704c, emissiveIntensity: 0.55 }),
    ruby: new THREE.MeshStandardMaterial({ color: 0xff3b58, metalness: 0.22, roughness: 0.12, emissive: 0x991224, emissiveIntensity: 0.65 }),
    sapphire: new THREE.MeshStandardMaterial({ color: 0x2ea6ff, metalness: 0.25, roughness: 0.1, emissive: 0x0c4c99, emissiveIntensity: 0.62 }),
    amethyst: new THREE.MeshStandardMaterial({ color: 0xb76bff, metalness: 0.25, roughness: 0.12, emissive: 0x5c2299, emissiveIntensity: 0.65 }),
    amberFlame: new THREE.MeshStandardMaterial({ color: 0xffb845, metalness: 0.15, roughness: 0.15, emissive: 0xff6e1a, emissiveIntensity: 0.95 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x70f8ff, metalness: 0.2, roughness: 0.1, emissive: 0x21c4d9, emissiveIntensity: 0.85 })
  }
}

let cachedMats = null
function mats() {
  if (!cachedMats) cachedMats = makeMaterials()
  return cachedMats
}

// Create a custom 3D sculpture for each of the 16 fantasy treasures!
// Normalized so the mesh fits roughly within a 1.0 x 1.0 x 1.0 bounding volume centered at y = 0.5.
export function createTreasureMesh(treasureId) {
  const M = mats()
  const g = new THREE.Group()
  g.name = `treasure_${treasureId}`

  switch (treasureId) {
    case 'star_coin': {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 28), M.gold)
      coin.rotation.x = Math.PI / 2
      coin.position.y = 0.48
      g.add(coin)

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.045, 10, 28), M.roseGold)
      rim.position.y = 0.48
      g.add(rim)

      // A raised compass rose over a recessed enamel field, on both faces.
      const face = new THREE.Group()
      face.position.set(0,.48,.051)
      face.add(new THREE.Mesh(new THREE.CircleGeometry(.358,48),M.obsidian))
      for(const r of [.345,.305,.135]){
        const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.009,6,48),M.gold)
        ring.position.z=.008
        face.add(ring)
      }
      const rose=new THREE.Shape()
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8, r=i%2?.105:i%4?.213:.288
        const x=r*Math.sin(a), y=r*Math.cos(a)
        if(i)rose.lineTo(x,y)
        else rose.moveTo(x,y)
      }
      rose.closePath()
      face.add(new THREE.Mesh(new THREE.ExtrudeGeometry(rose,{depth:.018,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),M.gold))
      const gem=new THREE.Mesh(new THREE.IcosahedronGeometry(.108),M.emerald)
      gem.position.z=.055
      face.add(gem)
      const studs=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.018),M.ivory,32)
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        studs.setMatrixAt(i,new THREE.Matrix4().makeTranslation(.325*Math.sin(a),.325*Math.cos(a),.012))
      }
      face.add(studs)
      const reverse=face.clone()
      reverse.rotation.y=Math.PI
      reverse.position.z=-.051
      g.add(face,reverse)
      break
    }

    case 'emerald_chalice': {
      // Base + stem + emerald cup + gold rim
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.12, 18), M.gold)
      base.position.y = 0.08
      g.add(base)

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.34, 14), M.gold)
      stem.position.y = 0.28
      g.add(stem)

      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), M.roseGold)
      knot.position.y = 0.29
      g.add(knot)

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 0.4, 20), M.emerald)
      cup.position.y = 0.62
      g.add(cup)

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 10, 24), M.gold)
      rim.rotation.x = Math.PI / 2
      rim.position.y = 0.82
      g.add(rim)

      // Floating glowing dewdrop inside cup
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), M.cyanGlow)
      drop.position.y = 0.86
      g.add(drop)
      g.userData.animate = t => {
        drop.position.y = 0.86 + Math.sin(t * 3.2) * 0.05
        drop.rotation.y = t * 2
      }
      break
    }

    case 'elven_flute': {
      const holder = new THREE.Group()
      holder.position.y = 0.44
      holder.rotation.z = 0.38
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 1.05, 16), M.silver)
      body.rotation.z = Math.PI / 2
      holder.add(body)

      for (let i = -2; i <= 2; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16), M.gold)
        ring.rotation.y = Math.PI / 2
        ring.position.x = i * 0.19
        holder.add(ring)
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), M.emerald)
      gem.position.set(0.48, 0.04, 0)
      holder.add(gem)
      g.add(holder)
      break
    }

    case 'forest_heart': {
      // Sculpted emerald octahedron cradled smoothly inside a golden filigree collar & nested rings
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.14, 12), M.gold)
      base.position.y = 0.08
      g.add(base)

      const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.16, 8), M.gold)
      calyx.position.y = 0.21
      g.add(calyx)

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 1), M.emerald)
      core.scale.set(0.92, 1.2, 0.92)
      core.position.y = 0.56
      g.add(core)

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.032, 12, 32), M.gold)
      ring1.position.y = 0.56
      ring1.rotation.x = 0.55
      g.add(ring1)

      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.025, 12, 32), M.roseGold)
      ring2.position.y = 0.56
      ring2.rotation.y = 0.9
      ring2.rotation.x = -0.55
      g.add(ring2)

      g.userData.animate = t => {
        ring1.rotation.z = t * 1.1
        ring2.rotation.x = -0.55 + t * 0.75
        const pulse = 1 + Math.sin(t * 3) * 0.04
        core.scale.set(0.92 * pulse, 1.2 * pulse, 0.92 * pulse)
      }
      break
    }

    case 'obsidian_crest': {
      const slab = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), M.obsidian)
      slab.scale.set(0.95, 1.05, 0.38)
      slab.position.y = 0.48
      g.add(slab)

      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 4), M.gold)
      frame.position.y = 0.48
      g.add(frame)

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), M.amberFlame)
      core.position.set(0, 0.48, 0.08)
      g.add(core)
      break
    }

    case 'dragon_aegis': {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.14, 6), M.gold)
      shield.rotation.x = Math.PI / 2
      shield.position.y = 0.52
      g.add(shield)

      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.17, 6), M.obsidian)
      plate.rotation.x = Math.PI / 2
      plate.position.y = 0.52
      g.add(plate)

      const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), M.ruby)
      boss.position.set(0, 0.52, 0.12)
      g.add(boss)

      // Corner horn spikes
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), M.roseGold)
        spike.position.set(Math.cos(a) * 0.42, 0.52 + Math.sin(a) * 0.42, 0)
        spike.rotation.z = a - Math.PI / 2
        g.add(spike)
      }
      break
    }

    case 'molten_crown': {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.24, 20, 1, false), M.gold)
      band.position.y = 0.3
      g.add(band)

      const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.ruby)
      cushion.position.y = 0.34
      g.add(cushion)

      const spires = 7
      for (let i = 0; i < spires; i++) {
        const a = (i / spires) * Math.PI * 2
        const tall = i % 2 === 0 ? 0.34 : 0.22
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.075, tall, 5), M.gold)
        spire.position.set(Math.cos(a) * 0.34, 0.42 + tall * 0.45, Math.sin(a) * 0.34)
        g.add(spire)
        if (i % 2 === 0) {
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), M.amberFlame)
          gem.position.set(Math.cos(a) * 0.36, 0.3, Math.sin(a) * 0.36)
          g.add(gem)
        }
      }
      break
    }

    case 'phoenix_lantern': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 8), M.gold)
      base.position.y = 0.1
      g.add(base)

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 8), M.gold)
      roof.position.y = 0.84
      g.add(roof)

      const finial = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 16), M.gold)
      finial.position.y = 0.99
      g.add(finial)

      // 4 gold ribs forming cage
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 8), M.roseGold)
        rib.position.set(Math.cos(a) * 0.23, 0.44, Math.sin(a) * 0.23)
        g.add(rib)
      }

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), M.amberFlame)
      flame.scale.set(0.8, 1.35, 0.8)
      flame.position.y = 0.45
      g.add(flame)

      g.userData.animate = t => {
        flame.position.y = 0.45 + Math.sin(t * 5) * 0.04
        flame.scale.set(0.8 + Math.sin(t * 7) * 0.06, 1.35 + Math.cos(t * 6) * 0.1, 0.8)
        flame.rotation.y = t * 2.4
      }
      break
    }

    case 'coral_compass': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 24), M.gold)
      body.position.y = 0.44
      body.rotation.x = 0.45
      g.add(body)

      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.13, 24), M.ivory)
      face.position.y = 0.44
      face.rotation.x = 0.45
      g.add(face)

      const coralRing = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.045, 10, 24), M.coral)
      coralRing.position.y = 0.44
      coralRing.rotation.x = Math.PI / 2 + 0.45
      g.add(coralRing)

      const needle = new THREE.Group()
      needle.position.y = 0.48
      needle.rotation.x = 0.45
      const north = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), M.ruby)
      north.rotation.x = -Math.PI / 2
      north.position.z = -0.13
      needle.add(north)
      const south = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), M.sapphire)
      south.rotation.x = Math.PI / 2
      south.position.z = 0.13
      needle.add(south)
      g.add(needle)

      g.userData.animate = t => {
        needle.rotation.y = Math.sin(t * 2.2) * 0.7
      }
      break
    }

    case 'gilded_anchor': {
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.76, 12), M.gold)
      shank.position.y = 0.5
      g.add(shank)

      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.09), M.gold)
      cross.position.y = 0.7
      g.add(cross)

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 10, 18), M.gold)
      ring.position.y = 0.92
      g.add(ring)

      const flukeArc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 10, 20, Math.PI), M.gold)
      flukeArc.rotation.z = Math.PI
      flukeArc.position.y = 0.44
      g.add(flukeArc)

      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), M.cyanGlow)
      pearl.position.y = 0.44
      g.add(pearl)
      break
    }

    case 'siren_harp': {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 24, Math.PI * 1.45), M.gold)
      frame.position.set(0, 0.5, 0)
      frame.rotation.z = -Math.PI * 0.25
      g.add(frame)

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.1, 14), M.roseGold)
      base.position.y = 0.1
      g.add(base)

      for (let i = -2; i <= 2; i++) {
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.56 - Math.abs(i) * 0.07, 6), M.cyanGlow)
        str.position.set(i * 0.09, 0.48, 0)
        g.add(str)
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), M.sapphire)
      gem.position.set(0.22, 0.82, 0)
      g.add(gem)
      break
    }

    case 'abyssal_tear': {
      const tear = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), M.sapphire)
      tear.scale.set(0.86, 1.32, 0.86)
      tear.position.y = 0.54
      g.add(tear)

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 10, 28), M.silver)
      halo.position.y = 0.52
      halo.rotation.x = Math.PI / 2 - 0.35
      g.add(halo)

      const orbitDrops = []
      for (let i = 0; i < 3; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), M.cyanGlow)
        g.add(d)
        orbitDrops.push(d)
      }
      g.userData.animate = t => {
        halo.rotation.z = t * 1.2
        orbitDrops.forEach((d, i) => {
          const a = t * 2 + (i * Math.PI * 2) / 3
          d.position.set(Math.cos(a) * 0.45, 0.52 + Math.sin(a * 1.5) * 0.15, Math.sin(a) * 0.45)
        })
      }
      break
    }

    case 'astral_astrolabe': {
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.032, 10, 30), M.gold)
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 10, 26), M.silver)
      const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 10, 22), M.roseGold)
      const star = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), M.amethyst)
      ;[r1, r2, r3, star].forEach(m => {
        m.position.y = 0.54
        g.add(m)
      })
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.16, 14), M.gold)
      stand.position.y = 0.09
      g.add(stand)

      g.userData.animate = t => {
        r1.rotation.y = t * 0.9
        r1.rotation.x = 0.35
        r2.rotation.x = t * 1.3
        r2.rotation.z = t * 0.6
        r3.rotation.y = -t * 1.8
        r3.rotation.x = t * 0.9
      }
      break
    }

    case 'lunar_grimoire': {
      const book = new THREE.Group()
      book.position.y = 0.46
      book.rotation.x = 0.32

      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.52), M.obsidian)
      book.add(cover)
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.45), M.ivory)
      pages.position.y = 0.02
      book.add(pages)
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.05, 0.55), M.gold)
      trim.position.y = -0.02
      book.add(trim)

      const moon = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 22, Math.PI * 1.4), M.cyanGlow)
      moon.position.y = 0.36
      book.add(moon)
      g.add(book)

      g.userData.animate = t => {
        moon.position.y = 0.36 + Math.sin(t * 2.8) * 0.06
        moon.rotation.y = t * 1.6
      }
      break
    }

    case 'solar_blade': {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 4), M.gold)
      blade.scale.set(1, 1, 0.32)
      blade.position.y = 0.68
      g.add(blade)

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.11), M.roseGold)
      guard.position.y = 0.34
      g.add(guard)

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.24, 10), M.obsidian)
      hilt.position.y = 0.18
      g.add(hilt)

      const sunGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), M.amberFlame)
      sunGem.position.set(0, 0.34, 0.05)
      g.add(sunGem)
      break
    }

    case 'genesis_core':
    default: {
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), M.amethyst)
      core.position.y = 0.55
      g.add(core)

      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 10, 32), M.gold)
      halo1.position.y = 0.55
      g.add(halo1)

      const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.026, 10, 32), M.cyanGlow)
      halo2.position.y = 0.55
      g.add(halo2)

      const shards = []
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), i % 2 === 0 ? M.amberFlame : M.cyanGlow)
        g.add(s)
        shards.push(s)
      }
      g.userData.animate = t => {
        core.rotation.y = t * 1.2
        core.rotation.x = t * 0.7
        halo1.rotation.x = Math.PI / 3 + t * 0.9
        halo1.rotation.y = t * 0.6
        halo2.rotation.x = -Math.PI / 3 - t * 0.8
        halo2.rotation.z = t * 1.1
        shards.forEach((s, i) => {
          const a = t * 2.2 + (i * Math.PI) / 2
          s.position.set(Math.cos(a) * 0.48, 0.55 + Math.sin(t * 3 + i) * 0.14, Math.sin(a) * 0.48)
          s.rotation.y = t * 3
        })
      }
      break
    }
  }

  g.traverse(child => {
    if (child.isMesh) {
      child.castShadow = true
      child.receiveShadow = true
    }
  })

  return g
}

// 3D Crystal Pickaxe (寻宝灵镐) that swings dynamically over the pit!
export function createPickaxeMesh() {
  const M = mats()
  const g = new THREE.Group()

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.95, 10), M.wood)
  handle.position.y = 0.46
  g.add(handle)

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), M.gold)
  pommel.position.y = 0.02
  g.add(pommel)

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.18, 10), M.gold)
  collar.position.y = 0.88
  g.add(collar)

  // Curved twin crystal-gold pick blades
  const leftBlade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 4), M.gold)
  leftBlade.rotation.z = Math.PI * 0.58
  leftBlade.position.set(-0.24, 0.84, 0)
  g.add(leftBlade)

  const rightBlade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.48, 4), M.cyanGlow)
  rightBlade.rotation.z = -Math.PI * 0.58
  rightBlade.position.set(0.24, 0.84, 0)
  g.add(rightBlade)

  const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), M.amberFlame)
  crownGem.position.y = 0.99
  g.add(crownGem)

  g.traverse(c => {
    if (c.isMesh) c.castShadow = true
  })
  return g
}

// 3D Floating Treasure Drone (灵傀助手)
export function createDroneMesh() {
  const M = mats()
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), M.gold)
  g.add(body)
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), M.cyanGlow)
  core.position.z = 0.14
  g.add(core)
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 20), M.cyanGlow)
  halo.rotation.x = Math.PI / 2
  g.add(halo)
  g.userData.halo = halo
  return g
}
