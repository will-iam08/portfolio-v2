import * as THREE from 'three'
import type { ExerciseId, HardwarePartId, Theme } from '../../types/portfolio'
import { buildHardware, makeCanvas, paintTexture } from './motionTrackHardware'
import type { OwnResource } from './motionTrackHardware'

const { clamp, euclideanModulo, lerp, smoothstep } = THREE.MathUtils
const digits = ['012345', '12', '01643', '01236', '5612', '05623', '056234', '012', '0123456', '051263']
const segments = [
  [18, 8, 91, 8], [101, 21, 101, 82], [101, 105, 101, 166],
  [91, 178, 18, 178], [8, 166, 8, 105], [8, 82, 8, 21], [18, 93, 91, 93],
]
const repDuration = 1.15
const repCountAt = 0.77
const heroDuration = 2.4
const syncDuration = 3.4
const springFrequency = 23

function bluetooth(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x - size * 0.36, y - size * 0.28)
  ctx.lineTo(x + size * 0.28, y + size * 0.24)
  ctx.lineTo(x, y + size * 0.49)
  ctx.lineTo(x, y - size * 0.49)
  ctx.lineTo(x + size * 0.28, y - size * 0.24)
  ctx.lineTo(x - size * 0.36, y + size * 0.28)
  ctx.stroke()
}

function drawOled(ctx: CanvasRenderingContext2D, reps: number, synced: boolean, phase: number, effort: number) {
  const background = ctx.createLinearGradient(0, 0, 320, 420)
  background.addColorStop(0, '#070b10')
  background.addColorStop(1, '#0d131c')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 320, 420)
  ctx.strokeStyle = '#8ca4bf26'
  ctx.lineWidth = 2
  ctx.strokeRect(14, 14, 292, 392)

  ctx.fillStyle = '#8ca4bf'
  ctx.globalAlpha = 0.17
  ctx.beginPath()
  for (let y = 56; y < 376; y += 8) {
    for (let x = 30; x < 296; x += 8) ctx.rect(x, y, 2, 2)
  }
  ctx.fill()
  ctx.globalAlpha = 1

  ctx.strokeStyle = synced ? '#5bb4ff' : '#43566c'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  bluetooth(ctx, 274, 51, 23)
  ctx.fillStyle = '#8ca4bf'
  ctx.fillRect(37, 51, 21, 3)

  for (const [column, digit] of String(reps).padStart(2, '0').split('').entries()) {
    const x = 40 + column * 132
    const y = 96
    ctx.lineWidth = 12
    ctx.lineCap = 'square'
    segments.forEach(([x1, y1, x2, y2], index) => {
      ctx.strokeStyle = digits[Number(digit)].includes(String(index)) ? '#eef6ff' : '#1d2734'
      ctx.beginPath()
      ctx.moveTo(x + x1, y + y1)
      ctx.lineTo(x + x2, y + y2)
      ctx.stroke()
    })
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i < reps ? '#cfe3fa' : '#1d2734'
    ctx.fillRect(39 + i * 21, 311, 12, 10)
  }
  ctx.strokeStyle = '#cfe3fa'
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let x = 38; x <= 282; x += 4) {
    const wave = Math.sin(x * 0.073 - phase) + 0.39 * Math.sin(x * 0.17 + phase * 1.5)
    const envelope = Math.sin((x - 38) / 244 * Math.PI)
    const y = 355 + wave * envelope * (7 + effort * 16)
    if (x === 38) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.font = '18px monospace'
  ctx.fillStyle = '#8ca4bf'
  ctx.textAlign = 'right'
  ctx.fillText('/12', 284, 391)
}

function studioEnvironment(own: OwnResource, compact = false) {
  const w = compact ? 256 : 512
  const h = compact ? 128 : 256
  const s = compact ? 0.5 : 1
  const map = paintTexture(own, w, h, ctx => {
    ctx.fillStyle = '#2c3138'
    ctx.fillRect(0, 0, w, h)
    const softboxes = [
      [89, 50, 113, 71, '#ffffff'],
      [349, 78, 62, 121, '#edf3fa'],
      [216, 100, 79, 35, '#dce3ec'],
      [450, 177, 62, 24, '#c0c9d4'],
    ] as const
    for (const [x, y, width, height, color] of softboxes) {
      ctx.shadowBlur = 22 * s
      ctx.shadowColor = color
      ctx.fillStyle = color
      ctx.fillRect(x * s, y * s, width * s, height * s)
    }
  })
  map.mapping = THREE.EquirectangularReflectionMapping
  return map
}

function makeGround(own: OwnResource) {
  const map = paintTexture(own, 128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 7, 64, 64, 64)
    gradient.addColorStop(0, '#ffffffee')
    gradient.addColorStop(0.52, '#ffffff65')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  const geometry = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const makePlane = () => new THREE.Mesh(geometry, own(new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  })))
  return { shadow: makePlane(), reflection: makePlane() }
}

function makeAxes(own: OwnResource) {
  const group = new THREE.Group()
  const shaft = own(new THREE.CylinderGeometry(0.011, 0.011, 0.72, 10))
  const head = own(new THREE.ConeGeometry(0.055, 0.13, 12))
  const up = new THREE.Vector3(0, 1, 0)
  const directions = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), up]
  const colors = ['#e05252', '#34b378', '#478be6']
  const materials: (THREE.MeshBasicMaterial | THREE.SpriteMaterial)[] = []
  const sweeps: THREE.Group[] = []
  const forward = new THREE.Vector3(0, 0, 1)
  const tracer = own(new THREE.SphereGeometry(0.039, 10, 8))
  for (const [index, direction] of directions.entries()) {
    const color = colors[index]
    const solid = own(new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false }))
    const line = new THREE.Mesh(shaft, solid)
    const arrow = new THREE.Mesh(head, solid)
    const axis = new THREE.Group()
    line.position.y = 0.36
    arrow.position.y = 0.785
    axis.add(line, arrow)
    axis.quaternion.setFromUnitVectors(up, direction)
    group.add(axis)

    const map = paintTexture(own, 64, 64, ctx => {
      ctx.font = 'bold 48px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color
      ctx.fillText('XYZ'[index], 32, 34)
    })
    const label = own(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
    const sprite = new THREE.Sprite(label)
    sprite.position.copy(direction).multiplyScalar(0.99)
    sprite.scale.setScalar(0.232)
    group.add(sprite)
    materials.push(solid, label)

    const orbit = new THREE.Group()
    orbit.quaternion.setFromUnitVectors(forward, direction)
    const sweep = new THREE.Group()
    const radius = 0.66 + index * 0.125
    const arc = own(new THREE.TorusGeometry(radius, 0.009, 6, 52, Math.PI * 1.45))
    const tip = new THREE.Mesh(tracer, solid)
    tip.position.x = radius
    sweep.add(new THREE.Mesh(arc, solid), tip)
    orbit.add(sweep)
    group.add(orbit)
    sweeps.push(sweep)
  }
  return { group, materials, sweeps }
}

const exerciseLabels: Record<ExerciseId, { title: string; baseBpm: number }> = {
  curls: { title: 'Bicep Curls', baseBpm: 76 },
  press: { title: 'Overhead Press', baseBpm: 88 },
  row: { title: 'Resistance Row', baseBpm: 82 },
}

