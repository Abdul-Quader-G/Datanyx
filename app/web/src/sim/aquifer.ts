import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

/*
 * 3D cutaway of the Green Meadows neighbourhood aquifer (spec §6.2–6.3, §12).
 * Horizontal: 1 unit = 10 m. Vertical: exaggerated, 1 m of depth = VS units.
 */
export const VS = 0.3
export const BOTTOM_M = 80
const W = 60
const D = 40
const GX = 60
const GZ = 40
const yOf = (m: number) => -m * VS
const BOTTOM_Y = yOf(BOTTOM_M)
const LAYERS = [
  { name: 'Topsoil and fill', from: 0, to: 3, color: '#8A6A49' },
  { name: 'Weathered granite', from: 3, to: 22, color: '#C8A57A' },
  { name: 'Fractured granite', from: 22, to: BOTTOM_M, color: '#7F8A91' },
]

export type WellStatus = 'Running' | 'At risk' | 'Dry' | 'Recovered'
export interface WellInput { id: string; name: string; x: number; z: number; intake: number; depth: number; status: WellStatus; s0: number }
export interface SimInput {
  dtw: number; p05: number; p95: number
  wells: WellInput[]
  stagger: boolean; raining: boolean; monsoon: boolean
  pits: boolean; showRange: boolean; showCones: boolean; labels: boolean
}
export type View = 'overview' | 'section' | 'well'

const STATUS_COLOR: Record<WellStatus, string> = { Running: '#3D7A55', 'At risk': '#C98B2B', Dry: '#B54A36', Recovered: '#347A61' }
const VIEWS: Record<View, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [58, 30, 76], target: [0, -9, -2] },
  section: { pos: [0, -8, 92], target: [0, -11, 0] },
  well: { pos: [30, 6, 34], target: [7, -12, -2] },
}

/* ---------- procedural textures ---------- */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function rand(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
function rockTexture(base: string, kind: 'soil' | 'weathered' | 'fractured') {
  const r = rand(kind.length * 977)
  return canvasTex(1024, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 1024, 256)
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'
      const s = r() * (kind === 'soil' ? 3 : 2.2)
      g.fillRect(r() * 1024, r() * 256, s, s)
    }
    if (kind === 'weathered') {
      g.strokeStyle = 'rgba(90,60,30,0.18)'
      for (let i = 0; i < 9; i++) { g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * 256; g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + (r() - 0.5) * 14); g.stroke() }
    }
    if (kind === 'fractured') {
      g.strokeStyle = 'rgba(40,46,50,0.55)'
      for (let i = 0; i < 26; i++) {
        g.lineWidth = 0.8 + r() * 1.6
        g.beginPath()
        let x = r() * 1024, y = r() * 256
        g.moveTo(x, y)
        for (let k = 0; k < 6; k++) { x += (r() - 0.3) * 70; y += (r() - 0.5) * 40; g.lineTo(x, y) }
        g.stroke()
      }
    }
  })
}
function facadeTexture() {
  return canvasTex(256, 512, (g) => {
    g.fillStyle = '#E8ECE7'; g.fillRect(0, 0, 256, 512)
    for (let y = 18; y < 500; y += 34) for (let x = 16; x < 240; x += 40) {
      g.fillStyle = Math.random() > 0.25 ? '#9FB4B9' : '#F4E6C2'
      g.fillRect(x, y, 24, 18)
    }
  })
}

function label(html: string, cls = 'sim-label') {
  const div = document.createElement('div')
  div.className = cls
  div.innerHTML = html
  return { obj: new CSS2DObject(div), div }
}

/* ---------- the simulation ---------- */
export class AquiferSim {
  private renderer: THREE.WebGLRenderer
  private labels: CSS2DRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private clock = new THREE.Clock()
  private raf = 0
  private ro: ResizeObserver
  private input: SimInput | null = null
  private curDtw = 38
  private amps = new Map<string, number>()
  private t = 0
  private camAnim: { from: THREE.Vector3; to: THREE.Vector3; tf: THREE.Vector3; tt: THREE.Vector3; k: number } | null = null

