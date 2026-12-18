import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, MeshPhysicalMaterial, MeshStandardMaterial,
  DoubleSide, CatmullRomCurve3, Vector3, Quaternion, Color, SphereGeometry, ConeGeometry, CanvasTexture,
} from 'three'

const ANGLE_OR = Math.PI * (3 - Math.sqrt(5))
const lerp = (a, b, t) => a + (b - a) * t
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lisse = (a, b, x) => {
  const t = borne((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Générateur pseudo-aléatoire : chaque rose est légèrement différente, mais toujours la même
function aleatoire(graine) {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ROUGE_SOMBRE = new Color('#16000a')
const ROUGE = new Color('#6e0014')
const ROUGE_VIF = new Color('#b80a22')
const ROUGE_BORD = new Color('#c8213b')
const VERT_SOMBRE = new Color('#1d5a2c')
const VERT_CLAIR = new Color('#4c9a45')

// Fines nervures qui partent de la base du pétale (relief du velours)
function textureNervures(rng) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 90; i++) {
    const x = rng() * 128
    g.strokeStyle = rng() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)'
    g.lineWidth = 0.6 + rng() * 1.2
    g.beginPath()
    g.moveTo(64 + (x - 64) * 0.1, 256)
    g.quadraticCurveTo(64 + (x - 64) * 0.7, 120, x, 6 + rng() * 40)
    g.stroke()
  }
  const tex = new CanvasTexture(c)
  tex.anisotropy = 4
  return tex
}

// Un pétale = un morceau de surface enroulé autour de l'axe de la fleur, avec un bord retourné
function creerPetale(t, i, rng, matiere) {
  const nu = 26
  const nv = 20
  const j1 = () => rng() - 0.5
  const theta = i * ANGLE_OR + 0.18 * j1()
  const rBase = lerp(0.022, 0.13, t)
  const rMax = lerp(0.17, 0.6, Math.pow(t, 1.05)) * (1 + 0.07 * j1())
  const yBase = lerp(0.04, -0.03, t)
  const yHaut = lerp(0.9, 0.8, t) * (1 + 0.06 * j1())
  const demi = lerp(1.35, 0.95, t) * (1 + 0.06 * j1())
  const ferme = 1 - lisse(0.1, 0.5, t)
  const roulis = lisse(0.22, 0.85, t) * (0.14 + 0.05 * rng())
  const ondes = 0.006 + 0.012 * t
  const phase = rng() * 6.28
  const teinte = 0.9 + 0.2 * rng()

  const pos = []
  const col = []
  const uv = []
  const idx = []
  const c = new Color()
  for (let j = 0; j <= nv; j++) {
    const v = j / nv
    const bulbe = Math.sin(v * Math.PI * 0.85)
    const evase = Math.pow(v, 1.5)
    const s = lerp(evase, bulbe, ferme)
    const largeur = (0.36 + 0.64 * Math.sin(Math.min(1, v * 1.05 + 0.08) * Math.PI * 0.5)) * (1 - 0.22 * lisse(0.8, 1, v))
    const rouleau = lisse(0.76, 1, v)
    for (let k = 0; k <= nu; k++) {
      const u = (k / nu) * 2 - 1
      const a = theta + u * demi * largeur
      let r = rBase + (rMax - rBase) * s + 0.0035 * i * v
      let y = lerp(yBase, yHaut, Math.sin(v * Math.PI * 0.5))
      y -= 0.17 * u * u * v * v
      y -= 0.1 * t * t * Math.pow(v, 3.5)
      r += roulis * rouleau * rouleau * 0.7 * (1 - 0.35 * u * u)
      y -= roulis * rouleau * rouleau * 0.25
      r += ondes * Math.sin(u * Math.PI * 2.2 + phase) * Math.pow(v, 3)
      y += ondes * 0.5 * Math.sin(u * Math.PI * 3.1 + phase * 1.3) * rouleau
      pos.push(r * Math.cos(a), y, r * Math.sin(a))
      uv.push((u + 1) / 2, v)

      // occlusion ambiante peinte : la base et le coeur sont dans l'ombre, le bord accroche la lumière
      let k2 = lerp(0.0, 1.0, Math.pow(v, 2.1)) * lerp(0.4, 1, Math.pow(t, 0.6))
      k2 *= teinte
      k2 *= 0.95 + 0.07 * Math.sin(u * 7 + v * 5 + phase)
      k2 = borne(k2)
      if (k2 < 0.5) c.copy(ROUGE_SOMBRE).lerp(ROUGE, k2 * 2)
      else c.copy(ROUGE).lerp(ROUGE_VIF, (k2 - 0.5) * 2)
      // bord du pétale : plus fin donc plus clair et plus translucide
      c.lerp(ROUGE_BORD, 0.4 * lisse(0.88, 1, v) * (0.5 + 0.5 * t))
      // veines sombres rayonnantes
      c.multiplyScalar(1 - 0.09 * Math.pow(Math.abs(Math.sin(u * 9 + phase)), 6) * (1 - v * 0.4))
      col.push(c.r, c.g, c.b)
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let k = 0; k < nu; k++) {
      const a = j * (nu + 1) + k
      const b = a + 1
      const d = a + nu + 1
      const e = d + 1
      idx.push(a, d, b, b, d, e)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return new Mesh(g, matiere)
}

// Feuille ou sépale : surface avec nervure centrale, bords dentelés et courbure
function geometrieFolio({ long, larg, dents = 0, courbure = 0.25, pli = 0.3, phase = 0, pointe = 0.8 }) {
  const nu = 24
  const nv = 40
  const pos = []
  const col = []
  const idx = []
  const c = new Color()
  for (let j = 0; j <= nv; j++) {
    const t = j / nv
    let w = (larg / 2) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, pointe))), 0.85)
    w *= 1 + dents * Math.abs(Math.sin(t * Math.PI * 15 + phase))
    for (let k = 0; k <= nu; k++) {
      const u = (k / nu) * 2 - 1
      const x = u * w
      const y = t * long
      const z = -pli * Math.abs(u) * w - courbure * long * t * t
      pos.push(x, y, z)
      const m = 1 - Math.abs(u)
      c.copy(VERT_SOMBRE).lerp(VERT_CLAIR, 0.22 + 0.4 * m * (1 - 0.3 * t))
      // nervures latérales en chevron + nervure centrale claire
      const f = (t * 8 - Math.abs(u) * 1.1) % 1
      const nerv = Math.pow(Math.abs(Math.sin(f * Math.PI)), 14) * (1 - Math.abs(u)) * 0.5
      c.lerp(VERT_CLAIR, nerv * 0.55 + (Math.abs(u) < 0.07 ? 0.5 : 0))
      // jeune feuille : liseré rougeâtre sur le bord
      c.lerp(ROUGE_SOMBRE, 0.28 * Math.pow(Math.abs(u), 3))
      col.push(c.r, c.g, c.b)
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let k = 0; k < nu; k++) {
      const a = j * (nu + 1) + k
      const b = a + 1
      const d = a + nu + 1
      const e = d + 1
      idx.push(a, d, b, b, d, e)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Tube qui suit une courbe, avec un rayon variable (tige, pétiole)
function tube(courbe, seg, rad, rayon) {
  const cadres = courbe.computeFrenetFrames(seg, false)
  const pos = []
  const nor = []
  const col = []
  const idx = []
  const c = new Color()
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const P = courbe.getPoint(t)
    const N = cadres.normals[i]
    const B = cadres.binormals[i]
    const r = rayon(t)
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2
      const dx = N.x * Math.cos(a) + B.x * Math.sin(a)
      const dy = N.y * Math.cos(a) + B.y * Math.sin(a)
      const dz = N.z * Math.cos(a) + B.z * Math.sin(a)
      pos.push(P.x + dx * r, P.y + dy * r, P.z + dz * r)
      nor.push(dx, dy, dz)
      c.copy(VERT_SOMBRE).lerp(VERT_CLAIR, 0.35 + 0.25 * Math.sin(t * 9 + j * 0.2))
      c.lerp(ROUGE_SOMBRE, 0.1 * t)
      col.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < rad; j++) {
      const a = i * (rad + 1) + j
      const b = a + 1
      const d = a + rad + 1
      const e = d + 1
      idx.push(a, b, d, b, e, d)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return { geometrie: g, cadres }
}

function creerFeuilleComposee(rng, matiere) {
  const feuille = new Group()
  const petiole = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.025, 0.28, 0.01), new Vector3(0, 0.58, 0)])
  feuille.add(new Mesh(tube(petiole, 12, 6, (t) => lerp(0.02, 0.011, t)).geometrie, matiere))

  const folioles = [
    { y: 0.58, ang: 0, long: 0.55, larg: 0.3 },
    { y: 0.4, ang: 1.0, long: 0.46, larg: 0.26 },
    { y: 0.4, ang: -1.0, long: 0.46, larg: 0.26 },
    { y: 0.2, ang: 1.1, long: 0.38, larg: 0.22 },
    { y: 0.2, ang: -1.1, long: 0.38, larg: 0.22 },
  ]
  folioles.forEach((f) => {
    const m = new Mesh(
      geometrieFolio({ long: f.long, larg: f.larg, dents: 0.16, courbure: 0.3, pli: 0.35, phase: rng() * 6, pointe: 0.78 }),
      matiere
    )
    m.position.set(0, f.y, 0)
    m.rotation.z = f.ang
    m.rotation.x = (rng() - 0.5) * 0.35
    feuille.add(m)
  })
  return feuille
}