function drawPhoneScreen(
  ctx: CanvasRenderingContext2D,
  reps: number,
  exercise: ExerciseId,
  bpm: number,
  synced: boolean,
  phase: number,
) {
  const w = 360
  const h = 660
  ctx.save()
  ctx.clearRect(0, 0, w, h)
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, 34)
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#090d14')
  bg.addColorStop(1, '#0e1520')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.clip()

  // Subtle top ambient wash
  const wash = ctx.createRadialGradient(180, 120, 12, 180, 120, 240)
  wash.addColorStop(0, 'rgba(56, 189, 248, 0.14)')
  wash.addColorStop(1, 'rgba(9, 13, 20, 0)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, w, 320)

  // Status bar + Dynamic Island
  ctx.fillStyle = '#030508'
  ctx.beginPath()
  ctx.roundRect(126, 18, 108, 24, 12)
  ctx.fill()
  ctx.fillStyle = '#d7e2f0'
  ctx.font = '600 17px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('9:41', 26, 36)
  // Battery icon
  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 1.6
  ctx.strokeRect(306, 23, 26, 13)
  ctx.fillStyle = '#34d399'
  ctx.fillRect(309, 26, 18, 7)

  // App header & BLE pill
  ctx.fillStyle = '#7aa2cf'
  ctx.font = '600 13px monospace'
  ctx.fillText('MOTIONTRACK', 24, 78)
  ctx.fillStyle = synced ? 'rgba(16, 185, 129, 0.16)' : 'rgba(100, 116, 139, 0.18)'
  ctx.beginPath()
  ctx.roundRect(222, 60, 114, 26, 13)
  ctx.fill()
  ctx.fillStyle = synced ? '#34d399' : '#94a3b8'
  ctx.beginPath()
  ctx.arc(237, 73, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = '600 12px monospace'
  ctx.fillText(synced ? 'BLE SYNCED' : 'BLE READY', 248, 77)

  // Exercise picker card
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(22, 102, 316, 134, 18)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#8ca4bf'
  ctx.font = '600 12px monospace'
  ctx.fillText('ACTIVE EXERCISE', 40, 128)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '600 28px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText(exerciseLabels[exercise].title, 40, 164)

  const tabs: { id: ExerciseId; label: string }[] = [
    { id: 'curls', label: 'CURLS' },
    { id: 'press', label: 'PRESS' },
    { id: 'row', label: 'ROW' },
  ]
  tabs.forEach((tab, index) => {
    const x = 40 + index * 96
    const activeTab = tab.id === exercise
    ctx.fillStyle = activeTab ? '#2563eb' : 'rgba(148, 163, 184, 0.12)'
    ctx.beginPath()
    ctx.roundRect(x, 184, 88, 34, 9)
    ctx.fill()
    ctx.fillStyle = activeTab ? '#ffffff' : '#94a3b8'
    ctx.font = '600 13px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(tab.label, x + 44, 205)
  })
  ctx.textAlign = 'left'

  // Live Rep Count card
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)'
  ctx.beginPath()
  ctx.roundRect(22, 252, 316, 152, 18)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#8ca4bf'
  ctx.font = '600 12px monospace'
  ctx.fillText('SET PROGRESS', 40, 279)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '700 64px monospace'
  ctx.fillText(String(reps).padStart(2, '0'), 38, 352)
  ctx.fillStyle = '#7aa2cf'
  ctx.font = '600 22px monospace'
  ctx.fillText('/ 12', 124, 352)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '500 13px monospace'
  ctx.fillText('ESP32 IMU · LIVE REPS', 40, 384)

  // Circular rep ring on right side of card
  const ringX = 278
  const ringY = 330
  const ringR = 40
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.arc(ringX, ringY, ringR, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#38bdf8'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(ringX, ringY, ringR, -Math.PI / 2, -Math.PI / 2 + (reps / 12) * Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#e2e8f0'
  ctx.font = '600 15px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(`${Math.round((reps / 12) * 100)}%`, ringX, ringY + 5)
  ctx.textAlign = 'left'

  // Live Pulse / Heart Rate card
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.28)'
  ctx.beginPath()
  ctx.roundRect(22, 420, 316, 196, 18)
  ctx.fill()
  ctx.stroke()

  // Heartbeat dot + title + clinical zone pill
  const beat = 0.5 + 0.5 * Math.sin(phase * 2.6)
  ctx.fillStyle = '#f87171'
  ctx.beginPath()
  ctx.arc(46, 444, 5.5 + beat * 2.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fca5a5'
  ctx.font = '600 12px monospace'
  ctx.fillText('LIVE PULSE', 62, 449)

  ctx.fillStyle = 'rgba(52, 211, 153, 0.16)'
  ctx.beginPath()
  ctx.roundRect(222, 431, 98, 24, 12)
  ctx.fill()
  ctx.fillStyle = '#34d399'
  ctx.font = '600 11px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('IN RANGE', 271, 447)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#fff1f2'
  ctx.font = '700 56px monospace'
  ctx.fillText(String(bpm), 38, 514)
  ctx.fillStyle = '#fca5a5'
  ctx.font = '600 20px monospace'
  ctx.fillText('BPM', 118, 514)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '500 12px monospace'
  ctx.fillText('TARGET 65–120', 214, 512)

  // Live ECG pulse trace
  ctx.strokeStyle = '#f87171'
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const baseY = 574
  for (let px = 38; px <= 320; px += 3) {
    const u = ((px - 38) / 140 + phase * 0.24) % 1
    let amp = 0
    if (u > 0.18 && u < 0.26) amp = -6 * Math.sin(((u - 0.18) / 0.08) * Math.PI)
    else if (u >= 0.34 && u < 0.38) amp = 7 * Math.sin(((u - 0.34) / 0.04) * Math.PI)
    else if (u >= 0.38 && u < 0.44) amp = -34 * Math.sin(((u - 0.38) / 0.06) * Math.PI)
    else if (u >= 0.44 && u < 0.49) amp = 12 * Math.sin(((u - 0.44) / 0.05) * Math.PI)
    else if (u >= 0.56 && u < 0.72) amp = -10 * Math.sin(((u - 0.56) / 0.16) * Math.PI)
    const y = baseY + amp
    if (px === 38) ctx.moveTo(px, y)
    else ctx.lineTo(px, y)
  }
  ctx.stroke()

  // Home indicator
  ctx.fillStyle = '#64748b'
  ctx.beginPath()
  ctx.roundRect(124, 636, 112, 5, 2.5)
  ctx.fill()
  ctx.restore()
}

function makeReceiver(own: OwnResource, screenMap: THREE.Texture) {
  const phone = new THREE.Group()
  phone.rotation.order = 'YXZ'
  const body = own(new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.74, roughness: 0.24 }))
  const shape = new THREE.Shape()
    .moveTo(-0.35, -0.84).lineTo(0.35, -0.84).quadraticCurveTo(0.47, -0.84, 0.47, -0.72)
    .lineTo(0.47, 0.72).quadraticCurveTo(0.47, 0.84, 0.35, 0.84)
    .lineTo(-0.35, 0.84).quadraticCurveTo(-0.47, 0.84, -0.47, 0.72)
    .lineTo(-0.47, -0.72).quadraticCurveTo(-0.47, -0.84, -0.35, -0.84)
  const geometry = own(new THREE.ExtrudeGeometry(shape, {
    depth: 0.075, bevelThickness: 0.021, bevelSize: 0.024, bevelSegments: 3, curveSegments: 8,
  }).rotateX(-Math.PI / 2))
  const chassis = new THREE.Mesh(geometry, body)
  phone.add(chassis)

  const outlineMaterial = own(new THREE.LineBasicMaterial({
    color: 0xe89272,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  }))
  // Clean twin perimeter loops framing the front glass bezel and rear titanium edge (zero bevel facet clutter).
  const outline = new THREE.Group()
  const rimPts = shape.getPoints(18)
  for (const rimY of [0.100, -0.022]) {
    const loopGeom = own(new THREE.BufferGeometry().setFromPoints(
      rimPts.map(pt => new THREE.Vector3(pt.x * 1.03, rimY, -pt.y * 1.018)),
    ))
    const loop = new THREE.LineLoop(loopGeom, outlineMaterial)
    loop.renderOrder = 2
    outline.add(loop)
  }
  outline.visible = false
  phone.add(outline)

  const screen = new THREE.Mesh(
    own(new THREE.PlaneGeometry(0.914, 1.65).rotateX(-Math.PI / 2)),
    own(new THREE.MeshBasicMaterial({ map: screenMap, alphaTest: 0.15, toneMapped: false })),
  )
  screen.position.y = 0.097
  phone.add(screen)
  return { phone, outline, outlineMaterial }
}

