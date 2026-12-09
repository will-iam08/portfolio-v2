import * as THREE from 'three'
import type { Theme } from '../../types/portfolio'
import { buildHardware, makeCanvas, paintTexture } from './motionTrackHardware'
import type { OwnResource } from './motionTrackHardware'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const syncDuration = 1.8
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

function drawOled(ctx: CanvasRenderingContext2D, reps: number, synced: boolean) {
  const background = ctx.createLinearGradient(0, 0, 320, 420)
  background.addColorStop(0, '#122f40')
  background.addColorStop(0.6, '#0a1f2c')
  background.addColorStop(1, '#07151d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 320, 420)
  ctx.strokeStyle = '#91dce41f'
  ctx.lineWidth = 2
  ctx.strokeRect(14, 14, 292, 392)

  ctx.fillStyle = '#45808d'
  for (let y = 56; y < 376; y += 8) {
    for (let x = 30; x < 296; x += 8) {
      ctx.globalAlpha = 0.17
      ctx.fillRect(x, y, 2, 2)
    }
  }
  ctx.globalAlpha = 1

  ctx.strokeStyle = synced ? '#88f4f4' : '#45707a'
  ctx.lineWidth = 3
  bluetooth(ctx, 274, 51, 23)
  ctx.fillStyle = '#578d98'
  ctx.fillRect(37, 51, 21, 3)

  for (const [column, digit] of String(reps).padStart(2, '0').split('').entries()) {
    const x = 40 + column * 132
    const y = 96
    ctx.lineWidth = 12
    ctx.lineCap = 'square'
    segments.forEach(([x1, y1, x2, y2], index) => {
      ctx.strokeStyle = digits[Number(digit)].includes(String(index)) ? '#8bf4f5' : '#233f4e'
      ctx.beginPath()
      ctx.moveTo(x + x1, y + y1)
      ctx.lineTo(x + x2, y + y2)
      ctx.stroke()
    })
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i < reps ? '#75e5eb' : '#2b4b5b'
    ctx.fillRect(39 + i * 21, 311, 12, 10)
  }
  ctx.font = '22px monospace'
  ctx.fillStyle = '#65b8c4'
  ctx.textAlign = 'right'
  ctx.fillText('/12', 284, 369)
}

function studioEnvironment(own: OwnResource) {
  const map = paintTexture(own, 512, 256, ctx => {
    ctx.fillStyle = '#293743'
    ctx.fillRect(0, 0, 512, 256)
    const softboxes = [
      [89, 50, 113, 71, '#f9eee3'],
      [349, 78, 62, 121, '#93cce3'],
      [216, 100, 79, 35, '#b4c2ca'],
      [450, 177, 96, 24, '#91a2ad'],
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

function makeShadow(own: OwnResource) {
  const map = paintTexture(own, 128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 7, 64, 64, 64)
    gradient.addColorStop(0, '#ffffffee')
    gradient.addColorStop(0.52, '#ffffff65')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  const material = own(new THREE.MeshBasicMaterial({
    map, color: 0x162638, transparent: true, depthWrite: false, toneMapped: false,
  }))
  return new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), material)
}

function makeAxes(own: OwnResource) {
  const group = new THREE.Group()
  const shaft = own(new THREE.CylinderGeometry(0.011, 0.011, 0.72, 10))
  const head = own(new THREE.ConeGeometry(0.055, 0.13, 12))
  const up = new THREE.Vector3(0, 1, 0)
  const directions = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), up]
  const colors = ['#ea7165', '#61b39a', '#5f9df2']
  const materials: (THREE.MeshBasicMaterial | THREE.SpriteMaterial)[] = []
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
  }
  return { group, materials }
}

