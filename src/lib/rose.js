import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, DoubleSide,
  CatmullRomCurve3, Vector3, TubeGeometry, Shape, ShapeGeometry, Color, SphereGeometry,
} from 'three'

const ANGLE_OR = Math.PI * (3 - Math.sqrt(5))
const lerp = (a, b, t) => a + (b - a) * t
const lisse = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const ROUGE_SOMBRE = new Color('#3d000d')
const ROUGE_VIF = new Color('#d1132f')

// Un pétale = un morceau de surface de révolution, enroulé autour de l'axe de la fleur
function creerPetale(t, theta, matiere) {
  const nu = 28
  const nv = 18
  const rBase = lerp(0.03, 0.24, t)
  const rMax = lerp(0.2, 0.9, Math.pow(t, 0.9))
  const yBase = lerp(0.02, -0.07, t)
  const yHaut = lerp(0.78, 0.55, t)
  const demi = lerp(1.1, 0.74, t)
  const ferme = 1 - lisse(0.12, 0.55, t)

  const pos = []
  const col = []
  const idx = []
  const c = new Color()
  for (let j = 0; j <= nv; j++) {
    const v = j / nv
    const bulbe = Math.sin(v * Math.PI * 0.85)
    const evase = Math.pow(v, 1.5)
    const s = lerp(evase, bulbe, ferme)
    const largeur = 0.38 + 0.62 * Math.sin(Math.min(1, v * 1.05 + 0.08) * Math.PI * 0.5)
    for (let k = 0; k <= nu; k++) {
      const u = (k / nu) * 2 - 1
      const a = theta + u * demi * largeur
      let r = rBase + (rMax - rBase) * s
      let y = lerp(yBase, yHaut, Math.sin(v * Math.PI * 0.5))
      y -= 0.17 * u * u * v * v
      y -= 0.26 * t * t * Math.pow(v, 3.5)
      r += 0.032 * t * Math.sin(u * Math.PI * 2) * Math.pow(v, 3)
      pos.push(r * Math.cos(a), y, r * Math.sin(a))
      const clair = lerp(0.22, 1, Math.pow(v, 0.85)) * lerp(0.6, 1, t) * (1 - 0.12 * Math.abs(u))
      c.copy(ROUGE_SOMBRE).lerp(ROUGE_VIF, Math.min(1, clair))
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
  return new Mesh(g, matiere)
}

function creerFeuille(matiere) {
  const f = new Shape()
  f.moveTo(0, 0)
  f.bezierCurveTo(0.16, 0.1, 0.27, 0.42, 0, 0.78)
  f.bezierCurveTo(-0.27, 0.42, -0.16, 0.1, 0, 0)
  const g = new ShapeGeometry(f, 10)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    p.setZ(i, x * x * 0.9 + y * y * 0.12)
  }
  g.computeVertexNormals()
  return new Mesh(g, matiere)
}

export function creerRose() {
  const rose = new Group()

  const petales = new MeshStandardMaterial({
    vertexColors: true, side: DoubleSide, roughness: 0.42, metalness: 0.0,
    emissive: new Color('#2a0008'), emissiveIntensity: 0.55,
  })
  const vert = new MeshStandardMaterial({ color: '#2c7a3c', side: DoubleSide, roughness: 0.55, emissive: new Color('#06200c'), emissiveIntensity: 0.5 })

  // Coeur de la fleur
  const coeur = new Mesh(new SphereGeometry(0.13, 16, 12), petales.clone())
  coeur.material.vertexColors = false
  coeur.material.color = new Color('#4a000f')
  coeur.scale.set(1, 1.6, 1)
  coeur.position.y = 0.22
  rose.add(coeur)

  // Pétales en spirale
  const n = 34
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    rose.add(creerPetale(t, i * ANGLE_OR, petales))
  }

  // Réceptacle et tige
  const recept = new Mesh(new SphereGeometry(0.2, 16, 10), vert)
  recept.scale.set(1, 0.6, 1)
  recept.position.y = -0.1
  rose.add(recept)

  const courbe = new CatmullRomCurve3([
    new Vector3(0, -0.12, 0), new Vector3(0.02, -1.0, 0.0), new Vector3(-0.02, -1.9, 0), new Vector3(0, -2.8, 0),
  ])
  rose.add(new Mesh(new TubeGeometry(courbe, 30, 0.04, 8), vert))

  // Feuilles
  const ajouterFeuille = (y, azimut, echelle) => {
    const pivot = new Group()
    pivot.position.set(0, y, 0)
    pivot.rotation.y = azimut
    const feuille = creerFeuille(vert)
    feuille.rotation.z = -1.05
    feuille.rotation.y = 0.5
    feuille.scale.setScalar(echelle)
    pivot.add(feuille)
    rose.add(pivot)
  }
  ajouterFeuille(-1.15, 0.4, 1.15)
  ajouterFeuille(-1.7, Math.PI + 0.4, 1.0)

  return rose
}