function makeBusPair(
  own: OwnResource, from: THREE.Group, start: [number, number, number][],
  to: THREE.Group, end: [number, number, number][], colors: [number, number],
  startDir: THREE.Vector3Tuple, endDir: THREE.Vector3Tuple,
) {
  const group = new THREE.Group()
  const crimpMat = own(new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.28,
    metalness: 0.82,
    transparent: true,
    opacity: 0.95,
  }))
  const crimpGeom = own(new THREE.SphereGeometry(0.025, 8, 6))
  const segments = 28
  const radial = 6
  const curve = new THREE.CubicBezierCurve3()
  const sample = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const binormal = new THREE.Vector3()
  const refAxis = new THREE.Vector3()
  const departureDir = new THREE.Vector3(...startDir).normalize()
  const arrivalDir = new THREE.Vector3(...endDir).normalize()
  const spanVec = new THREE.Vector3()

  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const nextJ = (j + 1) % radial
      const a = i * radial + j
      const b = (i + 1) * radial + j
      const c = (i + 1) * radial + nextJ
      const d = i * radial + nextJ
      indices.push(a, b, d, b, c, d)
    }
  }

  const wires = start.map((fromPin, index) => {
    const wireColor = colors[index] ?? colors[0]
    const material = own(new THREE.MeshStandardMaterial({
      color: wireColor,
      emissive: wireColor,
      emissiveIntensity: 0.28,
      roughness: 0.38,
      metalness: 0.14,
      transparent: true,
      opacity: 0.94,
    }))
    const geometry = own(new THREE.BufferGeometry())
    const positions = new THREE.BufferAttribute(new Float32Array((segments + 1) * radial * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const normals = new THREE.BufferAttribute(new Float32Array((segments + 1) * radial * 3), 3).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', positions)
    geometry.setAttribute('normal', normals)
    geometry.setIndex(indices)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    const startCap = new THREE.Mesh(crimpGeom, crimpMat)
    const endCap = new THREE.Mesh(crimpGeom, crimpMat)
    group.add(mesh, startCap, endCap)
    return { fromPin, toPin: end[index], index, material, positions, normals, startCap, endCap }
  })

  function update(open: number, emphasis = 1) {
    group.visible = open > 0.06
    if (!group.visible) return
    const reveal = smoothstep(open, 0.06, 0.65)
    const opacity = Math.min(1, reveal * (emphasis >= 1 ? 0.99 : Math.max(0.32, 0.90 * emphasis)))
    const emissiveBoost = emphasis > 1.1 ? 0.64 : 0.36
    crimpMat.opacity = opacity
    const radius = emphasis > 1.1 ? 0.022 : 0.016

    from.updateMatrix()
    to.updateMatrix()
    for (const { fromPin, toPin, index, material, positions, normals, startCap, endCap } of wires) {
      material.opacity = opacity
      material.emissiveIntensity = emissiveBoost
      curve.v0.set(...fromPin).applyMatrix4(from.matrix)
      curve.v3.set(...toPin).applyMatrix4(to.matrix)
      spanVec.subVectors(curve.v3, curve.v0)
      const span = spanVec.length()
      const bow = Math.min(1.05, Math.max(0.18, span * 0.30)) * Math.max(0.35, open)
      const spread = (index === 0 ? -1 : 1) * Math.min(0.06, span * 0.025)
      // Blend pin-departure direction with the live span so wires drape & extend cleanly at any pull distance.
      curve.v1.copy(curve.v0).addScaledVector(spanVec, 0.24).addScaledVector(departureDir, bow)
      curve.v1.x += spread
      curve.v2.copy(curve.v3).addScaledVector(spanVec, -0.24).addScaledVector(arrivalDir, bow)
      curve.v2.x += spread
      startCap.position.copy(curve.v0)
      endCap.position.copy(curve.v3)

      for (let i = 0; i <= segments; i++) {
        const t = i / segments
        curve.getPoint(t, sample)
        curve.getTangent(t, tangent).normalize()
        if (i === 0) {
          refAxis.set(Math.abs(tangent.y) < 0.85 ? 0 : 1, Math.abs(tangent.y) < 0.85 ? 1 : 0, 0)
          normal.crossVectors(tangent, refAxis).normalize()
        } else {
          // Parallel transport prevents sudden 90-degree twist pinches when a cable runs vertically.
          normal.addScaledVector(tangent, -normal.dot(tangent))
          if (normal.lengthSq() < 1e-6) {
            refAxis.set(Math.abs(tangent.y) < 0.85 ? 0 : 1, Math.abs(tangent.y) < 0.85 ? 1 : 0, 0)
            normal.crossVectors(tangent, refAxis)
          }
          normal.normalize()
        }
        binormal.crossVectors(tangent, normal).normalize()
        for (let j = 0; j < radial; j++) {
          const theta = (j / radial) * Math.PI * 2
          const cos = Math.cos(theta)
          const sin = Math.sin(theta)
          const nx = normal.x * cos + binormal.x * sin
          const ny = normal.y * cos + binormal.y * sin
          const nz = normal.z * cos + binormal.z * sin
          const idx = i * radial + j
          normals.setXYZ(idx, nx, ny, nz)
          positions.setXYZ(idx, sample.x + nx * radius, sample.y + ny * radius, sample.z + nz * radius)
        }
      }
      positions.needsUpdate = true
      normals.needsUpdate = true
    }
  }
  return { group, update }
}

function fitPoints(object: THREE.Object3D) {
  const { min, max } = new THREE.Box3().setFromObject(object)
  const corners = []
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) corners.push(new THREE.Vector3(x, y, z))
    }
  }
  return { object, corners, center: min.clone().lerp(max, 0.5) }
}

function separation(progress: number, delay: number) {
  return smoothstep(progress, 0.24 + delay, 0.39 + delay)
    * (1 - smoothstep(progress, 0.527 - delay * 0.52, 0.622 - delay * 0.46))
}

function hardwareLayer(
  own: OwnResource, object: THREE.Group, id: Exclude<HardwarePartId, 'all'> | 'base', delay: number,
  offset: THREE.Vector3Tuple, pullOffset: THREE.Vector3Tuple = [0, 0, 0],
) {
  const materials = new Map<THREE.MeshStandardMaterial, { material: THREE.MeshStandardMaterial; emissiveIntensity: number }>()
  const outlineMaterial = own(new THREE.LineBasicMaterial({
    color: 0xe89272,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  }))
  const outlines: THREE.LineSegments[] = []

  function layerMaterial(source: THREE.Material) {
    if (!(source instanceof THREE.MeshStandardMaterial)) return source
    let entry = materials.get(source)
    if (!entry) {
      entry = {
        material: own(source.clone()),
        emissiveIntensity: source.emissive.getHex() === 0 ? 0 : source.emissiveIntensity,
      }
      materials.set(source, entry)
    }
    return entry.material
  }
  const meshes: THREE.Mesh[] = []
  object.traverse(child => {
    if (child instanceof THREE.Mesh) {
      child.material = Array.isArray(child.material) ? child.material.map(layerMaterial) : layerMaterial(child.material)
      if (!(child instanceof THREE.InstancedMesh) && !(child.geometry instanceof THREE.PlaneGeometry)) {
        meshes.push(child)
      }
    }
  })
  // Crisp CAD edge outline mounted directly on structural meshes — zero blurry glow halo.
  if (id !== 'base') {
    // Higher threshold on domed PLA shell avoids interior face triangulation spider-webs while keeping true rims sharp.
    const threshold = id === 'cover' ? 62 : id === 'strap' ? 34 : 38
    for (const mesh of meshes) {
      const edges = new THREE.LineSegments(own(new THREE.EdgesGeometry(mesh.geometry, threshold)), outlineMaterial)
      edges.scale.setScalar(1.004)
      edges.visible = false
      edges.renderOrder = 2
      mesh.add(edges)
      outlines.push(edges)
    }
  }
  return {
    ...fitPoints(object), id, delay, materials, outlineMaterial, outlines,
    offset: new THREE.Vector3(...offset), pullOffset: new THREE.Vector3(...pullOffset), lift: 0, highlight: 0,
  }
}

