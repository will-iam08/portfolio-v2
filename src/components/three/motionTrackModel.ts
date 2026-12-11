import * as THREE from 'three'
import type { Theme } from '../../types/portfolio'
import { buildHardware, makeCanvas, paintTexture } from './motionTrackHardware'
import type { OwnResource } from './motionTrackHardware'

const { clamp, euclideanModulo, lerp, smoothstep } = THREE.MathUtils
const digits = ['012345', '12', '01643', '01236', '5612', '05623', '056234', '012', '0123456', '051263']
const segments = [
  [18, 8, 91, 8], [101, 21, 101, 82], [101, 105, 101, 166],
  [91, 178, 18, 178], [8, 166, 8, 105], [8, 82, 8, 21], [18, 93, 91, 93],
]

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
  background.addColorStop(0, '#2d2118')
  background.addColorStop(0.6, '#201611')
  background.addColorStop(1, '#120e0b')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 320, 420)
  ctx.strokeStyle = '#ecd1ab26'
  ctx.lineWidth = 2
  ctx.strokeRect(14, 14, 292, 392)

  ctx.fillStyle = '#8e6a51'
  ctx.globalAlpha = 0.17
  ctx.beginPath()
  for (let y = 56; y < 376; y += 8) {
    for (let x = 30; x < 296; x += 8) ctx.rect(x, y, 2, 2)
  }
  ctx.fill()
  ctx.globalAlpha = 1

  ctx.strokeStyle = synced ? '#ffd6a4' : '#84654d'
  ctx.lineWidth = 3
  bluetooth(ctx, 274, 51, 23)
  ctx.fillStyle = '#ac8160'
  ctx.fillRect(37, 51, 21, 3)

  for (const [column, digit] of String(reps).padStart(2, '0').split('').entries()) {
    const x = 40 + column * 132
    const y = 96
    ctx.lineWidth = 12
    ctx.lineCap = 'square'
    segments.forEach(([x1, y1, x2, y2], index) => {
      ctx.strokeStyle = digits[Number(digit)].includes(String(index)) ? '#fff0d8' : '#4b362a'
      ctx.beginPath()
      ctx.moveTo(x + x1, y + y1)
      ctx.lineTo(x + x2, y + y2)
      ctx.stroke()
    })
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i < reps ? '#ecb885' : '#4b362a'
    ctx.fillRect(39 + i * 21, 311, 12, 10)
  }
  ctx.strokeStyle = '#f2c591'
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
  ctx.fillStyle = '#d7b28d'
  ctx.textAlign = 'right'
  ctx.fillText('/12', 284, 391)
}