function makeReceiver(own: OwnResource) {
  const phone = new THREE.Group()
  const body = own(new THREE.MeshStandardMaterial({ color: 0x6e8996, metalness: 0.74, roughness: 0.24 }))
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
    ctx.fillStyle = '#071a24'
    ctx.fill()
    ctx.clip()
    const glow = ctx.createRadialGradient(120, 205, 0, 120, 205, 132)
    glow.addColorStop(0, '#163e51')
    glow.addColorStop(1, '#071a24')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 240, 440)
    ctx.fillStyle = '#000b11'
    ctx.beginPath()
    ctx.roundRect(89, 13, 62, 14, 7)
    ctx.fill()
    ctx.strokeStyle = '#4c98a8'
    ctx.lineWidth = 1.5
    for (const radius of [44, 64, 86]) {
      ctx.beginPath()
      ctx.arc(120, 205, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.strokeStyle = '#99f6f4'
    ctx.lineWidth = 4
    bluetooth(ctx, 120, 205, 56)
    ctx.fillStyle = '#5ca7b1'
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

export function createMotionTrackScene(container: HTMLElement, initialTheme: Theme) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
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
    const output = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    renderer = output
    output.setClearColor(0, 0)
    output.toneMapping = THREE.ACESFilmicToneMapping
    output.toneMappingExposure = 1.13
    canvas.className = 'block size-full'
    canvas.setAttribute('aria-hidden', 'true')

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 38)
    const sky = new THREE.HemisphereLight(0xf3f7ff, 0x848a91, 1)
    const key = new THREE.DirectionalLight(0xfff3de, 2.9)
    const rim = new THREE.DirectionalLight(0x95d6ec, 2.3)
    const fill = new THREE.DirectionalLight(0xe2eff4, 0.65)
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
    const shadow = makeShadow(own)
    scene.add(shadow, root)
    const display = makeCanvas(320, 420)
    const displayMap = own(new THREE.CanvasTexture(display.canvas))
    displayMap.colorSpace = THREE.SRGBColorSpace
    displayMap.anisotropy = Math.min(output.capabilities.getMaxAnisotropy(), 8)
    const { base, cover, straps, battery, logic, imu, oled, sensorPins, displayPins } = buildHardware(own, displayMap)
    const axes = makeAxes(own)
    const sensorBus = makeBusPair(own, logic, sensorPins, imu, [[0.603, 0.353, 0.162], [0.471, 0.353, 0.162]], 0x469c77)
    const displayBus = makeBusPair(own, logic, displayPins, oled, [[0.249, 0.542, -1.23], [0.083, 0.542, -1.23]], 0x4d9bc5)
    root.add(base, straps, battery, logic, imu, oled, cover, axes.group, sensorBus.group, displayBus.group)

    const radio = new THREE.Group()
    const receiver = makeReceiver(own)
    radio.add(receiver)
    const ringGeometry = own(new THREE.RingGeometry(0.978, 1, 80).rotateX(-Math.PI / 2))
    const packetGeometry = own(new THREE.BoxGeometry(0.125, 0.049, 0.055))
    const path = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.91, 0.64, -0.75), new THREE.Vector3(1.43, 0.84, -0.68),
      new THREE.Vector3(1.82, -0.24, -0.19), new THREE.Vector3(2.03, -0.46, -0.10),
    )
    const trailMaterial = own(new THREE.LineDashedMaterial({
      color: 0x45b3ce, dashSize: 0.058, gapSize: 0.057, transparent: true, depthWrite: false, toneMapped: false,
    }))
    const trail = new THREE.Line(own(new THREE.BufferGeometry().setFromPoints(path.getPoints(32))), trailMaterial)
    trail.computeLineDistances()
    radio.add(trail)
    const alongPath = new THREE.Vector3()
    const packets = Array.from({ length: 3 }, () => {
      const material = own(new THREE.MeshBasicMaterial({ color: 0x45b3ce, transparent: true, depthWrite: false, toneMapped: false }))
      const packet = new THREE.Mesh(packetGeometry, material)
      const ring = new THREE.Mesh(ringGeometry, material)
      radio.add(packet, ring)
      return { packet, ring, material }
    })
    root.add(radio)

    let aspect = 1
    let width = 0
    let height = 0
    let ratio = 0
    let progress = 0
    let targetProgress = 0
    const pointer = new THREE.Vector2()
    const targetPointer = new THREE.Vector2()
    let reduced = false
    let active = false
    let previousTime = 0
    let pulseTime = 0
    let lastReps = -1
    let lastSynced = false

    function pose(delta: number) {
      const damping = reduced ? 1 : 1 - Math.exp(-delta * 11)
      progress = lerp(progress, targetProgress, damping)
      if (Math.abs(progress - targetProgress) < 0.002) progress = targetProgress
      pointer.lerp(targetPointer, damping)

      const orbit = smoothstep(progress, 0, 1.05)
      const open = smoothstep(progress, 0.94, 1.44) * (1 - smoothstep(progress, 1.69, 2.12))
      const float = Math.sin(Math.PI * (progress - 1.25) * 2) * open * 0.086
      const turns = 2 * clamp((progress - 2.08) / 0.69, 0, 1)
      const bend = Math.sin(Math.PI * turns) ** 2
      const sensing = smoothstep(progress, 2.08, 2.24) * (1 - smoothstep(progress, 2.82, 3.03))
      const sync = smoothstep(progress, 3.04, 3.63)

      cover.position.set(-0.38 * open, 1.68 * open + float, -0.25 * open)
      cover.rotation.z = -0.10 * open
      oled.position.set(0.88 * open, 0.92 * open - float * 0.42, -0.44 * open)
      oled.rotation.y = 0.15 * open
      logic.position.set(-0.21 * open, 0.21 * open, 0.13 * open)
      imu.position.set(0.58 * open, 0.46 * open + float * 0.54, 0.32 * open)
      imu.rotation.y = -0.20 * open
      sensorBus.update(open)
      displayBus.update(open)
      battery.position.set(0.14 * open, -0.44 * open - float * 0.38, 0.49 * open)
      base.position.set(0, -0.83 * open, 0.39 * open)
      straps.position.set(0, -1.01 * open, 0.39 * open)
      root.position.y = 0.31 * bend
      root.rotation.set(
        0.03 - 0.13 * open + bend * 0.79 + pointer.y * 0.075,
        -0.43 + orbit * 0.48 - sync * 0.21 + pointer.x * 0.105,
        0.06 + bend * 0.25 - open * 0.04,
      )

      axes.group.visible = sensing > 0.004
      axes.group.position.set(0.73, 0.89, 0.48)
      axes.group.scale.setScalar(0.91 + 0.22 * bend)
      axes.materials.forEach(material => { material.opacity = 0.94 * sensing })

      pulseTime = sync > 0.42 ? Math.min(syncDuration, pulseTime + delta) : 0
      const pulse = reduced ? syncDuration : pulseTime
      const linked = sync > 0.75 && pulse >= 0.82
      radio.visible = sync > 0.004
      receiver.scale.setScalar(sync)
      receiver.position.set(2.03 + 0.36 * (1 - sync), -0.59, -0.1)
      receiver.rotation.set(0.12, -0.16, -0.06)
      trailMaterial.opacity = sync * (linked ? 0.55 : 0.28)
      packets.forEach(({ packet, ring, material }, index) => {
        const travel = clamp((pulse - index * 0.22) / 0.98, 0, 1)
        const settle = Math.sin(Math.PI * travel)
        packet.position.copy(path.getPoint(travel, alongPath))
        packet.rotation.y = 0.35
        ring.position.set(0.77, 0.696, -0.84)
        ring.scale.setScalar(0.43 + travel * 1.12)
        material.opacity = sync * settle * (1 - 0.54 * travel)
      })

      const reps = 8 + Math.floor(turns + 0.00001)
      if (reps !== lastReps || linked !== lastSynced) {
        drawOled(display.ctx, reps, linked)
        displayMap.needsUpdate = true
        lastReps = reps
        lastSynced = linked
      }

      shadow.position.set(0.25 * sync, -1.66 - open, 0.29 * open)
      shadow.scale.set(3.95 + sync * 1.5, 1, 5.0 + open * 0.28)
      camera.position.set(4.0 - orbit * 1.38 + sync * 1.24, 6.0 - open * 2.16 + 0.48 * sync, 6.75 - bend * 0.30)
      camera.lookAt(0.48 * sync, -0.28 + open * 0.28 + bend * 0.24, 0.10)
      const vertical = Math.max(2.30 + 1.03 * open + 0.12 * sensing, (1.93 + 0.78 * open + 0.76 * sync) / aspect)
      camera.left = -vertical * aspect
      camera.right = vertical * aspect
      camera.top = vertical
      camera.bottom = -vertical
      camera.updateProjectionMatrix()
      output.render(scene, camera)

      return Math.abs(progress - targetProgress) > 0
        || pointer.distanceToSquared(targetPointer) > 0.00001
        || (sync > 0.42 && pulse < syncDuration)
    }

    function requestFrame() {
      if (active && !disposed && !frame) frame = requestAnimationFrame(tick)
    }

    function tick(time: number) {
      frame = 0
      if (!active || disposed) return
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.12) : 1 / 60
      previousTime = time
      if (pose(delta)) requestFrame()
      else previousTime = 0
    }

    function resize() {
      if (disposed) return
      const nextWidth = Math.max(1, container.clientWidth)
      const nextHeight = Math.max(1, container.clientHeight)
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2)
      if (nextWidth === width && nextHeight === height && nextRatio === ratio) return
      width = nextWidth
      height = nextHeight
      ratio = nextRatio
      aspect = width / height
      output.setPixelRatio(ratio)
      output.setSize(width, height, false)
      requestFrame()
    }

    function setTheme(theme: Theme) {
      const dark = theme === 'dark'
      scene.environmentIntensity = dark ? 0.84 : 0.92
      sky.color.setHex(dark ? 0xb2c5d4 : 0xf5f9ff)
      sky.groundColor.setHex(dark ? 0x43505f : 0x92999e)
      sky.intensity = dark ? 0.92 : 1.21
      key.color.setHex(dark ? 0xf5ede4 : 0xfff2df)
      key.intensity = dark ? 2.52 : 2.83
      rim.color.setHex(dark ? 0x84d3ed : 0xc7e5f3)
      rim.intensity = dark ? 2.64 : 1.88
      fill.intensity = dark ? 0.46 : 0.68
      shadow.material.color.setHex(dark ? 0x03060a : 0x30495a)
      shadow.material.opacity = dark ? 0.67 : 0.26
      trailMaterial.color.setHex(dark ? 0x79e5f1 : 0x137c99)
      packets.forEach(({ material }) => material.color.setHex(dark ? 0x79e5f1 : 0x137c99))
      requestFrame()
    }

    if (gl.isContextLost()) throw new Error('WebGL context was lost during setup')
    container.append(canvas)
    resize()
    setTheme(initialTheme)

    return {
      canvas,
      setProgress(value: number) {
        const next = clamp(value, 0, 4)
        if (next === targetProgress) return
        targetProgress = next
        requestFrame()
      },
      setReducedMotion(value: boolean) {
        reduced = value
        if (reduced) {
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