type Spring = { value: number; velocity: number }

// The exact critically damped step keeps the camera stable at different refresh rates.
function stepSpring(spring: Spring, target: number, delta: number, decay: number) {
  const offset = spring.value - target
  const rate = spring.velocity + springFrequency * offset
  spring.value = target + (offset + rate * delta) * decay
  spring.velocity = (spring.velocity - springFrequency * rate * delta) * decay
  if (decay === 0 || (Math.abs(spring.value - target) < 0.00015 && Math.abs(spring.velocity) < 0.003)) {
    spring.value = target
    spring.velocity = 0
  }
}

function approach(value: number, target: number, blend: number) {
  const next = lerp(value, target, blend)
  return Math.abs(next - target) < 0.001 ? target : next
}

export type CalloutQuadrant = 'up-right' | 'up-left' | 'down-right' | 'down-left'

export function createMotionTrackScene(
  container: HTMLElement, framing: HTMLElement, initialTheme: Theme, onFirstFrame: () => void,
  options: {
    onRepChange?: (reps: number) => void
    onPulseChange?: (bpm: number) => void
    onCallout?: (x: number, y: number, opacity: number, quadrant: CalloutQuadrant) => void
  } = {},
) {
  const coarsePointer = window.matchMedia('(pointer: coarse)')
  const useMsaa = !coarsePointer.matches
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: useMsaa,
    powerPreference: coarsePointer.matches ? 'default' : 'high-performance',
  })
  if (!gl) throw new Error('WebGL 2 is unavailable')

  const resources = new Set<{ dispose(): void }>()
  const own: OwnResource = resource => {
    resources.add(resource)
    return resource
  }
  let renderer: THREE.WebGLRenderer | undefined
  let frame = 0
  let disposed = false

  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(frame)
    resources.forEach(resource => resource.dispose())
    resources.clear()
    renderer?.dispose()
    if (gl && !gl.isContextLost()) {
      if (renderer) renderer.forceContextLoss()
      else gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    canvas.remove()
  }

  try {
    const output = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      alpha: true,
      antialias: useMsaa,
      powerPreference: coarsePointer.matches ? 'default' : 'high-performance',
    })
    renderer = output
    output.setClearColor(0, 0)
    output.toneMapping = THREE.ACESFilmicToneMapping
    output.toneMappingExposure = 0.90
    canvas.className = 'block size-full'
    canvas.setAttribute('aria-hidden', 'true')

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 200)
    const sky = new THREE.HemisphereLight(0xf5f8fc, 0x8c949e, 1)
    const key = new THREE.DirectionalLight(0xffffff, 2.5)
    const rim = new THREE.DirectionalLight(0xedf3fb, 2.3)
    const fill = new THREE.DirectionalLight(0xedf3fb, 0.65)
    key.position.set(-4, 7, 4.5)
    rim.position.set(4.8, 3.7, -4.8)
    fill.position.set(3.5, 1.2, 5)
    scene.add(sky, key, rim, fill)

    const pmrem = new THREE.PMREMGenerator(output)
    try {
      scene.environment = own(pmrem.fromEquirectangular(studioEnvironment(own, coarsePointer.matches))).texture
    } finally {
      pmrem.dispose()
    }

    const root = new THREE.Group()
    const { shadow, reflection } = makeGround(own)
    scene.add(shadow, reflection, root)
    const display = makeCanvas(320, 420)
    const displayMap = own(new THREE.CanvasTexture(display.canvas))
    displayMap.colorSpace = THREE.SRGBColorSpace
    displayMap.anisotropy = Math.min(output.capabilities.getMaxAnisotropy(), 8)
    const hardware = buildHardware(own, displayMap)
    const { base, cover, strap, battery, logic, imu, oled, led, statusLight } = hardware
    const lidLayer = hardwareLayer(own, cover, 'cover', 0, [-0.31, 2.00, -0.21], [0.55, 0.52, 1.48])
    const displayLayer = hardwareLayer(own, oled, 'oled', 0.025, [0.79, 1.32, -0.39], [1.42, 0.42, 1.18])
    const logicLayer = hardwareLayer(own, logic, 'logic', 0.038, [-0.29, 0.58, 0.08], [0.65, 0.28, 1.78])
    const imuLayer = hardwareLayer(own, imu, 'imu', 0.050, [0.69, 0.55, 0.38], [1.56, 0.30, 1.24])
    const batteryLayer = hardwareLayer(own, battery, 'battery', 0.062, [0.16, -0.21, 0.40], [0.66, 0.16, 1.82])
    const baseLayer = hardwareLayer(own, base, 'base', 0.072, [0, -1.01, 0.22])
    const strapLayer = hardwareLayer(own, strap, 'strap', 0.083, [0.04, -1.94, 0.12], [0.96, -0.64, 1.42])
    const layers = [baseLayer, strapLayer, batteryLayer, logicLayer, imuLayer, displayLayer, lidLayer]
    const axes = makeAxes(own)
    const axesBounds = fitPoints(axes.group)
    const sensorBus = makeBusPair(
      own, logic, hardware.sensorPins, imu, [[0.569, 0.352, 0.162], [0.441, 0.352, 0.162]],
      [0x2563eb, 0x38bdf8], [0.32, 0.62, 0.28], [-0.25, 0.52, 0.24],
    )
    const displayBus = makeBusPair(
      own, logic, hardware.displayPins, oled, [[0.249, 0.537, -1.23], [0.083, 0.537, -1.23]],
      [0x16a34a, 0x4ade80], [0.18, 0.62, -0.35], [-0.34, 0.48, -0.28],
    )
    const powerBus = makeBusPair(
      own, battery, hardware.powerFrom, logic, hardware.powerTo,
      [0xef4444, 0x94a3b8], [0.35, 0.52, 0.42], [-0.24, -0.38, 0.35],
    )
    root.add(base, strap, battery, logic, imu, oled, cover, axes.group, sensorBus.group, displayBus.group, powerBus.group)

    const radio = new THREE.Group()
    const phoneDisplay = makeCanvas(360, 660)
    const phoneScreenMap = own(new THREE.CanvasTexture(phoneDisplay.canvas))
    phoneScreenMap.colorSpace = THREE.SRGBColorSpace
    phoneScreenMap.anisotropy = Math.min(output.capabilities.getMaxAnisotropy(), 8)
    const { phone: receiver, outline: phoneOutline, outlineMaterial: phoneOutlineMaterial } = makeReceiver(own, phoneScreenMap)
    const receiverBounds = fitPoints(receiver)
    receiver.position.set(2.18, -0.36, -0.38)
    receiver.rotation.set(0.42, 0.24, -0.04)
    radio.add(receiver)
    const ringGeometry = own(new THREE.RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2))
    const packetGeometry = own(new THREE.BoxGeometry(0.125, 0.049, 0.055))
    const path = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.83, 0.67, -0.75), new THREE.Vector3(1.39, 0.83, -0.68),
      new THREE.Vector3(1.72, -0.19, -0.19), new THREE.Vector3(1.98, -0.38, -0.10),
    )
    const trailMaterial = own(new THREE.LineDashedMaterial({
      color: 0x68acee, dashSize: 0.058, gapSize: 0.057, transparent: true, depthWrite: false, toneMapped: false,
    }))
    const trailPoints = 32
    const trailGeometry = own(new THREE.BufferGeometry().setFromPoints(path.getPoints(trailPoints)))
    const trail = new THREE.Line(trailGeometry, trailMaterial)
    trail.frustumCulled = false
    trail.computeLineDistances()
    const trailVertices = trailGeometry.getAttribute('position')
    const trailDistances = trailGeometry.getAttribute('lineDistance')
    radio.add(trail)
    const alongPath = new THREE.Vector3()
    const previousPoint = new THREE.Vector3()
    const packets = Array.from({ length: 3 }, () => {
      const material = own(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
      const packet = new THREE.Mesh(packetGeometry, material)
      radio.add(packet)
      return packet
    })
    const rings = Array.from({ length: 4 }, () => {
      const material = own(new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      }))
      const ring = new THREE.Mesh(ringGeometry, material)
      radio.add(ring)
      return ring
    })
    scene.add(radio)

    let width = 0
    let height = 0
    let ratio = 0
    let frameWidth = 0
    let frameHeight = 0
    const scrollSpring: Spring = { value: 0, velocity: 0 }
    const yaw: Spring = { value: 0, velocity: 0 }
    const pitch: Spring = { value: 0, velocity: 0 }
    const zoom: Spring = { value: 1, velocity: 0 }
    let targetProgress = 0
    let targetYaw = 0
    let targetPitch = 0
    let targetZoom = 1
    let explodeOverride: number | null = null
    let focusedPart: HardwarePartId = 'all'
    let exercise: ExerciseId = 'curls'
    let phoneHighlight = 0
    let phoneTime = 0
    let pulseBoost = 0
    let lastBpm = 76
    let lastPhoneFrame = -1
    let lastPhoneExercise: ExerciseId | null = null
    let spotlightLayer: (typeof layers)[number] | undefined
    const pointer = new THREE.Vector2()
    const targetPointer = new THREE.Vector2()
    const focus = new THREE.Vector3()
    const focusOffset = new THREE.Vector3()
    const direction = new THREE.Vector3()
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    const relative = new THREE.Vector3()
    const calloutPoint = new THREE.Vector3()
    const contextEdges = new THREE.Vector4()
    let lastCalloutX = -1
    let lastCalloutY = -1
    let lastCalloutOpacity = -1
    let lastCalloutQuadrant: CalloutQuadrant = 'up-right'
    const neutralRim = new THREE.Color()
    const accentRim = new THREE.Color()
    let dark = initialTheme === 'dark'
    let reduced = false
    let active = false
    let rendered = false
    let previousTime = 0
    let heroTime = 0
    let syncTime = 0
    let repTime = repDuration
    let reps = 8
    let lastReps = -1
    let lastSynced = false
    let lastWave = -1
    let lastEffort = -1
    let lastFov = -1

    function fitDistance(part: ReturnType<typeof fitPoints>, horizontal: number, vertical: number, edges?: THREE.Vector4) {
      let distance = 0
      for (const corner of part.corners) {
        relative.copy(corner).applyMatrix4(part.object.matrixWorld).sub(focus)
        const depth = relative.dot(direction)
        const x = relative.dot(right)
        const y = relative.dot(up)
        distance = Math.max(distance, depth + Math.abs(x) / horizontal, depth + Math.abs(y) / vertical)
        if (edges) {
          edges.x = Math.max(edges.x, depth * horizontal - x)
          edges.y = Math.max(edges.y, depth * horizontal + x)
          edges.z = Math.max(edges.z, depth * vertical - y)
          edges.w = Math.max(edges.w, depth * vertical + y)
        }
      }
      return distance
    }

    function advanceRep() {
      reps = reps === 12 ? 1 : reps + 1
      options.onRepChange?.(reps)
    }

    function pose(delta: number) {
      const decay = reduced ? 0 : Math.exp(-springFrequency * delta)
      stepSpring(scrollSpring, targetProgress, delta, decay)
      stepSpring(yaw, targetYaw, delta, decay)
      stepSpring(pitch, targetPitch, delta, decay)
      stepSpring(zoom, targetZoom, delta, decay)
      pointer.lerp(targetPointer, 1 - Math.exp(-delta * 8.5))

      const p = clamp(scrollSpring.value, 0, 1)
      const orbit = smoothstep(p, 0, 0.25)
      const scrollCurl = smoothstep(p, 0.55, 0.63) * (1 - smoothstep(p, 0.77, 0.87))
      const turns = 2 * smoothstep(p, 0.608, 0.805)
      const sync = smoothstep(p, 0.797, 0.906)
      const isHero = p < 0.242
      const isSyncing = sync > 0.002 || phoneHighlight > 0.02
      const motionDelta = reduced ? 0 : delta
      heroTime = isHero ? Math.min(heroDuration, heroTime + motionDelta) : 0
      syncTime = isSyncing ? (phoneHighlight > 0.02 ? syncTime + motionDelta : Math.min(syncDuration, syncTime + motionDelta)) : 0
      if (isSyncing) phoneTime += motionDelta
      pulseBoost = Math.max(0, pulseBoost - delta * 1.15)

      const beforeCount = repTime < repDuration * repCountAt
      repTime = reduced ? repDuration : Math.min(repDuration, repTime + delta)
      const repPhase = repTime / repDuration
      if (beforeCount && repPhase >= repCountAt) advanceRep()
      const repAxes = smoothstep(repPhase, 0, 0.14) * (1 - smoothstep(repPhase, 0.86, 1))
      const repLink = smoothstep(repPhase, 0.47, 0.72) * (1 - smoothstep(repPhase, 0.86, 1))
      const repBend = repTime < repDuration ? Math.sin(Math.PI * repPhase) ** 2 : 0
      const bend = Math.sin(Math.PI * turns) ** 2 * (1 - 0.45 * repAxes) + repBend
      const curlAngle = Math.max(scrollCurl, repAxes)

      const manualLift = focusedPart === 'all'
        ? explodeOverride
        : focusedPart === 'phone'
          ? (explodeOverride ?? 0)
          : Math.max(0.9, explodeOverride ?? 0)
      const layerBlend = reduced ? 1 : 1 - Math.exp(-delta * 16)
      let layersMoving = false
      let maxHighlight = 0
      const nextPhoneHighlight = Number(focusedPart === 'phone')
      phoneHighlight = approach(phoneHighlight, nextPhoneHighlight, layerBlend)
      if (phoneHighlight !== nextPhoneHighlight) layersMoving = true
      const link = Math.max(sync, repLink, phoneHighlight)
      for (const layer of layers) {
        const nextLift = manualLift ?? separation(p, layer.delay)
        const nextHighlight = Number(layer.id === focusedPart)
        layer.lift = approach(layer.lift, nextLift, layerBlend)
        layer.highlight = approach(layer.highlight, nextHighlight, layerBlend)
        maxHighlight = Math.max(maxHighlight, layer.highlight)
        layer.object.position.copy(layer.offset).multiplyScalar(layer.lift)
        if (layer.lift !== nextLift || layer.highlight !== nextHighlight) layersMoving = true
      }
      const open = lidLayer.lift
      const strapDrop = strapLayer.lift
      const trayDrop = baseLayer.lift
      // Withdraw the receptacle before lifting it through the front wall.
      const retraction = 0.23 * smoothstep(trayDrop, 0, 0.12)
      const batteryClearance = smoothstep(trayDrop, 0.12, 0.50)
      const batterySlide = smoothstep(trayDrop, 0.53, 0.82)
      battery.position.set(
        lerp(base.position.x, battery.position.x, batteryClearance),
        lerp(base.position.y, Math.max(base.position.y, battery.position.y), batteryClearance),
        lerp(base.position.z - retraction, battery.position.z, batterySlide),
      )
      const logicSlide = smoothstep(logicLayer.lift, 0.28, 0.62)
      const imuSlide = smoothstep(imuLayer.lift, 0.28, 0.62)
      logic.position.setX(logicLayer.offset.x * logicSlide).setZ(logicLayer.offset.z * logicSlide)
      imu.position.setX(imuLayer.offset.x * imuSlide).setZ(imuLayer.offset.z * imuSlide)
      cover.rotation.set(0.05 * open, -0.09 * open, -0.11 * open)
      oled.rotation.y = 0.15 * displayLayer.lift
      imu.rotation.y = -0.19 * imuSlide
      const ledIntensity = 0.55 + 0.9 * logicLayer.lift + 0.35 * repLink
      for (const layer of layers) {
        const pull = layer.highlight * (layer === batteryLayer ? batterySlide : 1)
        layer.object.position.addScaledVector(layer.pullOffset, pull)
        // Gently recede unselected layers so the outlined part presents cleanly up front.
        layer.object.position.z -= 0.34 * maxHighlight * (1 - layer.highlight)
        layer.object.scale.setScalar(1 + 0.14 * pull)
        const dim = 1 - 0.34 * maxHighlight * (1 - layer.highlight)
        const showOutline = layer.highlight > 0.015
        layer.outlineMaterial.opacity = 0.92 * layer.highlight
        for (const edges of layer.outlines) edges.visible = showOutline
        for (const [source, { material, emissiveIntensity }] of layer.materials) {
          material.color.copy(source.color).multiplyScalar(dim)
          material.emissive.copy(source.emissive)
          material.emissiveIntensity = source === led ? ledIntensity : emissiveIntensity
        }
      }
      const busContext = lerp(1, 0.34, maxHighlight)
      sensorBus.update(
        Math.min(logicLayer.lift, imuLayer.lift),
        lerp(busContext, 1.5, Math.max(logicLayer.highlight, imuLayer.highlight)),
      )
      displayBus.update(
        Math.min(logicLayer.lift, displayLayer.lift),
        lerp(busContext, 1.5, Math.max(logicLayer.highlight, displayLayer.highlight)),
      )
      powerBus.update(open, lerp(busContext, 1.5, Math.max(logicLayer.highlight, batteryLayer.highlight)))
      statusLight.visible = logicLayer.lift > 0.16
      statusLight.material.opacity = logicLayer.lift * (0.62 + 0.32 * repLink)

      const heroDrift = Math.sin(heroTime * 1.7) * (1 - orbit) * (1 - smoothstep(heroTime, 1.7, heroDuration))
      const syncDrift = Math.sin(syncTime * 1.4) * sync * (1 - smoothstep(syncTime, 2.7, syncDuration))
      const drift = (heroDrift + syncDrift) * 0.065
      const pressBoost = exercise === 'press' ? 0.22 : 0
      const rowPull = exercise === 'row' ? -0.26 : 0
      root.position.set(
        -0.16 * bend - 0.62 * phoneHighlight,
        bend * (0.34 + pressBoost) + drift,
        -0.14 * bend + rowPull * bend + 0.52 * phoneHighlight,
      )
      root.rotation.set(
        0.065 - 0.11 * open + bend * (exercise === 'press' ? 0.52 : 0.77) + pointer.y * 0.063,
        -0.37 + orbit * 0.27 - sync * 0.19 + pointer.x * 0.10,
        0.075 + bend * (exercise === 'row' ? 0.44 : 0.29) - open * 0.052,
      )

      axes.group.visible = curlAngle > 0.005
      axes.group.position.set(1.04, 0.80, 0.38)
      axes.group.scale.setScalar(0.67 + 0.31 * curlAngle + 0.18 * bend)
      axes.sweeps.forEach((sweep, index) => {
        sweep.rotation.z = (turns + repPhase * repAxes) * (1.6 + index * 0.9) + index * 1.6
      })
      axes.materials.forEach(material => { material.opacity = 0.87 * curlAngle })

      const linked = (sync > 0.66 && (reduced || syncTime > 0.51)) || repLink > 0.45 || phoneHighlight > 0.25
      radio.visible = link > 0.002
      root.updateMatrixWorld(true)
      const currentBpm = Math.round(
        exerciseLabels[exercise].baseBpm + pulseBoost + (reduced ? 0 : Math.sin(phoneTime * 0.9) * 1.3),
      )
      if (currentBpm !== lastBpm) {
        lastBpm = currentBpm
        options.onPulseChange?.(currentBpm)
      }
      if (radio.visible) {
        receiver.position.set(
          lerp(2.18, 2.28, phoneHighlight),
          lerp(-0.36, 0.22, phoneHighlight),
          lerp(-0.38, -0.92, phoneHighlight),
        )
        receiver.rotation.set(
          lerp(0.42, 1.06, phoneHighlight),
          lerp(0.24, 0.62, phoneHighlight),
          lerp(-0.04, 0, phoneHighlight),
        )
        receiver.scale.setScalar(lerp(0.84 * link, 1.02, phoneHighlight))
        phoneOutline.visible = phoneHighlight > 0.015
        phoneOutlineMaterial.opacity = 0.94 * phoneHighlight
        receiver.updateMatrixWorld(true)
        const phoneTick = Math.floor(phoneTime * (coarsePointer.matches ? 4 : 12))
        if (
          phoneTick !== lastPhoneFrame
          || exercise !== lastPhoneExercise
          || reps !== lastReps
          || linked !== lastSynced
        ) {
          drawPhoneScreen(phoneDisplay.ctx, reps, exercise, currentBpm, linked, phoneTime)
          phoneScreenMap.needsUpdate = true
          lastPhoneFrame = phoneTick
          lastPhoneExercise = exercise
        }
        path.v0.set(0.65, 0.72, -0.75).applyMatrix4(logic.matrixWorld)
        path.v3.set(lerp(0, -0.45, phoneHighlight), 0.10, lerp(0, -0.10, phoneHighlight)).applyMatrix4(receiver.matrixWorld)
        path.v1.copy(path.v0).lerp(path.v3, 0.40)
        path.v1.y += lerp(0.38, 0.62, phoneHighlight)
        path.v2.copy(path.v0).lerp(path.v3, 0.72)
        path.v2.y += lerp(0.16, 0.34, phoneHighlight)
        let length = 0
        for (let index = 0; index <= trailPoints; index++) {
          path.getPoint(index / trailPoints, alongPath)
          if (index > 0) length += alongPath.distanceTo(previousPoint)
          trailVertices.setXYZ(index, alongPath.x, alongPath.y, alongPath.z)
          trailDistances.setX(index, length)
          previousPoint.copy(alongPath)
        }
        trailVertices.needsUpdate = true
        trailDistances.needsUpdate = true
        trailMaterial.opacity = link * (linked ? 0.76 : 0.34)
        const sendingRep = repLink > 0.002
        for (const [index, packet] of packets.entries()) {
          let travel = reduced ? 0.25 + index * 0.24 : euclideanModulo(syncTime * 0.87 - index / 3, 1)
          if (sendingRep) travel = clamp((repPhase - 0.52) * 4.1 - index * 0.20, 0, 1)
          packet.position.copy(path.getPoint(travel, alongPath))
          packet.material.opacity = (sendingRep ? repLink : link) * Math.sin(Math.PI * travel)
          packet.rotation.y = 0.35 - travel * 0.62
        }
        for (const [index, ring] of rings.entries()) {
          const phase = sendingRep ? repPhase * 2.5 : syncTime * 0.54
          const pulse = reduced ? 0.22 + index * 0.19 : euclideanModulo(phase - index / rings.length, 1)
          const reach = frameWidth < 500 ? 1.82 : 2.51
          ring.position.copy(path.v0)
          ring.quaternion.copy(root.quaternion)
          ring.scale.setScalar(0.38 + reach * pulse)
          ring.material.opacity = link * smoothstep(pulse, 0, 0.12) * (1 - pulse) ** 1.45 * (dark ? 0.82 : 0.62)
        }
      }

      const isMobileCoarse = coarsePointer.matches
      const waveRate = isMobileCoarse ? 2 : 6
      const wave = Math.floor(heroTime * waveRate + turns * 24 + repTime * 26)
      const effort = Math.round(bend * 20)
      const scrollingFast = isMobileCoarse && Math.abs(scrollSpring.value - targetProgress) > 0.015
      if (!scrollingFast && (reps !== lastReps || linked !== lastSynced || wave !== lastWave || effort !== lastEffort)) {
        drawOled(display.ctx, reps, linked, wave * 0.31, effort / 20)
        displayMap.needsUpdate = true
        lastReps = reps
        lastSynced = linked
        lastWave = wave
        lastEffort = effort
      }

      const lightShift = clamp(open * 0.89 + curlAngle * 0.38 + sync * 0.94, 0, 1)
      key.position.set(lerp(-4.8, -1.4, orbit) - open * 2.4, 6.2 + open * 2.0, 4.6 - sync * 2.8)
      key.intensity = (dark ? 1.65 : 1.85) + (1 - orbit) * 0.25 - lightShift * 0.22
      rim.position.set(lerp(-1.1, 5.2, orbit) + sync * 1.1, 2.5 + open * 1.3, -4.8 + curlAngle * 1.98)
      rim.color.copy(neutralRim).lerp(accentRim, lightShift)
      rim.intensity = (dark ? 1.45 : 1.15) + 0.45 * lightShift + 0.30 * Math.sin(orbit * Math.PI)
      shadow.position.set(0.19 * sync, -1.76 - strapDrop * 1.70, open * 0.12)
      shadow.scale.set(4.1 + 1.42 * open + sync, 1, 4.2 + 0.74 * bend + open)
      shadow.material.opacity = (dark ? 0.82 : 0.24) * (1 - 0.41 * bend)
      reflection.position.set(shadow.position.x - 0.13, shadow.position.y + 0.012, shadow.position.z - 0.16)
      reflection.scale.set(4.98 + sync * 1.14 + open * 0.67, 1, 3.93 + open * 0.47)
      reflection.material.opacity = (dark ? 0.19 : 0.55) + lightShift * 0.12

      const azimuth = lerp(lerp(0.78, 0.45, orbit), 0.70, open) - scrollCurl * 0.46 + sync * 0.23 + pointer.x * 0.036 + yaw.value
      const elevation = clamp(
        lerp(lerp(0.43, 0.64, orbit), 0.58, open) - scrollCurl * 0.15 + sync * 0.03 - pointer.y * 0.032 + pitch.value,
        -1.45, 1.45,
      )
      direction.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      right.set(Math.cos(azimuth), 0, -Math.sin(azimuth))
      up.crossVectors(direction, right)
      focus.set(
        0.11 + open * 0.10 + link * 0.48 + phoneHighlight * 0.34,
        lerp(-0.14, -0.33, orbit) + open * 0.22 + bend * 0.32 + phoneHighlight * 0.12,
        -0.06 - phoneHighlight * 0.18,
      )
      focusOffset.set(0, 0, 0)
      for (const layer of layers) {
        if (layer.highlight === 0) continue
        relative.copy(layer.center).applyMatrix4(layer.object.matrixWorld).sub(focus)
        focusOffset.addScaledVector(relative, 0.78 * layer.highlight)
      }
      focus.add(focusOffset)
      const nextFov = lerp(35, 42, orbit) + open * 6 + scrollCurl * 3 - sync * 2
      camera.fov = nextFov
      const tangent = Math.tan(THREE.MathUtils.degToRad(nextFov * 0.5))
      const fill = (frameWidth > 520 ? 0.95 : 0.93) - link * 0.032 - phoneHighlight * 0.05
      const horizontal = tangent * frameWidth / height * fill
      const vertical = tangent * frameHeight / height * fill
      let distance = 0
      const contextWeight = maxHighlight * (1 - smoothstep(zoom.value, 1.4, 1.85))
      contextEdges.setScalar(-Infinity)
      for (const part of layers) {
        distance = Math.max(distance, fitDistance(part, horizontal, vertical, contextWeight > 0 ? contextEdges : undefined))
      }
      distance = Math.max(distance, lerp(distance, fitDistance(axesBounds, horizontal, vertical), curlAngle))
      if (radio.visible) distance = Math.max(distance, lerp(distance, fitDistance(receiverBounds, horizontal, vertical), link))
      const dolly = 1.0 + orbit * 0.045 + sync * 0.02 + phoneHighlight * 0.16
      const inspectZoom = 1 + 0.38 * maxHighlight
      const magnification = clamp(zoom.value * inspectZoom, 0.82, 2.75)
      const highlight = spotlightLayer?.highlight ?? 0
      if (spotlightLayer && highlight > 0) {
        distance = Math.max(distance, fitDistance(spotlightLayer, horizontal, vertical) * highlight * magnification / dolly)
      }
      if (contextWeight > 0) {
        // Leave room for the full stack at moderate zoom, even when the focus is off centre.
        const halfWidth = (contextEdges.x + contextEdges.y) / 2
        const halfHeight = (contextEdges.z + contextEdges.w) / 2
        const contextDistance = Math.max(halfWidth / horizontal, halfHeight / vertical)
        const room = lerp(1.12, 1, smoothstep(zoom.value, 1, 1.4))
        distance = Math.max(distance, contextDistance * room * contextWeight * magnification / dolly)
        const viewHalfWidth = Math.max(halfWidth, distance * dolly / magnification * horizontal)
        const viewHalfHeight = Math.max(halfHeight, distance * dolly / magnification * vertical)
        focus.addScaledVector(right, contextWeight * clamp(0, contextEdges.y - viewHalfWidth, viewHalfWidth - contextEdges.x))
        focus.addScaledVector(up, contextWeight * clamp(0, contextEdges.w - viewHalfHeight, viewHalfHeight - contextEdges.z))
      }
      camera.position.copy(focus).addScaledVector(direction, (distance * dolly) / magnification)
      camera.lookAt(focus)
      if (Math.abs(nextFov - lastFov) > 0.001) {
        lastFov = nextFov
        camera.updateProjectionMatrix()
      }
      output.render(scene, camera)
      if (options.onCallout) {
        const activeLayer = spotlightLayer && spotlightLayer.highlight > 0.02 ? spotlightLayer : undefined
        const phoneActive = phoneHighlight > 0.02
        if ((activeLayer || phoneActive) && width > 0 && height > 0) {
          const targetObj = phoneActive ? receiverBounds : activeLayer!
          calloutPoint.copy(targetObj.center).applyMatrix4(targetObj.object.matrixWorld).project(camera)
          const cx = (calloutPoint.x * 0.5 + 0.5) * width
          const cy = (-calloutPoint.y * 0.5 + 0.5) * height
          let minX = cx
          let maxX = cx
          let minY = cy
          let maxY = cy
          for (const corner of targetObj.corners) {
            calloutPoint.copy(corner).applyMatrix4(targetObj.object.matrixWorld).project(camera)
            const px = (calloutPoint.x * 0.5 + 0.5) * width
            const py = (-calloutPoint.y * 0.5 + 0.5) * height
            if (px < minX) minX = px
            if (px > maxX) maxX = px
            if (py < minY) minY = py
            if (py > maxY) maxY = py
          }
          let rawX = cx
          let rawY = lerp(minY, cy, 0.22)
          let quadrant: CalloutQuadrant = 'up-right'
          if (phoneActive) {
            // Anchor cleanly on the outer top-right titanium bezel corner (outside the screen).
            calloutPoint.set(0.49, 0.095, -0.82).applyMatrix4(receiver.matrixWorld).project(camera)
            rawX = (calloutPoint.x * 0.5 + 0.5) * width
            rawY = (-calloutPoint.y * 0.5 + 0.5) * height
            quadrant = 'up-right'
          } else if (activeLayer!.id === 'cover') {
            rawX = lerp(cx, maxX, 0.25)
            rawY = lerp(minY, cy, 0.22)
            quadrant = 'up-right'
          } else if (activeLayer!.id === 'oled') {
            rawX = lerp(cx, maxX, 0.65)
            rawY = lerp(minY, cy, 0.30)
            quadrant = 'up-right'
          } else if (activeLayer!.id === 'logic') {
            rawX = lerp(cx, minX, 0.35)
            rawY = lerp(minY, cy, 0.25)
            quadrant = 'up-left'
          } else if (activeLayer!.id === 'imu') {
            rawX = lerp(cx, maxX, 0.58)
            rawY = lerp(maxY, cy, 0.30)
            quadrant = 'down-right'
          } else if (activeLayer!.id === 'battery') {
            rawX = lerp(cx, minX, 0.52)
            rawY = lerp(maxY, cy, 0.28)
            quadrant = 'down-left'
          } else if (activeLayer!.id === 'strap') {
            rawX = lerp(cx, maxX, 0.45)
            rawY = lerp(maxY, cy, 0.26)
            quadrant = 'down-right'
          }
          // Flip safely inward if orbiting pushes the part near the viewport boundary.
          const isLeft = quadrant.endsWith('left')
          const isDown = quadrant.startsWith('down')
          const resolvedH = (isLeft && rawX < 135) ? 'right' : (!isLeft && rawX > width - 145) ? 'left' : (isLeft ? 'left' : 'right')
          const resolvedV = (isDown && rawY > height - 68) ? 'up' : (!isDown && rawY < 68) ? 'down' : (isDown ? 'down' : 'up')
          quadrant = `${resolvedV}-${resolvedH}` as CalloutQuadrant
          const anchorX = clamp(rawX, 36, Math.max(36, width - 36))
          const anchorY = clamp(rawY, 44, Math.max(44, height - 44))
          const op = phoneActive ? phoneHighlight : activeLayer!.highlight
          if (
            Math.abs(anchorX - lastCalloutX) > 0.3
            || Math.abs(anchorY - lastCalloutY) > 0.3
            || Math.abs(op - lastCalloutOpacity) > 0.006
            || quadrant !== lastCalloutQuadrant
          ) {
            lastCalloutX = anchorX
            lastCalloutY = anchorY
            lastCalloutOpacity = op
            lastCalloutQuadrant = quadrant
            options.onCallout(anchorX, anchorY, op, quadrant)
          }
        } else if (lastCalloutOpacity !== 0) {
          lastCalloutOpacity = 0
          options.onCallout(0, 0, 0, 'up-right')
        }
      }
      if (!rendered) {
        rendered = true
        onFirstFrame()
      }

      return !reduced && (
        repTime < repDuration || (isHero && heroTime < heroDuration)
        || (isSyncing && (phoneHighlight > 0.02 || syncTime < syncDuration))
        || pulseBoost > 0.05
        || layersMoving || scrollSpring.value !== targetProgress || yaw.value !== targetYaw || pitch.value !== targetPitch
        || zoom.value !== targetZoom
        || pointer.distanceToSquared(targetPointer) > 0.00001
      )
    }

    function requestFrame() {
      if (active && !disposed && !frame) frame = requestAnimationFrame(tick)
    }

    function tick(time: number) {
      frame = 0
      if (!active || disposed) return
      const delta = previousTime ? (time - previousTime) / 1000 : 1 / 60
      previousTime = time
      if (pose(delta)) requestFrame()
      else previousTime = 0
    }

    function resize() {
      if (disposed) return
      const nextWidth = Math.max(1, container.clientWidth)
      const nextHeight = Math.max(1, container.clientHeight)
      const maxDpr = coarsePointer.matches ? 1.25 : 1.5
      const nextRatio = Math.min(window.devicePixelRatio || 1, maxDpr)
      // On mobile browsers, ignore small height-only jitters (< 80px) so address-bar motion
      // never triggers mid-scroll WebGL framebuffer reallocations.
      const heightChanged = !coarsePointer.matches || width === 0 || Math.abs(nextHeight - height) > 80
      if (nextWidth !== width || (nextHeight !== height && heightChanged) || nextRatio !== ratio) {
        width = nextWidth
        height = nextHeight
        ratio = nextRatio
        output.setDrawingBufferSize(width, height, ratio)
      }
      const stage = container.getBoundingClientRect()
      const area = framing.getBoundingClientRect()
      frameWidth = Math.max(1, area.width)
      frameHeight = Math.max(1, area.height)
      const centerX = area.left - stage.left + frameWidth / 2
      const centerY = area.top - stage.top + frameHeight / 2
      // Shift the optical centre while keeping the render surface full bleed.
      camera.setViewOffset(width, height, width / 2 - centerX, height / 2 - centerY, width, height)
      lastFov = -1
      requestFrame()
    }

    function setTheme(theme: Theme) {
      dark = theme === 'dark'
      scene.environmentIntensity = dark ? 0.50 : 0.64
      sky.color.setHex(dark ? 0xe3e1dc : 0xf4f2ee)
      sky.groundColor.setHex(dark ? 0x353330 : 0x76726b)
      sky.intensity = dark ? 0.58 : 0.80
      key.color.setHex(0xfdfcfa)
      neutralRim.setHex(0xedeae4)
      accentRim.setHex(0xd8e4f0)
      fill.intensity = dark ? 0.28 : 0.44
      const outlineHex = dark ? 0xef9c7c : 0xa63a2b
      for (const layer of layers) layer.outlineMaterial.color.setHex(outlineHex)
      phoneOutlineMaterial.color.setHex(outlineHex)
      shadow.material.color.setHex(dark ? 0x070606 : 0x6b655d)
      reflection.material.color.setHex(dark ? 0x423e39 : 0xf2eee7)
      const radioColor = dark ? 0x68acee : 0x2b6cb0
      trailMaterial.color.setHex(radioColor)
      packets.forEach(packet => packet.material.color.setHex(radioColor))
      rings.forEach(ring => ring.material.color.setHex(radioColor))
      requestFrame()
    }

    function setOrbitOffset(yaw: number, pitch: number) {
      const nextPitch = clamp(pitch, -0.85, 0.85)
      if (yaw === targetYaw && nextPitch === targetPitch) return
      targetYaw = yaw
      targetPitch = nextPitch
      requestFrame()
    }

    if (gl.isContextLost()) throw new Error('WebGL context was lost during setup')
    container.append(canvas)
    resize()
    setTheme(initialTheme)
    // Pre-compile all WebGL2 shaders and render the initial still frame immediately during idle
    // pre-warm so entering #showcase mid-scroll never stalls the main thread.
    pose(0)

    return {
      canvas,
      setProgress(value: number) {
        const next = clamp(value, 0, 1)
        if (next === targetProgress) return
        targetProgress = next
        requestFrame()
      },
      setReducedMotion(value: boolean) {
        reduced = value
        if (reduced) {
          heroTime = 0
          syncTime = 0
          targetPointer.set(0, 0)
          pointer.set(0, 0)
        }
        requestFrame()
      },
      setPointer(x: number, y: number) {
        const nextX = clamp(x, -1, 1)
        const nextY = clamp(y, -1, 1)
        if (reduced || (nextX === targetPointer.x && nextY === targetPointer.y)) return
        targetPointer.set(nextX, nextY)
        requestFrame()
      },
      setOrbitOffset,
      setZoom(value: number) {
        const next = clamp(value, 0.85, 2.4)
        if (!Number.isFinite(next) || next === targetZoom) return
        targetZoom = next
        requestFrame()
      },
      getZoom() { return targetZoom },
      resetOrbit() {
        // Keep the current view when wrapping the angle, then return by the shortest arc.
        yaw.value = euclideanModulo(yaw.value + Math.PI, Math.PI * 2) - Math.PI
        targetYaw = 0
        targetPitch = 0
        requestFrame()
      },
      setExplodeOverride(value: number | null) {
        const next = value === null ? null : clamp(value, 0, 1)
        if (next === explodeOverride) return
        explodeOverride = next
        requestFrame()
      },
      setFocusedPart(part: HardwarePartId) {
        if (part === focusedPart) return
        focusedPart = part
        spotlightLayer = part === 'phone' ? undefined : (layers.find(layer => layer.id === part) ?? spotlightLayer)
        requestFrame()
      },
      setExercise(next: ExerciseId) {
        if (next === exercise) return
        exercise = next
        pulseBoost = Math.min(10, pulseBoost + 2.5)
        lastPhoneExercise = null
        requestFrame()
      },
      triggerRep() {
        if (disposed || repTime < repDuration) return false
        pulseBoost = Math.min(14, pulseBoost + 4.5)
        if (reduced) advanceRep()
        else repTime = 0
        requestFrame()
        return true
      },
      setTheme,
      resize,
      setActive(value: boolean) {
        if (disposed || active === value) return
        active = value
        previousTime = 0
        if (active) {
          scrollSpring.value = targetProgress
          scrollSpring.velocity = 0
          resize()
          requestFrame()
        } else {
          cancelAnimationFrame(frame)
          frame = 0
          targetPointer.set(0, 0)
          pointer.set(0, 0)
        }
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