function studioEnvironment(own: OwnResource) {
  const map = paintTexture(own, 512, 256, ctx => {
    ctx.fillStyle = '#3b332c'
    ctx.fillRect(0, 0, 512, 256)
    const softboxes = [
      [89, 50, 113, 71, '#f9eee3'],
      [349, 78, 62, 121, '#e6c598'],
      [216, 100, 79, 35, '#cbb69f'],
      [450, 177, 96, 24, '#a38b74'],
    ] as const
    for (const [x, y, width, height, color] of softboxes) {
      ctx.shadowBlur = 22
      ctx.shadowColor = color
      ctx.fillStyle = color
      ctx.fillRect(x, y, width, height)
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
  const colors = ['#c87560', '#bb8b47', '#957662']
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

function makeReceiver(own: OwnResource) {
  const phone = new THREE.Group()
  const body = own(new THREE.MeshStandardMaterial({ color: 0x8a7b6c, metalness: 0.74, roughness: 0.24 }))
  const shape = new THREE.Shape()
    .moveTo(-0.35, -0.84).lineTo(0.35, -0.84).quadraticCurveTo(0.47, -0.84, 0.47, -0.72)
    .lineTo(0.47, 0.72).quadraticCurveTo(0.47, 0.84, 0.35, 0.84)
    .lineTo(-0.35, 0.84).quadraticCurveTo(-0.47, 0.84, -0.47, 0.72)
    .lineTo(-0.47, -0.72).quadraticCurveTo(-0.47, -0.84, -0.35, -0.84)
  const geometry = own(new THREE.ExtrudeGeometry(shape, {
    depth: 0.075, bevelThickness: 0.021, bevelSize: 0.024, bevelSegments: 3, curveSegments: 8,
  }).rotateX(-Math.PI / 2))
  phone.add(new THREE.Mesh(geometry, body))

  const screenMap = paintTexture(own, 240, 440, ctx => {
    ctx.beginPath()
    ctx.roundRect(0, 0, 240, 440, 25)
    ctx.fillStyle = '#18120e'
    ctx.fill()
    ctx.clip()
    const glow = ctx.createRadialGradient(120, 205, 0, 120, 205, 132)
    glow.addColorStop(0, '#442a1e')
    glow.addColorStop(1, '#18120e')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 240, 440)
    ctx.fillStyle = '#0c0907'
    ctx.beginPath()
    ctx.roundRect(89, 13, 62, 14, 7)
    ctx.fill()
    ctx.strokeStyle = '#a47953'
    ctx.lineWidth = 1.5
    for (const radius of [44, 64, 86]) {
      ctx.beginPath()
      ctx.arc(120, 205, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.strokeStyle = '#ffe1b8'
    ctx.lineWidth = 4
    bluetooth(ctx, 120, 205, 56)
    ctx.fillStyle = '#c99b6f'
    ctx.fillRect(91, 392, 58, 3)
  })
  const screen = new THREE.Mesh(
    own(new THREE.PlaneGeometry(0.914, 1.65).rotateX(-Math.PI / 2)),
    own(new THREE.MeshBasicMaterial({ map: screenMap, alphaTest: 0.3, toneMapped: false })),
  )
  screen.position.y = 0.097
  phone.add(screen)
  return phone
}

function makeBusPair(
  own: OwnResource, from: THREE.Group, start: [number, number, number][],
  to: THREE.Group, end: [number, number, number][], color: number,
) {
  const group = new THREE.Group()
  const material = own(new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false }))
  const points = 16
  const curve = new THREE.CubicBezierCurve3()
  const sample = new THREE.Vector3()
  const departure = new THREE.Vector3(0.55, 0.37, 0.12)
  const arrival = new THREE.Vector3(-0.39, -0.12, 0.24)
  const wires = start.map(([x, y, z], index) => {
    const geometry = own(new THREE.BufferGeometry())
    const vertices = new THREE.BufferAttribute(new Float32Array((points + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', vertices)
    const wire = new THREE.Line(geometry, material)
    wire.frustumCulled = false
    group.add(wire)
    return { fromPin: [x, y + 0.045, z] as const, toPin: end[index], vertices }
  })
  function update(open: number) {
    group.visible = open > 0.06
    if (!group.visible) return
    material.opacity = 0.78 * smoothstep(open, 0.06, 0.7)
    from.updateMatrix()
    to.updateMatrix()
    for (const { fromPin, toPin, vertices } of wires) {
      curve.v0.set(...fromPin).applyMatrix4(from.matrix)
      curve.v3.set(...toPin).applyMatrix4(to.matrix)
      curve.v1.copy(curve.v0).addScaledVector(departure, open)
      curve.v2.copy(curve.v3).addScaledVector(arrival, open)
      for (let i = 0; i <= points; i++) {
        curve.getPoint(i / points, sample)
        vertices.setXYZ(i, sample.x, sample.y, sample.z)
      }
      vertices.needsUpdate = true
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
  return { object, corners }
}

function separation(progress: number, delay: number) {
  return smoothstep(progress, 0.24 + delay, 0.39 + delay)
    * (1 - smoothstep(progress, 0.527 - delay * 0.52, 0.622 - delay * 0.46))
}

export function createMotionTrackScene(
  container: HTMLElement, framing: HTMLElement, initialTheme: Theme, onFirstFrame: () => void,
) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' })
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
    const output = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, powerPreference: 'high-performance' })
    renderer = output
    output.setClearColor(0, 0)
    output.toneMapping = THREE.ACESFilmicToneMapping
    output.toneMappingExposure = 1.13
    canvas.className = 'block size-full'
    canvas.setAttribute('aria-hidden', 'true')

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 200)
    const sky = new THREE.HemisphereLight(0xf6eee3, 0x8c7763, 1)
    const key = new THREE.DirectionalLight(0xfff3de, 2.9)
    const rim = new THREE.DirectionalLight(0xe9c8a1, 2.3)
    const fill = new THREE.DirectionalLight(0xf2e7db, 0.65)
    key.position.set(-4, 7, 4.5)
    rim.position.set(4.8, 3.7, -4.8)
    fill.position.set(3.5, 1.2, 5)
    scene.add(sky, key, rim, fill)

    const pmrem = new THREE.PMREMGenerator(output)
    try {
      scene.environment = own(pmrem.fromEquirectangular(studioEnvironment(own))).texture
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
    const layers = [base, strap, battery, logic, imu, oled, cover]
    const layerBounds = layers.map(fitPoints)
    const axes = makeAxes(own)
    const axesBounds = fitPoints(axes.group)
    const sensorBus = makeBusPair(own, logic, hardware.sensorPins, imu, [[0.603, 0.353, 0.162], [0.471, 0.353, 0.162]], 0xb0894e)
    const displayBus = makeBusPair(own, logic, hardware.displayPins, oled, [[0.249, 0.542, -1.23], [0.083, 0.542, -1.23]], 0xb5664f)
    root.add(...layers, axes.group, sensorBus.group, displayBus.group)

    const radio = new THREE.Group()
    const receiver = makeReceiver(own)
    const receiverBounds = fitPoints(receiver)
    radio.add(receiver)
    const ringGeometry = own(new THREE.RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2))
    const packetGeometry = own(new THREE.BoxGeometry(0.125, 0.049, 0.055))
    const path = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.83, 0.67, -0.75), new THREE.Vector3(1.39, 0.83, -0.68),
      new THREE.Vector3(1.72, -0.19, -0.19), new THREE.Vector3(1.98, -0.38, -0.10),
    )
    const trailMaterial = own(new THREE.LineDashedMaterial({
      color: 0xb87b55, dashSize: 0.058, gapSize: 0.057, transparent: true, depthWrite: false, toneMapped: false,
    }))
    const trail = new THREE.Line(own(new THREE.BufferGeometry().setFromPoints(path.getPoints(32))), trailMaterial)
    trail.computeLineDistances()
    radio.add(trail)
    const alongPath = new THREE.Vector3()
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
      ring.position.set(0.48, 0.728, -0.77)
      ring.rotation.z = -0.06
      radio.add(ring)
      return ring
    })
    root.add(radio)

    let width = 0
    let height = 0
    let ratio = 0
    let frameWidth = 0
    let frameHeight = 0
    let progress = 0
    let targetProgress = 0
    let progressVelocity = 0
    const pointer = new THREE.Vector2()
    const targetPointer = new THREE.Vector2()
    const focus = new THREE.Vector3()
    const direction = new THREE.Vector3()
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    const relative = new THREE.Vector3()
    const neutralRim = new THREE.Color()
    const amberRim = new THREE.Color()
    let dark = initialTheme === 'dark'
    let reduced = false
    let active = false
    let rendered = false
    let previousTime = 0
    let elapsed = 0
    let heroTime = 0
    let syncTime = 0
    let lastReps = -1
    let lastSynced = false
    let lastWave = -1
    let lastFov = -1

    function fitDistance(part: ReturnType<typeof fitPoints>, horizontal: number, vertical: number) {
      let distance = 0
      for (const corner of part.corners) {
        relative.copy(corner).applyMatrix4(part.object.matrixWorld).sub(focus)
        const depth = relative.dot(direction)
        distance = Math.max(distance,
          depth + Math.abs(relative.dot(right)) / horizontal,
          depth + Math.abs(relative.dot(up)) / vertical)
      }
      return distance
    }

    function pose(delta: number) {
      // Integrate a critically damped spring so the camera behaves the same at different refresh rates.
      const frequency = 23
      const offset = progress - targetProgress
      const rate = progressVelocity + frequency * offset
      const decay = Math.exp(-frequency * delta)
      progress = clamp(targetProgress + (offset + rate * delta) * decay, 0, 1)
      progressVelocity = (progressVelocity - frequency * rate * delta) * decay
      if (reduced || (Math.abs(progress - targetProgress) < 0.00015 && Math.abs(progressVelocity) < 0.003)) {
        progress = targetProgress
        progressVelocity = 0
      }
      pointer.lerp(targetPointer, 1 - Math.exp(-delta * 8.5))

      const p = progress
      const orbit = smoothstep(p, 0, 0.25)
      const open = separation(p, 0.014)
      const curlAngle = smoothstep(p, 0.55, 0.63) * (1 - smoothstep(p, 0.77, 0.87))
      const turns = 2 * smoothstep(p, 0.608, 0.805)
      const bend = Math.sin(Math.PI * turns) ** 2
      const sync = smoothstep(p, 0.797, 0.906)
      const isHero = p < 0.242
      const moving = !reduced && (isHero || sync > 0.002)
      if (!reduced) elapsed += delta
      heroTime = isHero ? heroTime + (reduced ? 0 : delta) : 0
      syncTime = sync > 0.002 ? syncTime + (reduced ? 0 : delta) : 0

      const shellLift = separation(p, 0)
      const displayLift = separation(p, 0.025)
      const boardLift = separation(p, 0.038)
      const sensorLift = separation(p, 0.050)
      const powerLift = separation(p, 0.062)
      const trayDrop = separation(p, 0.072)
      const strapDrop = separation(p, 0.083)
      cover.position.set(-0.31 * shellLift, 2.00 * shellLift, -0.21 * shellLift)
      cover.rotation.set(0.05 * shellLift, -0.09 * shellLift, -0.11 * shellLift)
      oled.position.set(0.79 * displayLift, 1.32 * displayLift, -0.39 * displayLift)
      oled.rotation.y = 0.15 * displayLift
      logic.position.set(-0.29 * boardLift, 0.58 * boardLift, 0.08 * boardLift)
      imu.position.set(0.69 * sensorLift, 0.55 * sensorLift, 0.38 * sensorLift)
      imu.rotation.y = -0.19 * sensorLift
      battery.position.set(0.16 * powerLift, -0.21 * powerLift, 0.40 * powerLift)
      base.position.set(0, -1.01 * trayDrop, 0.22 * trayDrop)
      strap.position.set(0.04 * strapDrop, -1.94 * strapDrop, 0.12 * strapDrop)
      sensorBus.update(Math.min(boardLift, sensorLift))
      displayBus.update(Math.min(boardLift, displayLift))
      const ledPulse = reduced ? 0.78 : 0.72 + 0.28 * Math.sin(elapsed * 5.3 + p * 28)
      statusLight.visible = boardLift > 0.16
      statusLight.material.opacity = 0.94 * boardLift * ledPulse
      led.emissiveIntensity = 0.55 + 1.25 * boardLift * ledPulse

      const drift = reduced ? 0 : (Math.sin(heroTime * 1.7) * (1 - orbit) + Math.sin(syncTime * 1.4) * sync) * 0.065
      root.position.set(-0.16 * bend, bend * 0.34 + drift, -0.14 * bend)
      root.rotation.set(
        0.065 - 0.11 * open + bend * 0.77 + pointer.y * 0.063,
        -0.37 + orbit * 0.27 - sync * 0.19 + pointer.x * 0.10,
        0.075 + bend * 0.29 - open * 0.052,
      )

      axes.group.visible = curlAngle > 0.005
      axes.group.position.set(1.04, 0.80, 0.38)
      axes.group.scale.setScalar(0.67 + 0.31 * curlAngle + 0.18 * bend)
      axes.sweeps.forEach((sweep, index) => { sweep.rotation.z = turns * (1.6 + index * 0.9) + index * 1.6 })
      axes.materials.forEach(material => { material.opacity = 0.87 * curlAngle })

      const linked = sync > 0.66 && (reduced || syncTime > 0.51)
      radio.visible = sync > 0.002
      receiver.scale.setScalar(0.78 * sync)
      receiver.position.set(1.98, -0.48, -0.10)
      receiver.rotation.set(0.15, -0.14, -0.07)
      trailMaterial.opacity = sync * (linked ? 0.68 : 0.31)
      for (const [index, packet] of packets.entries()) {
        const travel = reduced ? 0.25 + index * 0.24 : euclideanModulo(syncTime * 0.87 - index / 3, 1)
        packet.position.copy(path.getPoint(travel, alongPath))
        packet.rotation.y = 0.35 - travel * 0.62
        packet.material.opacity = sync * Math.sin(Math.PI * travel)
      }
      for (const [index, ring] of rings.entries()) {
        const pulse = reduced ? 0.22 + index * 0.19 : euclideanModulo(syncTime * 0.54 - index / rings.length, 1)
        const reach = frameWidth < 500 ? 1.82 : 2.51
        ring.scale.setScalar(0.38 + reach * pulse)
        ring.material.opacity = sync * smoothstep(pulse, 0, 0.12) * (1 - pulse) ** 1.45 * (dark ? 0.82 : 0.62)
      }

      const reps = 8 + (isHero ? Math.min(2, Math.floor(heroTime / 2.4)) : Math.floor(turns + 0.00001))
      const wave = Math.floor(isHero ? heroTime * 6 : turns * 24)
      if (reps !== lastReps || linked !== lastSynced || wave !== lastWave) {
        drawOled(display.ctx, reps, linked, wave * 0.31, bend)
        displayMap.needsUpdate = true
        lastReps = reps
        lastSynced = linked
        lastWave = wave
      }

      const warmShift = clamp(open * 0.89 + curlAngle * 0.38 + sync * 0.94, 0, 1)
      key.position.set(lerp(-4.8, -1.4, orbit) - open * 2.4, 6.2 + open * 2.0, 4.6 - sync * 2.8)
      key.intensity = (dark ? 2.63 : 2.87) + (1 - orbit) * 0.4 - warmShift * 0.37
      rim.position.set(lerp(-1.1, 5.2, orbit) + sync * 1.1, 2.5 + open * 1.3, -4.8 + curlAngle * 1.98)
      rim.color.copy(neutralRim).lerp(amberRim, warmShift)
      rim.intensity = (dark ? 2.55 : 1.81) + 1.18 * warmShift + 0.55 * Math.sin(orbit * Math.PI)
      shadow.position.set(0.19 * sync, -1.76 - strapDrop * 1.70, open * 0.12)
      shadow.scale.set(4.1 + 1.42 * open + sync, 1, 4.2 + 0.74 * bend + open)
      shadow.material.opacity = (dark ? 0.82 : 0.24) * (1 - 0.41 * bend)
      reflection.position.set(shadow.position.x - 0.13, shadow.position.y + 0.012, shadow.position.z - 0.16)
      reflection.scale.set(4.98 + sync * 1.14 + open * 0.67, 1, 3.93 + open * 0.47)
      reflection.material.opacity = (dark ? 0.19 : 0.55) + warmShift * 0.12

      const azimuth = lerp(0.78, 0.45, orbit) + open * 0.33 - curlAngle * 0.46 + sync * 0.23 + pointer.x * 0.036
      const elevation = lerp(0.38, 0.64, orbit) - open * 0.26 - curlAngle * 0.15 + sync * 0.03 - pointer.y * 0.032
      direction.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      right.set(Math.cos(azimuth), 0, -Math.sin(azimuth))
      up.crossVectors(direction, right)
      focus.set(0.11 + open * 0.10 + sync * 0.44, lerp(-0.14, -0.33, orbit) + open * 0.22 + bend * 0.32, -0.06)
      const nextFov = lerp(35, 42, orbit) + open * 6 + curlAngle * 3 - sync * 2
      camera.fov = nextFov
      const tangent = Math.tan(THREE.MathUtils.degToRad(nextFov * 0.5))
      const fill = (frameWidth > 520 ? 0.96 : 0.94) - sync * 0.026
      const horizontal = tangent * frameWidth / height * fill
      const vertical = tangent * frameHeight / height * fill
      root.updateMatrixWorld(true)
      let distance = 0
      for (const part of layerBounds) distance = Math.max(distance, fitDistance(part, horizontal, vertical))
      distance = Math.max(distance, lerp(distance, fitDistance(axesBounds, horizontal, vertical), curlAngle))
      distance = Math.max(distance, lerp(distance, fitDistance(receiverBounds, horizontal, vertical), sync))
      const macro = (1 - smoothstep(p, 0.07, 0.23)) * (frameWidth > 570 && frameHeight > 430 ? 0.16 : 0.038)
      const dolly = 1.006 - macro + orbit * 0.08 - open * 0.083 + sync * 0.085
      camera.position.copy(focus).addScaledVector(direction, distance * dolly)
      camera.lookAt(focus)
      if (Math.abs(nextFov - lastFov) > 0.001) {
        lastFov = nextFov
        camera.updateProjectionMatrix()
      }
      output.render(scene, camera)
      if (!rendered) {
        rendered = true
        onFirstFrame()
      }

      return !reduced && (moving || progress !== targetProgress || pointer.distanceToSquared(targetPointer) > 0.00001)
    }

    function requestFrame() {
      if (active && !disposed && !frame) frame = requestAnimationFrame(tick)
    }

    function tick(time: number) {
      frame = 0
      if (!active || disposed) return
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.06) : 1 / 60
      previousTime = time
      if (pose(delta)) requestFrame()
      else previousTime = 0
    }

    function resize() {
      if (disposed) return
      const nextWidth = Math.max(1, container.clientWidth)
      const nextHeight = Math.max(1, container.clientHeight)
      const nextRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      if (nextWidth !== width || nextHeight !== height || nextRatio !== ratio) {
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
      scene.environmentIntensity = dark ? 0.83 : 0.95
      sky.color.setHex(dark ? 0xdecbb3 : 0xf8eee0)
      sky.groundColor.setHex(dark ? 0x524234 : 0x998a79)
      sky.intensity = dark ? 0.92 : 1.21
      key.color.setHex(dark ? 0xffe6cb : 0xfff4e7)
      neutralRim.setHex(dark ? 0xe9d5bc : 0xf4e9dc)
      amberRim.setHex(dark ? 0xdfaa74 : 0xe4bd95)
      fill.intensity = dark ? 0.46 : 0.68
      shadow.material.color.setHex(dark ? 0x080605 : 0x604a38)
      reflection.material.color.setHex(dark ? 0x8a5f37 : 0xfff4e5)
      trailMaterial.color.setHex(dark ? 0xd9a576 : 0xa15b38)
      packets.forEach(packet => packet.material.color.setHex(dark ? 0xffd6ab : 0x9d4a2f))
      rings.forEach(ring => ring.material.color.setHex(dark ? 0xe2ad77 : 0xa65d32))
      requestFrame()
    }

    if (gl.isContextLost()) throw new Error('WebGL context was lost during setup')
    container.append(canvas)
    resize()
    setTheme(initialTheme)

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
          targetPointer.set(0, 0)
          pointer.set(0, 0)
        }
        requestFrame()
      },
      setPointer(x: number, y: number) {
        if (reduced) return
        targetPointer.set(clamp(x, -1, 1), clamp(y, -1, 1))
        requestFrame()
      },
      setTheme,
      resize,
      setActive(value: boolean) {
        if (disposed || active === value) return
        active = value
        previousTime = 0
        if (active) {
          progress = targetProgress
          progressVelocity = 0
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