export function creerRose(graine = 1) {
  const rng = aleatoire(graine)
  const rose = new Group()

  const velours = new MeshPhysicalMaterial({
    vertexColors: true, side: DoubleSide, roughness: 0.72, metalness: 0,
    sheen: 0.8, sheenColor: new Color('#c01535'), sheenRoughness: 0.5,
    bumpMap: textureNervures(rng), bumpScale: 2.2,
    emissive: new Color('#3a0010'), emissiveIntensity: 0.16,
  })
  const vert = new MeshStandardMaterial({
    vertexColors: true, side: DoubleSide, roughness: 0.5, metalness: 0,
    emissive: new Color('#04180a'), emissiveIntensity: 0.5,
  })
  const epine = new MeshStandardMaterial({ color: '#7a2f24', roughness: 0.6 })
  rose.userData.matierePetales = velours

  // Coeur de la fleur
  const coeur = new Mesh(new SphereGeometry(0.12, 16, 12), new MeshStandardMaterial({ color: '#3a000c', roughness: 0.6 }))
  coeur.scale.set(1, 1.6, 1)
  coeur.position.y = 0.2
  rose.add(coeur)

  // Pétales en spirale
  const n = 46
  for (let i = 0; i < n; i++) rose.add(creerPetale(i / (n - 1), i, rng, velours))

  // Sépales sous la fleur
  for (let k = 0; k < 5; k++) {
    const pivot = new Group()
    pivot.position.y = -0.05
    pivot.rotation.y = (k / 5) * Math.PI * 2 + 0.3 + (rng() - 0.5) * 0.2
    const sepale = new Mesh(
      geometrieFolio({ long: 0.62 + rng() * 0.1, larg: 0.13, dents: 0, courbure: 0.35, pli: 0.5, pointe: 0.6 }),
      vert
    )
    sepale.rotation.z = -(Math.PI / 2 + 0.5 + (rng() - 0.5) * 0.2)
    pivot.add(sepale)
    rose.add(pivot)
  }

  const vertMat = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.78, metalness: 0 })
  const recept = new Mesh(new SphereGeometry(0.27, 24, 16), vertMat)
  recept.geometry.setAttribute('color', new Float32BufferAttribute(new Array(recept.geometry.attributes.position.count * 3).fill(0).map((_, q) => [0.1, 0.32, 0.13][q % 3]), 3))
  recept.scale.set(0.62, 0.9, 0.62)
  recept.position.y = -0.02
  rose.add(recept)

  // Tige courbe, plus fine en haut
  const courbe = new CatmullRomCurve3([
    new Vector3(0, -0.12, 0), new Vector3(0.1, -0.9, 0.05), new Vector3(-0.14, -1.7, -0.04),
    new Vector3(0.12, -2.4, 0.05), new Vector3(0, -3.0, 0),
  ])
  const { geometrie, cadres } = tube(courbe, 56, 10, (t) => lerp(0.04, 0.058, t))
  rose.add(new Mesh(geometrie, vert))

  // Épines
  const haut = new Vector3(0, 1, 0)
  for (let q = 0; q < 7; q++) {
    const t = 0.14 + q * 0.115
    const i = Math.round(t * 56)
    const P = courbe.getPoint(t)
    const a = q * 2.4 + rng()
    const dir = new Vector3()
      .addScaledVector(cadres.normals[i], Math.cos(a))
      .addScaledVector(cadres.binormals[i], Math.sin(a))
    const sens = dir.clone().addScaledVector(courbe.getTangent(t), 0.35).normalize()
    const e = new Mesh(new ConeGeometry(0.03, 0.15, 7), epine)
    e.position.copy(P).addScaledVector(dir, 0.045).addScaledVector(sens, 0.04)
    e.quaternion.copy(new Quaternion().setFromUnitVectors(haut, sens))
    rose.add(e)
  }

  // Feuilles composées de cinq folioles
  const placer = (t, azimut, echelle) => {
    const pivot = new Group()
    pivot.position.copy(courbe.getPoint(t))
    pivot.rotation.y = azimut
    const f = creerFeuilleComposee(rng, vert)
    f.rotation.z = -1.05
    f.rotation.x = 0.15
    f.scale.setScalar(echelle)
    pivot.add(f)
    rose.add(pivot)
  }
  placer(0.36, 0.5, 1.05)
  placer(0.62, Math.PI + 0.5, 0.95)

  return rose
}

// Un pétale détaché de la fleur (il tombe doucement)
export function creerPetaleLibre(graine, matiere) {
  const rng = aleatoire(graine)
  const p = creerPetale(0.78, 3, rng, matiere)
  p.geometry.center()
  p.scale.setScalar(0.55)
  return p
}