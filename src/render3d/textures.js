import * as THREE from 'three'

// Warm golden-studio + sky PMREM environment map so PBR metallic gold & gems truly gleam
export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()

  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color(0x283244)

  const makePanel = (color, intensity, pos, scale, rot) => {
    const geo = new THREE.PlaneGeometry(scale[0], scale[1])
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    const m = new THREE.Mesh(geo, mat)
    m.position.set(...pos)
    m.rotation.set(...rot)
    envScene.add(m)
  }

  makePanel(0xfff1cc, 3.2, [4, 7, 5], [7, 7], [Math.PI / 3, -Math.PI / 5, 0])
  makePanel(0x7cc8ff, 1.8, [-6, 5, -3], [8, 6], [Math.PI / 4, Math.PI / 3, 0])
  makePanel(0xffaa44, 2.2, [0, 2, -7], [9, 4], [0, 0, 0])
  makePanel(0x4a3b2e, 0.9, [0, -6, 0], [16, 16], [-Math.PI / 2, 0, 0])

  const rt = pmrem.fromScene(envScene, 0.04)
  pmrem.dispose()
  return rt.texture
}

export function createSkyBackdropTexture(topHex, midHex, bottomHex) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, topHex)
  grad.addColorStop(0.55, midHex)
  grad.addColorStop(1, bottomHex)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 512)

  const glow = ctx.createRadialGradient(32, 130, 5, 32, 130, 160)
  glow.addColorStop(0, 'rgba(255, 240, 200, 0.16)')
  glow.addColorStop(1, 'rgba(255, 240, 200, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 64, 512)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeSeededRand(seed) {
  let s = Math.floor(seed * 9973) + 17
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function drawCracks(ctx, bctx, size, damageLevel, rand) {
  if (damageLevel <= 0) return
  const branches = damageLevel === 1 ? 3 : 6
  ctx.strokeStyle = 'rgba(20, 10, 6, 0.85)'
  ctx.lineCap = 'round'
  bctx.strokeStyle = '#0c0c0c'
  bctx.lineCap = 'round'

  for (let b = 0; b < branches; b++) {
    let cx = size * (0.36 + rand() * 0.28)
    let cy = size * (0.36 + rand() * 0.28)
    let angle = (b / branches) * Math.PI * 2 + rand() * 0.65
    const steps = damageLevel === 1 ? 3 : 5
    ctx.lineWidth = damageLevel === 1 ? 4.5 : 6.5
    bctx.lineWidth = ctx.lineWidth + 2
    ctx.beginPath()
    bctx.beginPath()
    ctx.moveTo(cx, cy)
    bctx.moveTo(cx, cy)
    for (let st = 0; st < steps; st++) {
      angle += (rand() - 0.5) * 0.95
      cx += Math.cos(angle) * (20 + rand() * 24)
      cy += Math.sin(angle) * (20 + rand() * 24)
      ctx.lineTo(cx, cy)
      bctx.lineTo(cx, cy)
    }
    ctx.stroke()
    bctx.stroke()
  }
}

// Sculpted top face of each 3D terrain block (carved bevel tile + subtle organic mineral grain — NO sideways stripes!)
export function createTopStrataTextures(hexColor, seed = 1, damageLevel = 0, hintGlow = false) {
  const size = 256
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const ctx = albedoCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bctx = bumpCanvas.getContext('2d')
  const rand = makeSeededRand(seed)

  ctx.fillStyle = hexColor
  ctx.fillRect(0, 0, size, size)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, size, size)

  // Soft sunlit center swell
  const rad = ctx.createRadialGradient(size * 0.45, size * 0.42, 12, size * 0.5, size * 0.5, size * 0.68)
  rad.addColorStop(0, 'rgba(255, 248, 224, 0.17)')
  rad.addColorStop(0.7, 'rgba(255, 248, 224, 0)')
  rad.addColorStop(1, 'rgba(12, 8, 5, 0.22)')
  ctx.fillStyle = rad
  ctx.fillRect(0, 0, size, size)

  // Natural carved stone patches / soft pebbles
  for (let i = 0; i < 65; i++) {
    const x = 16 + rand() * (size - 32)
    const y = 16 + rand() * (size - 32)
    const rx = 4 + rand() * 14
    const ry = 3 + rand() * 10
    const rot = rand() * Math.PI
    const bright = rand() > 0.5
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.fillStyle = bright ? 'rgba(255, 246, 222, 0.085)' : 'rgba(18, 12, 8, 0.11)'
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    bctx.save()
    bctx.translate(x, y)
    bctx.rotate(rot)
    bctx.fillStyle = bright ? 'rgba(210, 210, 210, 0.15)' : 'rgba(50, 50, 50, 0.15)'
    bctx.beginPath()
    bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    bctx.fill()
    bctx.restore()
  }

  // Soft chamfered stone rim highlight & shadow
  ctx.strokeStyle = hintGlow ? 'rgba(255, 232, 118, 0.92)' : 'rgba(255, 245, 216, 0.28)'
  ctx.lineWidth = hintGlow ? 14 : 9
  ctx.strokeRect(8, 8, size - 16, size - 16)

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)'
  ctx.lineWidth = 6
  ctx.strokeRect(2, 2, size - 4, size - 4)

  bctx.strokeStyle = '#d4d4d4'
  bctx.lineWidth = 10
  bctx.strokeRect(8, 8, size - 16, size - 16)
  bctx.strokeStyle = '#242424'
  bctx.lineWidth = 6
  bctx.strokeRect(2, 2, size - 4, size - 4)

  drawCracks(ctx, bctx, size, damageLevel, rand)

  const map = new THREE.CanvasTexture(albedoCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  return { map, bumpMap }
}