  // water body
  private topGeo!: THREE.BufferGeometry
  private curtainGeo!: THREE.BufferGeometry
  private bandGeo!: THREE.BufferGeometry
  private loop: number[] = []
  private envelope: { p05: THREE.Group; p95: THREE.Group } = { p05: new THREE.Group(), p95: new THREE.Group() }
  // wells
  private wellMeshes = new Map<string, { group: THREE.Group; ring: THREE.Mesh; pump: THREE.Mesh; flow: THREE.Points; tag: HTMLDivElement; intakeTag: HTMLDivElement }>()
  // particles
  private rain!: THREE.Points
  private recharge!: THREE.Points
  private pits = new THREE.Group()
  private labelGroup = new THREE.Group()
  private wtLabel!: { obj: CSS2DObject; div: HTMLDivElement }
  private dryColor = new THREE.Color('#EAF1EF')
  private wetColor = new THREE.Color('#CBD5D8')

  constructor(private host: HTMLElement) {
    const w = host.clientWidth, h = host.clientHeight
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.setAttribute('aria-label', '3D cutaway of the aquifer under Green Meadows')
    host.appendChild(this.renderer.domElement)

    this.labels = new CSS2DRenderer()
    this.labels.setSize(w, h)
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' })
    host.appendChild(this.labels.domElement)

    this.camera = new THREE.PerspectiveCamera(w / h < 1.25 ? 46 : 38, w / h, 0.5, 600)
    const v = VIEWS.overview
    this.camera.position.set(...v.pos)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(...v.target)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.minDistance = 18
    this.controls.maxDistance = 140
    this.controls.maxPolarAngle = Math.PI * 0.62
    this.controls.addEventListener('start', () => { this.camAnim = null })

    this.scene.background = this.dryColor.clone()
    this.build()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.raf = requestAnimationFrame(this.tick)
  }

