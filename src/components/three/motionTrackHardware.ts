import * as THREE from 'three'

export type OwnResource = <T extends { dispose(): void }>(resource: T) => T
type Point = readonly [number, number]
type Position = [number, number, number]

const enclosure: Point[] = [
  [-0.78, -1.80], [0.78, -1.80], [1.10, -1.51], [1.04, -0.68],
  [1.16, 0.38], [1.06, 1.29], [0.73, 1.69], [-0.73, 1.69],
  [-1.06, 1.29], [-1.16, 0.38], [-1.04, -0.68], [-1.10, -1.51],
]

const lid: Point[] = [
  [-0.62, -1.69], [0.62, -1.69], [0.82, -1.41], [0.76, -0.65],
  [0.92, 0.69], [0.77, 1.35], [0.47, 1.57], [-0.47, 1.57],
  [-0.77, 1.35], [-0.92, 0.69], [-0.76, -0.65], [-0.82, -1.41],
]

const esp32PinLabels = [
  ['EN', 'VP', 'VN', '34', '35', '32', '33', '25', '26', '27', '14', '12', '13', 'GND', 'VIN'],
  ['23', '22', 'TX0', 'RX0', '21', '19', '18', '5', 'TX2', 'RX2', '4', '2', '15', 'GND', '3V3'],
]

function profile(points: Point[]) {
  const shape = new THREE.Shape()
  shape.moveTo(points[0][0], -points[0][1])
  for (const [x, z] of points.slice(1)) shape.lineTo(x, -z)
  shape.closePath()
  return shape
}

function rounded(x: number, z: number, width: number, length: number, radius: number) {
  const left = x - width / 2
  const right = x + width / 2
  const bottom = -z - length / 2
  const top = -z + length / 2
  const r = radius
  const shape = new THREE.Shape()
  shape.moveTo(left + r, bottom)
  shape.lineTo(right - r, bottom)
  shape.quadraticCurveTo(right, bottom, right, bottom + r)
  shape.lineTo(right, top - r)
  shape.quadraticCurveTo(right, top, right - r, top)
  shape.lineTo(left + r, top)
  shape.quadraticCurveTo(left, top, left, top - r)
  shape.lineTo(left, bottom + r)
  shape.quadraticCurveTo(left, bottom, left + r, bottom)
  return shape
}

function hole(x: number, z: number, radius: number) {
  return new THREE.Path().absarc(x, -z, radius, 0, Math.PI * 2, true)
}

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is unavailable')
  return { canvas, ctx }
}

export function paintTexture(
  own: OwnResource, width: number, height: number,
  paint: (ctx: CanvasRenderingContext2D) => void, colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
) {
  const { canvas, ctx } = makeCanvas(width, height)
  paint(ctx)
  const texture = own(new THREE.CanvasTexture(canvas))
  texture.colorSpace = colorSpace
  return texture
}

function grain(own: OwnResource, brushed = false) {
  const texture = paintTexture(own, 128, 128, ctx => {
    const pixels = ctx.createImageData(128, 128)
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const noise = ((x * 1487 ^ y * 1973 ^ x * y * 139) & 63) - 31
        const value = brushed ? 137 + ((y * 37) % 32) - 16 + noise * 0.19 : 139 + noise
        const index = (y * 128 + x) * 4
        pixels.data.set([value, value, value, 255], index)
      }
    }
    ctx.putImageData(pixels, 0, 0)
  }, THREE.NoColorSpace)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(brushed ? 1 : 2, 2)
  return texture
}

function weave(own: OwnResource) {
  const map = paintTexture(own, 128, 128, ctx => {
    ctx.fillStyle = '#262a30'
    ctx.fillRect(0, 0, 128, 128)
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const over = (x + y) % 8 === 0
        ctx.fillStyle = over ? '#3d434d' : '#2f353d'
        ctx.fillRect(x, y, over ? 3 : 4, over ? 4 : 3)
        ctx.fillStyle = over ? '#565e6b' : '#444b55'
        ctx.fillRect(x, y, over ? 1 : 4, 1)
      }
    }
    for (const y of [7, 119]) {
      ctx.fillStyle = '#1b1e23'
      ctx.fillRect(0, y - 1, 128, 6)
      ctx.fillStyle = '#6b7380'
      for (let x = 2; x < 128; x += 16) ctx.fillRect(x, y, 10, 2)
    }
  })
  map.wrapS = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