// Vertical cliff-side face of each 3D terrain block (layered sedimentary rock strata)
export function createSideStrataTextures(hexColor, seed = 1, damageLevel = 0) {
  const size = 256
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const ctx = albedoCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bctx = bumpCanvas.getContext('2d')
  const rand = makeSeededRand(seed + 13)

  ctx.fillStyle = hexColor
  ctx.fillRect(0, 0, size, size)
  // Slightly darken vertical cliff walls for strong ambient occlusion separation from top cap
  ctx.fillStyle = 'rgba(15, 10, 6, 0.22)'
  ctx.fillRect(0, 0, size, size)

  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, size, size)

  // Horizontal sedimentary rock strata bands
  for (let i = 0; i < 10; i++) {
    const y = (i / 10) * size + (rand() - 0.5) * 12
    const h = 10 + rand() * 18
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 206, 0.08)' : 'rgba(12, 8, 5, 0.16)'
    ctx.fillRect(0, y, size, h)
    bctx.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.18)' : 'rgba(35,35,35,0.18)'
    bctx.fillRect(0, y, size, h * 0.7)
  }

  // Darker vertical bottom shadow gradient for deep grounding
  const grad = ctx.createLinearGradient(0, 0, 0, size)
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.14)')
  grad.addColorStop(0.25, 'rgba(0, 0, 0, 0)')
  grad.addColorStop(1, 'rgba(10, 6, 4, 0.42)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  drawCracks(ctx, bctx, size, damageLevel, rand)

  const map = new THREE.CanvasTexture(albedoCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  return { map, bumpMap }
}

// Vault circular inlaid marble & brass floor texture
export function createVaultFloorTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const cx = size / 2
  const cy = size / 2

  const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.52)
  bg.addColorStop(0, '#4f4034')
  bg.addColorStop(0.55, '#3b2f27')
  bg.addColorStop(1, '#261d18')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  ctx.strokeStyle = 'rgba(255, 236, 204, 0.05)'
  ctx.lineWidth = 2
  for (let i = 0; i < 24; i++) {
    ctx.beginPath()
    ctx.moveTo(Math.random() * size, Math.random() * size)
    ctx.bezierCurveTo(
      Math.random() * size, Math.random() * size,
      Math.random() * size, Math.random() * size,
      Math.random() * size, Math.random() * size
    )
    ctx.stroke()
  }

  const rings = [58, 128, 188, 236]
  rings.forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(232, 186, 98, 0.45)' : 'rgba(232, 186, 98, 0.22)'
    ctx.lineWidth = idx === 2 ? 4 : 2
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  })

  ctx.strokeStyle = 'rgba(232, 186, 98, 0.2)'
  ctx.lineWidth = 2
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58)
    ctx.lineTo(cx + Math.cos(a) * 236, cy + Math.sin(a) * 236)
    ctx.stroke()
  }

  ctx.fillStyle = 'rgba(240, 194, 102, 0.48)'
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const rad = i % 2 === 0 ? 44 : 18
    const x = cx + Math.cos(a) * rad
    const y = cy + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createGlowTexture(innerRgba = 'rgba(255,244,205,1)', outerRgba = 'rgba(255,200,90,0)') {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
  g.addColorStop(0, innerRgba)
  g.addColorStop(0.35, innerRgba.replace(/[\d.]+\)$/, '0.55)'))
  g.addColorStop(1, outerRgba)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