  /* ---------- scene construction ---------- */
  private build() {
    const s = this.scene
    s.add(new THREE.HemisphereLight('#F4F8F6', '#8B7F6E', 1.1))
    const sun = new THREE.DirectionalLight('#FFF6E8', 1.6)
    sun.position.set(30, 50, 25)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 })
    sun.shadow.bias = -0.0005
    s.add(sun)

    // Opaque strata walls at the back and left: the cross-section you look at through the glass front.
    for (const L of LAYERS) {
      const h = (L.to - L.from) * VS
      const tex = rockTexture(L.color, L.name.startsWith('Top') ? 'soil' : L.name.startsWith('Weath') ? 'weathered' : 'fractured')
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })
      const back = new THREE.Mesh(new THREE.PlaneGeometry(W, h), mat)
      back.position.set(0, yOf((L.from + L.to) / 2), -D / 2)
      s.add(back)
      const leftTex = tex.clone(); leftTex.needsUpdate = true
      const left = new THREE.Mesh(new THREE.PlaneGeometry(D, h), new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.95 }))
      left.rotation.y = Math.PI / 2
      left.position.set(-W / 2, yOf((L.from + L.to) / 2), 0)
      s.add(left)
      // faint tint on the glass faces so layers read from the front
      const tint = new THREE.MeshBasicMaterial({ color: L.color, transparent: true, opacity: 0.3, depthWrite: false })
      const front = new THREE.Mesh(new THREE.PlaneGeometry(W, h), tint)
      front.position.set(0, yOf((L.from + L.to) / 2), D / 2)
      front.renderOrder = 5
      s.add(front)
      const right = new THREE.Mesh(new THREE.PlaneGeometry(D, h), tint)
      right.rotation.y = Math.PI / 2
      right.position.set(W / 2, yOf((L.from + L.to) / 2), 0)
      right.renderOrder = 5
      s.add(right)
    }
    const bottom = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#5E676C', roughness: 1 }))
    bottom.rotation.x = -Math.PI / 2
    bottom.position.y = BOTTOM_Y
    s.add(bottom)

    // Block outline and layer boundaries on the glass faces
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, -BOTTOM_Y, D)), new THREE.LineBasicMaterial({ color: '#253A38', transparent: true, opacity: 0.45 }))
    edges.position.y = BOTTOM_Y / 2
    s.add(edges)
    const bmat = new THREE.LineDashedMaterial({ color: '#253A38', dashSize: 0.8, gapSize: 0.6, transparent: true, opacity: 0.35 })
    for (const m of [3, 22]) {
      const y = yOf(m)
      const pts = [new THREE.Vector3(-W / 2, y, D / 2), new THREE.Vector3(W / 2, y, D / 2), new THREE.Vector3(W / 2, y, -D / 2)]
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), bmat)
      line.computeLineDistances()
      s.add(line)
    }

    this.buildSurface()
    this.buildWater()
    this.buildEnvelope()
    this.buildParticles()
    this.buildRuler()
    s.add(this.labelGroup)
  }

  private buildSurface() {
    const s = this.scene
    // Opaque ground behind the wells, glass strip in front so you can look into the aquifer.
    const groundMat = new THREE.MeshStandardMaterial({ color: '#B7C6AE', roughness: 1 })
    const backDepth = 17 // opaque ground up to z = -3; glass from there to the front
    const ground = new THREE.Mesh(new THREE.BoxGeometry(W, 0.6, backDepth), groundMat)
    ground.position.set(0, -0.3, -D / 2 + backDepth / 2)
    ground.receiveShadow = true
    s.add(ground)
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, D - backDepth), new THREE.MeshStandardMaterial({ color: '#C9D8CF', transparent: true, opacity: 0.16, depthWrite: false }))
    glass.rotation.x = -Math.PI / 2
    glass.position.set(0, 0, -D / 2 + backDepth + (D - backDepth) / 2)
    glass.renderOrder = 6
    s.add(glass)
    // Road
    const road = new THREE.Mesh(new THREE.BoxGeometry(W, 0.62, 3), new THREE.MeshStandardMaterial({ color: '#A3ABA7', roughness: 0.9 }))
    road.position.set(0, -0.29, -9)
    road.receiveShadow = true
    s.add(road)

    // Green Meadows towers
    const facade = facadeTexture()
    const towers: [number, number, number][] = [[-19, -14, 11], [-9, -14.5, 13], [1, -14, 10]]
    for (const [x, z, h] of towers) {
      const mats = [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? new THREE.MeshStandardMaterial({ color: '#C9CFCB' }) : i === 3 ? new THREE.MeshStandardMaterial({ color: '#C9CFCB' }) : new THREE.MeshStandardMaterial({ map: facade, roughness: 0.8 })))
      const b = new THREE.Mesh(new THREE.BoxGeometry(6, h, 6), mats)
      b.position.set(x, h / 2, z)
      b.castShadow = true
      b.receiveShadow = true
      s.add(b)
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 20), new THREE.MeshStandardMaterial({ color: '#6E7F84' }))
      tank.position.set(x + 1.5, h + 0.6, z + 1.2)
      tank.castShadow = true
      s.add(tank)
    }
    const gm = label('<b>Green Meadows</b><span>120 flats · Kondapur</span>', 'sim-label sim-label-title')
    gm.obj.position.set(-9, 15.5, -14.5)
    this.labelGroup.add(gm.obj)

    // Sump
    const sump = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.8, 32), new THREE.MeshStandardMaterial({ color: '#7FA3AD', roughness: 0.6 }))
    sump.position.set(-25, 0.4, -14)
    sump.castShadow = true
    s.add(sump)
    const sl = label('Sump · 150 kL')
    sl.obj.position.set(-25, 2.2, -14)
    this.labelGroup.add(sl.obj)

    // Trees
    const trunk = new THREE.MeshStandardMaterial({ color: '#6B5440' })
    const leaf = new THREE.MeshStandardMaterial({ color: '#5E8C68', roughness: 0.9 })
    const r = rand(42)
    for (let i = 0; i < 14; i++) {
      const x = 14 + r() * 14, z = -18 + r() * 9
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.2), trunk)
      tr.position.set(x, 0.6, z)
      const c = new THREE.Mesh(new THREE.ConeGeometry(1 + r() * 0.5, 2.6 + r(), 10), leaf)
      c.position.set(x, 2.4, z)
      c.castShadow = tr.castShadow = true
      s.add(tr, c)
    }

    // Recharge pits (toggled)
    const pitMat = new THREE.MeshStandardMaterial({ color: '#5B544C', roughness: 1 })
    for (const x of [-9, -6, -3]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.66, 1.6), pitMat)
      p.position.set(x, -0.3, -5.5)
      this.pits.add(p)
    }
    const pl = label('3 recharge pits')
    pl.obj.position.set(-6, 1.8, -5.5)
    this.pits.add(pl.obj)
    this.pits.visible = false
    s.add(this.pits)
  }

  private buildWater() {
    // Top surface: a grid whose heights follow the water table, including drawdown cones.
    const n = (GX + 1) * (GZ + 1)
    const pos = new Float32Array(n * 3)
    for (let j = 0; j <= GZ; j++) for (let i = 0; i <= GX; i++) {
      const k = (j * (GX + 1) + i) * 3
      pos[k] = -W / 2 + (i * W) / GX
      pos[k + 1] = yOf(38)
      pos[k + 2] = -D / 2 + (j * D) / GZ
    }
    const idx: number[] = []
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1
      idx.push(a, c, b, b, c, d)
    }
    this.topGeo = new THREE.BufferGeometry()
    this.topGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.topGeo.setIndex(idx)
    this.topGeo.computeVertexNormals()
    const top = new THREE.Mesh(this.topGeo, new THREE.MeshPhysicalMaterial({ color: '#4FA3C4', roughness: 0.25, metalness: 0, transparent: true, opacity: 0.82, side: THREE.DoubleSide, clearcoat: 0.6 }))
    top.renderOrder = 2
    this.scene.add(top)

    // Curtain walls from the surface edge down to the base: the saturated zone seen in section.
    const L: number[] = []
    for (let i = 0; i <= GX; i++) L.push(GZ * (GX + 1) + i)
    for (let j = GZ - 1; j >= 0; j--) L.push(j * (GX + 1) + GX)
    for (let i = GX - 1; i >= 0; i--) L.push(i)
    for (let j = 1; j <= GZ; j++) L.push(j * (GX + 1))
    this.loop = L
    const cpos = new Float32Array(L.length * 2 * 3)
    const cidx: number[] = []
    for (let m = 0; m < L.length - 1; m++) {
      const a = m * 2, b = a + 1, c = a + 2, d = a + 3
      cidx.push(a, b, c, c, b, d)
    }
    this.curtainGeo = new THREE.BufferGeometry()
    this.curtainGeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3))
    this.curtainGeo.setIndex(cidx)
    const curtain = new THREE.Mesh(this.curtainGeo, new THREE.MeshStandardMaterial({ color: '#2F7FA3', transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false, roughness: 0.4 }))
    curtain.renderOrder = 3
    this.scene.add(curtain)

    // Bright waterline band along the cut faces: makes the water-table level unmistakable.
    const bpos = new Float32Array(L.length * 2 * 3)
    this.bandGeo = new THREE.BufferGeometry()
    this.bandGeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3))
    this.bandGeo.setIndex(cidx)
    const band = new THREE.Mesh(this.bandGeo, new THREE.MeshBasicMaterial({ color: '#7FD0EC', side: THREE.DoubleSide }))
    band.renderOrder = 4
    this.scene.add(band)

    this.wtLabel = label('')
    this.wtLabel.div.classList.add('sim-label-water')
    this.labelGroup.add(this.wtLabel.obj)
  }

  private buildEnvelope() {
    for (const key of ['p05', 'p95'] as const) {
      const g = this.envelope[key]
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: '#6DABA4', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }))
      plane.rotation.x = -Math.PI / 2
      plane.renderOrder = 4
      const rect = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-W / 2, 0, -D / 2), new THREE.Vector3(W / 2, 0, -D / 2), new THREE.Vector3(W / 2, 0, D / 2), new THREE.Vector3(-W / 2, 0, D / 2),
      ]), new THREE.LineDashedMaterial({ color: '#347A61', dashSize: 1, gapSize: 0.7 }))
      rect.computeLineDistances()
      const l = label(key === 'p05' ? 'P5 · optimistic' : 'P95 · pessimistic', 'sim-label sim-label-ghost')
      l.obj.position.set(key === 'p05' ? -W / 2 + 7 : -W / 2 + 24, 0, D / 2)
      g.add(plane, rect, l.obj)
      g.visible = false
      this.scene.add(g)
    }
  }

  private buildParticles() {
    const r = rand(7)
    const rp = new Float32Array(1400 * 3)
    for (let i = 0; i < 1400; i++) { rp[i * 3] = -W / 2 + r() * W; rp[i * 3 + 1] = r() * 34; rp[i * 3 + 2] = -D / 2 + r() * D }
    const rg = new THREE.BufferGeometry()
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3))
    this.rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: '#8DBBD0', size: 0.18, transparent: true, opacity: 0.7, depthWrite: false }))
    this.rain.visible = false
    this.scene.add(this.rain)

    const cp = new Float32Array(360 * 3)
    for (let i = 0; i < 360; i++) { cp[i * 3] = -9 + (i % 3) * 3 + (r() - 0.5) * 1.4; cp[i * 3 + 1] = -r() * 12; cp[i * 3 + 2] = -5.5 + (r() - 0.5) * 1.4 }
    const cg = new THREE.BufferGeometry()
    cg.setAttribute('position', new THREE.BufferAttribute(cp, 3))
    this.recharge = new THREE.Points(cg, new THREE.PointsMaterial({ color: '#3FA0C8', size: 0.32, transparent: true, opacity: 0.9, depthWrite: false }))
    this.recharge.visible = false
    this.scene.add(this.recharge)
  }

  private buildRuler() {
    const mat = new THREE.LineBasicMaterial({ color: '#253A38', transparent: true, opacity: 0.6 })
    for (let m = 0; m <= BOTTOM_M; m += 10) {
      const y = yOf(m)
      const tick = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(W / 2, y, D / 2), new THREE.Vector3(W / 2 + 1.2, y, D / 2)]), mat)
      this.scene.add(tick)
      const l = label(`${m} m`, 'sim-label sim-label-ruler')
      l.obj.position.set(W / 2 + 2.6, y, D / 2)
      this.labelGroup.add(l.obj)
    }
    // Layer names sit just outside the front-left edge; the depth ruler is on the front-right edge.
    const at: Record<string, number> = { 'Topsoil and fill': -2.5, 'Weathered granite': 12, 'Fractured granite': 45 }
    LAYERS.forEach((L) => {
      const l = label(`${L.name} <span>${L.from}–${L.to === BOTTOM_M ? `${BOTTOM_M}+` : L.to} m</span>`, 'sim-label sim-label-layer')
      l.obj.position.set(-W / 2 + 0.5, yOf(at[L.name]), D / 2 + 0.1)
      this.labelGroup.add(l.obj)
    })
  }

  private ensureWells(wells: WellInput[]) {
    for (const w of wells) {
      if (this.wellMeshes.has(w.id)) continue
      const group = new THREE.Group()
      const depthM = Math.min(w.depth, BOTTOM_M)
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, -yOf(depthM) + 0.6, 12), new THREE.MeshStandardMaterial({ color: '#56676C', metalness: 0.5, roughness: 0.4 }))
      pipe.position.y = yOf(depthM) / 2 + 0.3
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: '#3F524F' }))
      head.position.y = 0.45
      head.castShadow = true
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.13, 10, 40), new THREE.MeshStandardMaterial({ color: STATUS_COLOR.Running, emissive: STATUS_COLOR.Running, emissiveIntensity: 0.35 }))
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.08
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.3, 16), new THREE.MeshStandardMaterial({ color: STATUS_COLOR.Running, emissive: STATUS_COLOR.Running, emissiveIntensity: 0.25 }))
      pump.position.y = yOf(Math.min(w.intake, BOTTOM_M - 1))
      const fp = new Float32Array(16 * 3)
      for (let i = 0; i < 16; i++) { fp[i * 3] = 0; fp[i * 3 + 1] = pump.position.y + (i / 16) * -pump.position.y; fp[i * 3 + 2] = 0 }
      const fg = new THREE.BufferGeometry()
      fg.setAttribute('position', new THREE.BufferAttribute(fp, 3))
      const flow = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#BFE3F0', size: 0.42, transparent: true, opacity: 0.95, depthWrite: false }))
      flow.renderOrder = 7
      group.add(pipe, head, ring, pump, flow)
      group.position.set(w.x, 0, w.z)
      const tag = label('', 'sim-label sim-label-well')
      // stagger tag heights/offsets so neighbouring wells (70 m apart) never overlap
      const off: Record<string, [number, number]> = { BW1: [0, 4.6], BW2: [-2, 3.0], BW3: [2.2, 5.6] }
      const [ox, oy] = off[w.id] ?? [0, 3.2]
      tag.obj.position.set(ox, oy, 0)
      const it = label(w.intake > BOTTOM_M ? `intake ${w.intake} m ↓ (below view)` : `pump intake ${w.intake} m`, 'sim-label sim-label-ruler')
      it.obj.position.set(1.4, pump.position.y, 0)
      group.add(tag.obj, it.obj)
      this.scene.add(group)
      this.wellMeshes.set(w.id, { group, ring, pump, flow, tag: tag.div, intakeTag: it.div })
      this.amps.set(w.id, 0)
    }
  }

  /* ---------- public API ---------- */
  update(input: SimInput) {
    this.input = input
    this.ensureWells(input.wells)
    for (const w of input.wells) {
      const m = this.wellMeshes.get(w.id)!
      const c = STATUS_COLOR[w.status]
      ;(m.ring.material as THREE.MeshStandardMaterial).color.set(c)
      ;(m.ring.material as THREE.MeshStandardMaterial).emissive.set(c)
      ;(m.pump.material as THREE.MeshStandardMaterial).color.set(c)
      ;(m.pump.material as THREE.MeshStandardMaterial).emissive.set(c)
      m.tag.innerHTML = `<b>${w.name}</b><span class="st" style="color:${c}">● ${w.status}</span>`
    }
    this.pits.visible = input.pits
    this.envelope.p05.visible = this.envelope.p95.visible = input.showRange
    this.envelope.p05.position.y = yOf(input.p05)
    this.envelope.p95.position.y = yOf(input.p95)
    this.labelGroup.visible = input.labels
    for (const m of this.wellMeshes.values()) { m.tag.style.display = input.labels ? '' : 'none'; m.intakeTag.style.display = input.labels ? '' : 'none' }
  }

  setView(v: View) {
    const p = VIEWS[v]
    this.camAnim = { from: this.camera.position.clone(), to: new THREE.Vector3(...p.pos), tf: this.controls.target.clone(), tt: new THREE.Vector3(...p.target), k: 0 }
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.controls.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose()
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.labels.domElement.remove()
  }

  /* ---------- frame loop ---------- */
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.camera.aspect = w / h
    // Widen the lens on narrow containers so the whole block stays in frame.
    this.camera.fov = w / h < 1.25 ? 46 : 38
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
    this.labels.setSize(w, h)
  }

  /** Which pumps run right now. Staggered pumps alternate (06:00–09:00 / 17:00–20:00), shown on a 3-second cycle. */
  private pumping(w: WellInput) {
    if (!this.input || w.status === 'Dry') return false
    if (!this.input.stagger || (w.id !== 'BW2' && w.id !== 'BW3')) return true
    const phase = Math.floor(this.t / 1.6) % 2
    return (w.id === 'BW2') === (phase === 0)
  }

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.t += dt
    const inp = this.input
    if (inp) {
      this.curDtw += (inp.dtw - this.curDtw) * Math.min(1, dt * 5)
      const live: { x: number; z: number; a: number }[] = []
      for (const w of inp.wells) {
        const on = this.pumping(w) && inp.showCones
        const a = this.amps.get(w.id)! + ((on ? w.s0 : 0) - this.amps.get(w.id)!) * Math.min(1, dt * 3)
        this.amps.set(w.id, a)
        live.push({ x: w.x, z: w.z, a })
        const m = this.wellMeshes.get(w.id)!
        m.flow.visible = this.pumping(w)
        const fp = m.flow.geometry.attributes.position as THREE.BufferAttribute
        const y0 = m.pump.position.y
        for (let i = 0; i < fp.count; i++) {
          let y = fp.getY(i) + dt * 9
          if (y > 0.3) y = y0 + (y - 0.3)
          fp.setY(i, y)
        }
        fp.needsUpdate = true
        const pulse = w.status === 'Dry' ? 0.35 + 0.35 * Math.sin(this.t * 5) : 0.35
        ;(m.ring.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse
      }

      // Water table surface with drawdown cones (visual: s0 / (1 + (r/3)^2), spec §6.3 superposition)
      const pos = this.topGeo.attributes.position as THREE.BufferAttribute
      const wave = 0.04
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), z = pos.getZ(k)
        let s = 0
        for (const c of live) { const r2 = (x - c.x) ** 2 + (z - c.z) ** 2; s += c.a / (1 + r2 / 14) }
        const y = Math.max(BOTTOM_Y + 0.2, yOf(this.curDtw + s) + Math.sin(x * 0.6 + this.t * 1.4) * wave * Math.cos(z * 0.5 + this.t))
        pos.setY(k, y)
      }
      pos.needsUpdate = true
      this.topGeo.computeVertexNormals()
      const cp = this.curtainGeo.attributes.position as THREE.BufferAttribute
      const bp = this.bandGeo.attributes.position as THREE.BufferAttribute
      this.loop.forEach((vi, m) => {
        const x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi)
        // nudge the band a hair outside the block so it draws over the glass faces
        const ox = Math.abs(x) >= W / 2 - 1e-3 ? Math.sign(x) * 0.03 : 0
        const oz = Math.abs(z) >= D / 2 - 1e-3 ? Math.sign(z) * 0.03 : 0
        cp.setXYZ(m * 2, x, y, z)
        cp.setXYZ(m * 2 + 1, x, BOTTOM_Y, z)
        bp.setXYZ(m * 2, x + ox, y + 0.12, z + oz)
        bp.setXYZ(m * 2 + 1, x + ox, y - 0.18, z + oz)
      })
      cp.needsUpdate = true
      bp.needsUpdate = true
      this.curtainGeo.computeVertexNormals()
      this.wtLabel.obj.position.set(W / 2 - 7, yOf(this.curDtw), D / 2)
      this.wtLabel.div.innerHTML = `<b>Water table</b><span>${this.curDtw.toFixed(1)} m below ground</span>`

      // Rain and recharge
      this.rain.visible = inp.raining
      if (inp.raining) {
        const rp = this.rain.geometry.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < rp.count; i++) { let y = rp.getY(i) - dt * 26; if (y < 0) y += 34; rp.setY(i, y) }
        rp.needsUpdate = true
      }
      this.recharge.visible = inp.raining && inp.pits
      if (this.recharge.visible) {
        const floor = yOf(this.curDtw)
        const cpp = this.recharge.geometry.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < cpp.count; i++) { let y = cpp.getY(i) - dt * 4.5; if (y < floor) y = -0.2; cpp.setY(i, y) }
        cpp.needsUpdate = true
      }
      const bg = this.scene.background as THREE.Color
      bg.lerp(inp.monsoon ? this.wetColor : this.dryColor, Math.min(1, dt * 2))
    }

    if (this.camAnim) {
      const a = this.camAnim
      a.k = Math.min(1, a.k + dt / 1.1)
      const e = 1 - Math.pow(1 - a.k, 3)
      this.camera.position.lerpVectors(a.from, a.to, e)
      this.controls.target.lerpVectors(a.tf, a.tt, e)
      if (a.k >= 1) this.camAnim = null
    }
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    this.labels.render(this.scene, this.camera)
  }
}
