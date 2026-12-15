import { useEffect, useRef } from 'react'
import {
  Scene, PerspectiveCamera, WebGLRenderer, AmbientLight, DirectionalLight, PointLight,
  Group, ACESFilmicToneMapping, Mesh, PMREMGenerator,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { creerRose, creerPetaleLibre } from '../lib/rose'

const LARGEUR_CONTENU = 1100 // largeur occupée par le contenu, au centre de la page (px)
const MARGE_MIN = 150 // en dessous, il n'y a pas la place d'afficher les roses
const VITESSE = 0.55 // rotation de la rose sur elle-même (radians par seconde)
const NB_PETALES = 7 // pétales qui se détachent, par rose
const DISTANCE_PIED = 3.0 // distance entre le centre de la fleur et le bas de la tige

function fabriquer(graine, sens) {
  const racine = new Group()
  const pivot = new Group() // incline la plante vers l'écran, pivot au pied de la tige
  pivot.rotation.x = 0.42
  pivot.position.y = -1.9
  const balance = new Group() // léger balancement, comme dans le vent
  const tourne = new Group()
  tourne.rotation.y = sens > 0 ? 0.6 : 2.4
  const rose = creerRose(graine)
  rose.position.y = DISTANCE_PIED
  tourne.add(rose)
  balance.add(tourne)
  pivot.add(balance)
  racine.add(pivot)
  return { racine, balance, tourne, rose }
}

function fabriquerPetales(rose, graine) {
  const groupe = new Group()
  const liste = []
  for (let i = 0; i < NB_PETALES; i++) {
    const mesh = creerPetaleLibre(graine * 31 + i, rose.userData.matierePetales)
    mesh.visible = false
    groupe.add(mesh)
    liste.push({ mesh, attente: i * 1.3 + Math.random(), t: 0, phase: Math.random() * 6.28, vy: 0, derive: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0 })
  }
  return { groupe, liste }
}

export default function Roses3D() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let renderer
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      return // WebGL indisponible : l'interface s'affiche sans les roses
    }
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = ACESFilmicToneMapping

    const scene = new Scene()
    const pmrem = new PMREMGenerator(renderer)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = env.texture
    scene.environmentIntensity = 0.28
    pmrem.dispose()

    const camera = new PerspectiveCamera(14, 1, 0.1, 100)
    camera.position.set(0, 0, 22)

    scene.add(new AmbientLight(0xffffff, 0.3))
    const cle = new DirectionalLight(0xfff0e6, 2.0)
    cle.position.set(-3, 5, 5)
    scene.add(cle)
    const remplissage = new PointLight(0xff9fb5, 5, 40)
    remplissage.position.set(4, 0, 6)
    scene.add(remplissage)
    const contre = new DirectionalLight(0xffffff, 1.4)
    contre.position.set(2, 3, -5)
    scene.add(contre)

    const cotes = [
      { ...fabriquer(7, 1), phase: 0 },
      { ...fabriquer(23, -1), phase: 2.1 },
    ]
    cotes.forEach((c, i) => {
      const p = fabriquerPetales(c.rose, i + 3)
      c.petales = p.liste
      c.racine.add(p.groupe)
      scene.add(c.racine)
    })

    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let visible = false
    let echelle = 1
    let limiteBas = -6
    let cadre = 0
    let dernier = performance.now()
    let horloge = 0

    const dessiner = () => renderer.render(scene, camera)

    const lancer = (p) => {
      p.t = 0
      p.x = (Math.random() - 0.5) * 0.5
      p.y = 1.15 + Math.random() * 0.25
      p.z = 1.3 + Math.random() * 0.4
      p.vy = 0
      p.derive = (Math.random() - 0.5) * 0.3
      p.rx = Math.random() * 6.28
      p.ry = Math.random() * 6.28
      p.rz = Math.random() * 6.28
      p.vrx = (Math.random() - 0.5) * 2.4
      p.vry = (Math.random() - 0.5) * 2.4
      p.vrz = (Math.random() - 0.5) * 1.6
    }

    const ajuster = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const marge = (w - LARGEUR_CONTENU) / 2
      visible = marge >= MARGE_MIN
      canvas.style.display = visible ? 'block' : 'none'
      if (!visible) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const hautMonde = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z
      const pxVersMonde = hautMonde / h
      const diametrePx = Math.min(marge * 0.74, h * 0.3, 320)
      echelle = (diametrePx * pxVersMonde) / 1.9
      const xMonde = (w / 2 - marge / 2) * pxVersMonde
      cotes[0].racine.scale.setScalar(echelle)
      cotes[1].racine.scale.setScalar(echelle)
      cotes[0].racine.position.x = -xMonde
      cotes[1].racine.position.x = xMonde
      limiteBas = -(hautMonde / 2) / echelle - 0.8
      if (reduit) mettreAJour(0)
      dessiner()
    }

    const mettreAJour = (dt) => {
      horloge += dt
      cotes.forEach((c, i) => {
        const sens = i === 0 ? 1 : -1
        if (!reduit) c.tourne.rotation.y += sens * VITESSE * dt
        c.balance.rotation.z = Math.sin(horloge * 0.9 + c.phase) * 0.035
        c.balance.rotation.x = Math.cos(horloge * 0.7 + c.phase) * 0.02
        c.racine.position.y = reduit ? 0 : Math.sin(horloge * 1.1 + c.phase) * 0.04 * echelle

        // Pétales détachés : chute freinée par l'air, flottement latéral, rotation libre
        for (const p of c.petales) {
          if (reduit) {
            p.mesh.visible = false
            continue
          }
          if (p.attente > 0) {
            p.attente -= dt
            if (p.attente <= 0) lancer(p)
            continue
          }
          p.mesh.visible = true
          p.t += dt
          p.vy += (-1.1 - p.vy) * Math.min(1, 1.5 * dt)
          p.x += (Math.sin(p.t * 1.6 + p.phase) * 0.45 + p.derive * sens) * dt
          p.y += p.vy * dt
          p.z += Math.cos(p.t * 1.2 + p.phase) * 0.18 * dt
          p.rx += (p.vrx + Math.sin(p.t * 2 + p.phase) * 1.2) * dt
          p.ry += p.vry * dt
          p.rz += p.vrz * dt
          p.mesh.position.set(p.x, p.y, p.z)
          p.mesh.rotation.set(p.rx, p.ry, p.rz)
          if (p.y < limiteBas) {
            p.mesh.visible = false
            p.attente = 1 + Math.random() * 4
          }
        }
      })
    }

    const boucle = (maintenant) => {
      cadre = requestAnimationFrame(boucle)
      const dt = Math.min(0.05, (maintenant - dernier) / 1000)
      dernier = maintenant
      if (!visible) return
      mettreAJour(dt)
      dessiner()
    }

    ajuster()
    window.addEventListener('resize', ajuster)
    if (!reduit) cadre = requestAnimationFrame(boucle)

    return () => {
      cancelAnimationFrame(cadre)
      window.removeEventListener('resize', ajuster)
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry?.dispose()
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          mats.forEach((m) => {
            m?.bumpMap?.dispose()
            m?.dispose()
          })
        }
      })
      env.dispose()
      renderer.dispose()
    }
  }, [])

  return <canvas ref={ref} className="special-roses" aria-hidden="true" />
}