// A bevelled ribbon with UVs running along the strap, including the selvage.
function strapGeometry(radius: number, height: number, width: number) {
  const positions: number[] = []
  const indices: number[] = []
  const uv: number[] = []
  const segments = 80
  const edge = 0.016
  const half = width / 2
  const section = [
    [0, -half + edge], [0, half - edge], [-edge, half], [-0.061, half],
    [-0.077, half - edge], [-0.077, -half + edge], [-0.061, -half], [-edge, -half],
  ]
  for (let face = 0; face < section.length; face++) {
    const start = positions.length / 3
    for (let segment = 0; segment <= segments; segment++) {
      const theta = segment / segments * Math.PI * 2
      for (const [offset, z] of [section[face], section[(face + 1) % section.length]]) {
        positions.push(Math.sin(theta) * (radius + offset), Math.cos(theta) * (height + offset) - height - 0.12, z)
        uv.push(segment / segments * 7, (z + half) / width)
      }
      if (segment < segments) {
        const a = start + segment * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function buildHardware(own: OwnResource, oledTexture: THREE.Texture) {
  const matte = (color: number, roughness = 0.76, metalness = 0.02) =>
    own(new THREE.MeshStandardMaterial({ color, roughness, metalness }))

  const polymer = matte(0xd6d5d1, 0.68, 0.02)
  polymer.bumpMap = grain(own)
  polymer.bumpScale = 0.0085
  const bevel = matte(0xb2b4b7, 0.42, 0.16)
  bevel.bumpMap = polymer.bumpMap
  bevel.bumpScale = polymer.bumpScale
  const tray = matte(0xc5c4c0, 0.72, 0.02)
  const seam = matte(0x1b1e23, 0.85)
  const glass = own(new THREE.MeshPhysicalMaterial({
    color: 0x0c0f14, roughness: 0.16, metalness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.1,
  }))
  const steel = matte(0xcbd2d9, 0.26, 0.88)
  steel.roughnessMap = grain(own, true)
  steel.bumpMap = steel.roughnessMap
  steel.bumpScale = 0.003
  const solder = matte(0xd3d8de, 0.34, 0.62)
  const gold = matte(0xd4af5a, 0.30, 0.78)
  const pcbEdge = matte(0x8c9689)
  const board = matte(0x14473b, 0.62)
  const breakout = matte(0x155b8a, 0.58)
  const chip = matte(0x191d22, 0.78)
  const ceramic = matte(0xa89178, 0.7)
  const pouch = matte(0xd4d9df, 0.32, 0.62)
  pouch.bumpMap = steel.bumpMap
  pouch.bumpScale = 0.004
  const tape = matte(0xb8732a, 0.54)
  const fabric = matte(0xffffff, 0.97, 0)
  fabric.map = weave(own)
  fabric.bumpMap = fabric.map
  fabric.bumpScale = 0.012
  const led = own(new THREE.MeshStandardMaterial({ color: 0x7ff5cc, emissive: 0x1fc48e, emissiveIntensity: 0.7 }))

  const base = new THREE.Group()
  const cover = new THREE.Group()
  const strap = new THREE.Group()
  const battery = new THREE.Group()
  const logic = new THREE.Group()
  const imu = new THREE.Group()
  const oled = new THREE.Group()

  function mesh(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], position: Position) {
    const item = new THREE.Mesh(own(geometry), material)
    item.position.set(...position)
    parent.add(item)
    return item
  }

  function block(parent: THREE.Group, material: THREE.Material, size: Position, position: Position) {
    return mesh(parent, new THREE.BoxGeometry(...size), material, position)
  }

  function blocks(parent: THREE.Group, material: THREE.Material, size: Position, positions: Position[]) {
    const batch = own(new THREE.InstancedMesh(own(new THREE.BoxGeometry(...size)), material, positions.length))
    const transform = new THREE.Matrix4()
    positions.forEach(([x, y, z], index) => batch.setMatrixAt(index, transform.makeTranslation(x, y, z)))
    parent.add(batch)
  }

  function molding(parent: THREE.Group, material: THREE.Material | THREE.Material[], shape: THREE.Shape,
    y: number, depth: number, chamfer: number) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: chamfer > 0, bevelSize: chamfer, bevelThickness: chamfer * 0.67,
      bevelSegments: 3, curveSegments: 12, steps: 1,
    })
    return mesh(parent, geometry.rotateX(-Math.PI / 2), material, [0, y, 0])
  }

  function frontMolding(parent: THREE.Group, material: THREE.Material | THREE.Material[], shape: THREE.Shape,
    z: number, depth: number, chamfer: number) {
    const item = molding(parent, material, shape, 0, depth, chamfer)
    item.rotation.x = Math.PI / 2
    item.position.z = z
  }

  function graphic(parent: THREE.Group, size: [number, number], position: Position, map: THREE.Texture) {
    const material = own(new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.04, depthWrite: false, toneMapped: false }))
    return mesh(parent, new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2), material, position)
  }

  function cable(parent: THREE.Group, material: THREE.Material, points: Position[], radius: number) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)))
    return mesh(parent, new THREE.TubeGeometry(path, 24, radius, 8, false), material, [0, 0, 0])
  }

  molding(base, tray, profile(enclosure), -0.065, 0.12, 0.066)
  const rail: Point[] = [
    [0.43, -1.72], [0.77, -1.73], [1.03, -1.46], [0.98, -0.68],
    [1.09, 0.36], [0.99, 1.28], [0.70, 1.605], [0.52, 1.605],
    [0.52, 1.45], [0.62, 1.45], [0.80, 1.22], [0.92, 0.36],
    [0.80, -0.68], [0.86, -1.39], [0.70, -1.54], [0.43, -1.54],
  ]
  const neodymium = matte(0xe1e6ed, 0.19, 0.92)
  neodymium.roughnessMap = steel.roughnessMap
  const magnetSites: readonly [number, number][] = [
    [0.935, -1.26],
    [0.918, -0.42],
    [0.985, 0.42],
    [0.898, 1.22],
  ]
  for (const side of [-1, 1]) {
    molding(base, [tray, bevel], profile(rail.map(([x, z]) => [side * x, z])), 0.034, 0.35, 0.037)
    // Four evenly spaced flush neodymium magnets along each perimeter rim matching the real PLA enclosure.
    for (const [mx, mz] of magnetSites) {
      const x = side * mx
      mesh(base, new THREE.CylinderGeometry(0.082, 0.082, 0.014, 20), seam, [x, 0.404, mz])
      mesh(base, new THREE.CylinderGeometry(0.066, 0.066, 0.022, 20), neodymium, [x, 0.411, mz])
    }
  }
  block(base, tray, [0.95, 0.31, 0.13], [0, 0.22, -1.64])
  const chargeX = 0.06
  const chargeY = 0.168
  const frontWall = rounded(0, -0.216, 1.38, 0.352, 0.028)
  frontWall.holes.push(rounded(chargeX, -chargeY, 0.29, 0.118, 0.053))
  frontMolding(base, [tray, bevel], frontWall, 1.47, 0.176, 0.007)

  const face = profile(lid)
  face.holes.push(rounded(0, -0.58, 1.07, 1.35, 0.061), rounded(-0.27, 0.62, 0.23, 0.23, 0.032), hole(0.40, 0.75, 0.20))
  const gasket = profile(lid.map(([x, z]) => [x * 1.012, z * 1.008]))
  gasket.holes.push(rounded(0, -0.58, 1.10, 1.38, 0.067), rounded(-0.27, 0.62, 0.24, 0.24, 0.034), hole(0.40, 0.75, 0.20))
  molding(cover, seam, gasket, 0.414, 0.051, 0.037)
  const lidMesh = molding(cover, [polymer, bevel], face, 0.474, 0.139, 0.065)
  const lidVertices = lidMesh.geometry.getAttribute('position')
  for (let vertex = 0; vertex < lidVertices.count; vertex++) {
    const x = lidVertices.getX(vertex)
    const y = lidVertices.getY(vertex)
    const z = lidVertices.getZ(vertex)
    const shoulder = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.08, 0.98)
    const taper = 1 - THREE.MathUtils.smoothstep(Math.abs(z + 0.10), 0.92, 1.78)
    const rise = THREE.MathUtils.smoothstep(y, 0.013, 0.16)
    lidVertices.setY(vertex, y + 0.107 * shoulder * taper * rise)
  }
  lidMesh.geometry.computeVertexNormals()

  const wing: Point[] = [
    [0.76, -1.67], [0.96, -1.57], [1.06, -1.36], [0.98, -0.62],
    [1.11, 0.34], [0.98, 1.26], [0.75, 1.48], [0.77, 1.08],
    [0.88, 0.55], [0.78, -0.64],
  ]
  for (const side of [-1, 1]) {
    const shoulder = profile(wing.map(([x, z]) => [side * x, z]))
    molding(cover, [polymer, bevel], shoulder, 0.401, 0.117, 0.077)
    // Matching underside neodymium magnets snapping directly onto the lower shell's perimeter rim.
    for (const [mx, mz] of magnetSites) {
      const x = side * mx
      mesh(cover, new THREE.CylinderGeometry(0.082, 0.082, 0.014, 20), seam, [x, 0.362, mz])
      mesh(cover, new THREE.CylinderGeometry(0.066, 0.066, 0.022, 20), neodymium, [x, 0.354, mz])
    }
  }
  molding(cover, seam, rounded(-0.27, 0.62, 0.252, 0.252, 0.034), 0.482, 0.026, 0.011)
  molding(cover, glass, rounded(-0.27, 0.62, 0.14, 0.14, 0.026), 0.509, 0.013, 0.004)
  block(cover, led, [0.054, 0.004, 0.014], [-0.27, 0.526, 0.64])
  const collar = new THREE.Shape().absarc(0.40, -0.75, 0.221, 0, Math.PI * 2)
  collar.holes.push(hole(0.40, 0.75, 0.147))
  molding(cover, [bevel, steel], collar, 0.682, 0.047, 0.012)
  mesh(cover, new THREE.CylinderGeometry(0.147, 0.163, 0.054, 32), seam, [0.40, 0.598, 0.75])
  mesh(cover, new THREE.CylinderGeometry(0.120, 0.129, 0.053, 32), bevel, [0.40, 0.637, 0.75])

  molding(oled, breakout, rounded(0, -0.58, 1.18, 1.46, 0.062), 0.487, 0.041, 0.012)
  molding(oled, steel, rounded(0, -0.58, 1.025, 1.293, 0.049), 0.536, 0.058, 0.020)
  molding(oled, glass, rounded(0, -0.58, 0.944, 1.224, 0.033), 0.591, 0.029, 0.010)
  mesh(oled, new THREE.PlaneGeometry(0.85, 1.112).rotateX(-Math.PI / 2),
    own(new THREE.MeshBasicMaterial({ map: oledTexture, toneMapped: false })), [0, 0.63, -0.58])
  blocks(oled, gold, [0.054, 0.018, 0.12], Array.from({ length: 4 }, (_, pin) =>
    [-0.249 + pin * 0.166, 0.528, -1.23]))
  block(oled, seam, [0.33, 0.009, 0.08], [0, 0.539, 0.088])

  const esp32 = new THREE.Group()
  esp32.position.set(-0.174, 0.066, -0.042)
  esp32.scale.set(0.64, 0.66, 0.85)
  logic.add(esp32)
  const boardX = -0.25
  const boardZ = 0.14
  molding(esp32, pcbEdge, rounded(boardX, boardZ, 1.27, 2.61, 0.077), 0.289, 0.054, 0.010)
  molding(esp32, board, rounded(boardX, boardZ, 1.267, 2.605, 0.076), 0.343, 0.009, 0.006)
  const boardArt = paintTexture(own, 448, 896, ctx => {
    ctx.strokeStyle = '#3d8a74'
    ctx.lineWidth = 2.2
    for (let row = 0; row < 13; row++) {
      const y = 146 + row * 47
      for (const sign of [-1, 1]) {
        const edgeX = 224 + sign * 166
        ctx.beginPath()
        ctx.moveTo(edgeX, y)
        ctx.lineTo(224 + sign * (68 + row % 3 * 12), y)
        ctx.lineTo(224 + sign * 47, y + 23)
        ctx.stroke()
        ctx.fillStyle = '#5ea892'
        ctx.beginPath()
        ctx.arc(edgeX - sign * 22, y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.strokeStyle = '#f0f5f3'
    ctx.lineWidth = 1.4
    ctx.strokeRect(97, 35, 254, 367)
    ctx.strokeRect(114, 523, 215, 71)
    ctx.fillStyle = '#f0f5f3'
    ctx.font = '17px monospace'
    ctx.fillText('SDA 32   SCL 33', 116, 510)
    ctx.fillText('SDA 21   SCL 22', 116, 646)
    ctx.fillText('DOIT DEVKIT V1', 115, 758)
    ctx.font = '12px monospace'
    esp32PinLabels.forEach((labels, side) => {
      ctx.textAlign = side === 0 ? 'left' : 'right'
      labels.forEach((label, row) => ctx.fillText(label, side === 0 ? 56 : 391, 84 + row * 51.5))
    })
  })
  graphic(esp32, [1.24, 2.56], [boardX, 0.361, boardZ], boardArt)
  molding(esp32, board, rounded(boardX, -0.49, 0.90, 1.22, 0.045), 0.362, 0.028, 0.005)
  molding(esp32, steel, rounded(boardX, -0.33, 0.78, 0.82, 0.042), 0.388, 0.063, 0.019)
  const shieldMark = paintTexture(own, 256, 256, ctx => {
    ctx.fillStyle = '#2a3038'
    ctx.font = 'bold 37px monospace'
    ctx.fillText('ESP32', 23, 62)
    ctx.font = '24px monospace'
    ctx.fillText('WROOM-32', 24, 99)
    ctx.font = '17px monospace'
    ctx.fillText('2.4 GHz', 24, 147)
    ctx.strokeStyle = '#4a5360'
    ctx.fillStyle = '#4a5360'
    ctx.lineWidth = 2
    ctx.strokeRect(17, 16, 222, 224)
    for (let i = 0; i < 6; i++) ctx.fillRect(24 + i * 8, 211, i % 2 ? 4 : 2, 14)
  })
  graphic(esp32, [0.76, 0.8], [boardX, 0.466, -0.33], shieldMark)

  const meander = paintTexture(own, 224, 64, ctx => {
    ctx.strokeStyle = '#5ea892'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(19, 55)
    ctx.lineTo(19, 13)
    for (let i = 0; i < 5; i++) {
      const x = 19 + i * 35
      ctx.lineTo(x + 17, 13)
      ctx.lineTo(x + 17, 42)
      ctx.lineTo(x + 35, 42)
      ctx.lineTo(x + 35, 13)
    }
    ctx.lineTo(209, 13)
    ctx.stroke()
  })
  graphic(esp32, [0.80, 0.217], [boardX, 0.398, -0.967], meander)

  const headers: Position[] = []
  const castellations: Position[] = []
  for (const side of [-1, 1]) {
    const x = boardX + side * 0.552
    block(esp32, chip, [0.107, 0.056, 2.22], [x, 0.382, 0.115])
    for (let pin = 0; pin < 15; pin++) headers.push([x, 0.437, -0.914 + pin * 0.147])
    for (let pad = 0; pad < 11; pad++) castellations.push([boardX + side * 0.435, 0.377, -0.758 + pad * 0.076])
  }
  blocks(esp32, gold, [0.045, 0.086, 0.045], headers)
  blocks(esp32, solder, [0.063, 0.013, 0.043], castellations)
  molding(esp32, chip, rounded(boardX, 0.71, 0.34, 0.32, 0.025), 0.361, 0.038, 0.008)
  const smdPads: Position[] = []
  for (const side of [-1, 1]) {
    for (let pad = 0; pad < 6; pad++) {
      smdPads.push([boardX + side * 0.178, 0.373, 0.592 + pad * 0.048])
      smdPads.push([boardX - 0.12 + pad * 0.048, 0.373, 0.71 + side * 0.173])
    }
  }
  blocks(esp32, solder, [0.041, 0.014, 0.024], smdPads)
  blocks(esp32, ceramic, [0.086, 0.032, 0.059], [
    [0.035, 0.375, 0.37], [0.035, 0.375, 0.48], [0.121, 0.375, 0.89],
    [-0.60, 0.375, 0.95], [-0.60, 0.375, 0.85], [-0.60, 0.375, 0.66],
  ])
  block(esp32, led, [0.078, 0.036, 0.055], [0.112, 0.39, 0.56])
  const ledGlow = paintTexture(own, 64, 64, ctx => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    glow.addColorStop(0, '#c8ffeb')
    glow.addColorStop(0.27, '#29d49d70')
    glow.addColorStop(1, '#29d49d00')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 64, 64)
  })
  const statusLight = new THREE.Sprite(own(new THREE.SpriteMaterial({
    map: ledGlow, transparent: true, depthWrite: false, toneMapped: false,
  })))
  statusLight.position.set(0.112, 0.428, 0.56)
  statusLight.scale.setScalar(0.24)
  esp32.add(statusLight)
  for (const x of [-0.57, 0.076]) {
    block(esp32, solder, [0.151, 0.041, 0.155], [x, 0.373, 1.19])
    mesh(esp32, new THREE.CylinderGeometry(0.046, 0.046, 0.05, 16), chip, [x, 0.416, 1.19])
  }

  const imuX = 0.43
  const imuZ = -0.16
  const sensorBoard = rounded(imuX, imuZ, 0.665, 0.80, 0.049)
  for (const z of [imuZ - 0.283, imuZ + 0.283]) sensorBoard.holes.push(hole(imuX + 0.225, z, 0.04))
  molding(imu, breakout, sensorBoard, 0.277, 0.041, 0.008)
  molding(imu, chip, rounded(imuX - 0.048, imuZ - 0.04, 0.226, 0.224, 0.026), 0.323, 0.039, 0.007)
  const imuArt = paintTexture(own, 240, 288, ctx => {
    ctx.fillStyle = '#f2f7fc'
    ctx.font = 'bold 25px monospace'
    ctx.fillText('MPU6050', 17, 39)
    ctx.font = '16px monospace'
    ctx.fillText('GY-521', 17, 62)
    ctx.fillText('X', 181, 186)
    ctx.fillText('Y', 141, 151)
    ctx.fillText('⊙Z', 188, 152)
    ctx.strokeStyle = '#f2f7fc'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(145, 189)
    ctx.lineTo(145, 157)
    ctx.lineTo(140, 163)
    ctx.moveTo(145, 157)
    ctx.lineTo(151, 163)
    ctx.moveTo(145, 189)
    ctx.lineTo(175, 189)
    ctx.lineTo(169, 183)
    ctx.moveTo(175, 189)
    ctx.lineTo(169, 195)
    ctx.stroke()
    ctx.font = '12px monospace'
    ctx.fillText('VCC  GND  SCL  SDA', 21, 240)
    ctx.strokeStyle = '#5da8db'
    ctx.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.moveTo(28 + i * 48, 268)
      ctx.lineTo(28 + i * 48, 230)
      ctx.lineTo(72 + i * 23, 212 - i * 12)
      ctx.stroke()
    }
  })
  graphic(imu, [0.647, 0.778], [imuX, 0.327, imuZ], imuArt)
  blocks(imu, gold, [0.056, 0.024, 0.073], Array.from({ length: 4 }, (_, pin) =>
    [imuX - 0.245 + pin * 0.128, 0.34, imuZ + 0.322]))
  blocks(imu, solder, [0.029, 0.010, 0.039], Array.from({ length: 5 }, (_, pin) =>
    [imuX - 0.134 + pin * 0.042, 0.333, imuZ + 0.08]))
  blocks(imu, ceramic, [0.062, 0.022, 0.036], [[imuX + 0.18, 0.334, imuZ - 0.10], [imuX + 0.18, 0.334, imuZ - 0.161]])

  const powerX = -0.02
  const powerZ = -0.05
  molding(battery, solder, rounded(powerX, powerZ, 1.138, 1.815, 0.13), 0.112, 0.018, 0.013)
  molding(battery, pouch, rounded(powerX, powerZ, 1.075, 1.72, 0.15), 0.126, 0.087, 0.033)
  molding(battery, tape, rounded(powerX, powerZ - 0.74, 1.095, 0.211, 0.06), 0.113, 0.117, 0.014)
  const batteryMark = paintTexture(own, 256, 416, ctx => {
    ctx.fillStyle = '#f6f8fa'
    ctx.fillRect(0, 0, 256, 416)
    ctx.fillStyle = '#1e232a'
    ctx.font = 'bold 34px monospace'
    ctx.fillText('LiPo', 24, 76)
    ctx.font = '24px monospace'
    ctx.fillText('3.7 V', 24, 124)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#1e232a'
    ctx.strokeRect(24, 159, 207, 2)
    ctx.font = 'bold 31px monospace'
    ctx.fillText('+    −', 24, 225)
    for (let index = 0; index < 24; index++) {
      ctx.fillRect(24 + index * 8, 321, index % 3 === 0 ? 5 : 2, 42)
    }
  })
  graphic(battery, [0.49, 0.78], [powerX, 0.239, powerZ + 0.09], batteryMark)

  const chargerZ = 1.179
  molding(battery, matte(0x203b34), rounded(chargeX, chargerZ, 0.56, 0.50, 0.041), 0.111, 0.017, 0.007)
  const chargerArt = paintTexture(own, 336, 300, ctx => {
    ctx.fillStyle = '#dfebe4'
    ctx.textAlign = 'center'
    ctx.font = 'bold 19px monospace'
    ctx.fillText('LiPo CHG', 168, 108)
    ctx.font = '16px monospace'
    ctx.fillText('B+', 84, 67)
    ctx.fillText('B−', 252, 67)
    ctx.fillText('OUT+', 39, 187)
    ctx.fillText('OUT−', 297, 187)
  })
  graphic(battery, [0.536, 0.478], [chargeX, 0.134, chargerZ], chargerArt)
  block(battery, chip, [0.142, 0.032, 0.116], [chargeX - 0.02, 0.146, 1.217])
  blocks(battery, solder, [0.033, 0.012, 0.015], [-1, 1].flatMap(side =>
    Array.from({ length: 4 }, (_, pin): Position => [chargeX - 0.02 + side * 0.078, 0.137, 1.178 + pin * 0.026])))
  block(battery, chip, [0.072, 0.038, 0.075], [chargeX + 0.112, 0.15, 1.222])
  blocks(battery, ceramic, [0.038, 0.02, 0.024], [[chargeX - 0.146, 0.14, 1.155], [chargeX + 0.12, 0.14, 1.283]])
  block(battery, own(new THREE.MeshStandardMaterial({ color: 0xef982f, emissive: 0xe76519, emissiveIntensity: 0.45 })),
    [0.037, 0.019, 0.028], [chargeX + 0.17, 0.141, 1.154])

  const pads: Position[] = [
    [chargeX - 0.134, 0.137, 0.989], [chargeX + 0.134, 0.137, 0.989],
    [chargeX - 0.207, 0.137, 1.291], [chargeX + 0.207, 0.137, 1.291],
  ]
  blocks(battery, gold, [0.061, 0.010, 0.056], pads)
  blocks(battery, solder, [0.027, 0.010, 0.025], pads.map(([x, y, z]) => [x, y + 0.008, z]))
  cable(battery, matte(0xb83a2f, 0.53), [
    [-0.115, 0.192, 0.823], [-0.109, 0.184, 0.867], [-0.085, 0.159, 0.926], pads[0],
  ], 0.013)
  cable(battery, seam, [
    [0.218, 0.192, 0.823], [0.218, 0.184, 0.867], [0.201, 0.159, 0.926], pads[1],
  ], 0.013)

  const socket = rounded(chargeX, -chargeY, 0.266, 0.091, 0.042)
  socket.holes.push(rounded(chargeX, -chargeY, 0.222, 0.060, 0.028))
  frontMolding(battery, steel, socket, 1.347, 0.27, 0.003)
  block(battery, chip, [0.218, 0.057, 0.035], [chargeX, chargeY, 1.365])
  block(battery, chip, [0.172, 0.016, 0.204], [chargeX, chargeY - 0.005, 1.493])
  blocks(battery, gold, [0.012, 0.004, 0.038], Array.from({ length: 8 }, (_, pin) =>
    [chargeX - 0.07 + pin * 0.02, chargeY + 0.004, 1.561]))

  // Single centered strap passing cleanly through integrated 3D-printed side slots on the base enclosure.
  const strapZ = 0.04
  const strapWidth = 0.86
  const strapRadius = 1.12
  const strapHeight = 0.74
  mesh(strap, strapGeometry(strapRadius, strapHeight, strapWidth), fabric, [0, 0.03, strapZ])

  // Integrated 3D-printed pass-through strap lugs molded onto the left & right flanks of the base housing.
  for (const side of [-1, 1]) {
    const lugX = side * 0.78
    const postHalfZ = strapWidth / 2 + 0.075
    for (const end of [-1, 1]) {
      molding(base, [tray, bevel], rounded(lugX, strapZ + end * postHalfZ, 0.28, 0.11, 0.032), -0.345, 0.30, 0.016)
    }
    // Lower retention bar closing the 3D-printed pass-through channel underneath the strap.
    molding(base, [tray, bevel], rounded(lugX, strapZ, 0.24, strapWidth + 0.26, 0.048), -0.395, 0.058, 0.016)
  }

  const buckleFrame = rounded(0, 0, 0.44, strapWidth + 0.14, 0.084)
  buckleFrame.holes.push(rounded(0, 0, 0.30, strapWidth - 0.04, 0.054))
  const buckle = new THREE.Group()
  buckle.position.set(1.07, -0.61, strapZ)
  buckle.rotation.z = -1.33
  strap.add(buckle)
  molding(buckle, [tray, steel], buckleFrame, 0, 0.052, 0.027)
  mesh(buckle, new THREE.CylinderGeometry(0.036, 0.036, strapWidth + 0.04, 16).rotateX(Math.PI / 2), steel, [0, 0.019, 0])
  molding(buckle, fabric, rounded(-0.175, 0, 0.17, strapWidth - 0.06, 0.055), 0.019, 0.038, 0.016)

  const locatePin = (row: number, name: string): Position => {
    const [x, y, z] = headers[row * esp32PinLabels[0].length + esp32PinLabels[row].indexOf(name)]
    return esp32.localToWorld(new THREE.Vector3(x, y + 0.043, z)).toArray()
  }
  const powerFrom = pads.slice(2).map(([x, y, z]): Position => [x, y + 0.013, z])
  return {
    base, cover, strap, battery, logic, imu, oled, led, statusLight,
    sensorPins: [locatePin(0, '32'), locatePin(0, '33')],
    displayPins: [locatePin(1, '21'), locatePin(1, '22')],
    powerFrom,
    powerTo: [locatePin(0, 'VIN'), locatePin(0, 'GND')],
  }
}
