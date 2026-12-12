import { useEffect, useRef } from 'react'
import {
  Scene, PerspectiveCamera, WebGLRenderer, AmbientLight, DirectionalLight, PointLight,
  Group, ACESFilmicToneMapping, Mesh,
} from 'three'
import { creerRose } from '../lib/rose'

const LARGEUR_CONTENU = 1100 // largeur occupée par le contenu, au centre de la page (px)
const MARGE_MIN = 150 // en dessous, il n'y a pas la place d'afficher les roses
const VITESSE = 0.7 // tours de la rose sur elle-même (radians par seconde)

function fabriquer(sens) {
  const incline = new Group()
  incline.rotation.x = 0.42
  const tourne = new Group()
  tourne.rotation.y = sens > 0 ? 0.6 : 2.4
  tourne.add(creerRose())
  incline.add(tourne)
  const racine = new Group()
  racine.add(incline)
  return { racine, tourne }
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
    const camera = new PerspectiveCamera(14, 1, 0.1, 100)
    camera.position.set(0, 0, 22)

    scene.add(new AmbientLight(0xffffff, 0.9))
    const cle = new DirectionalLight(0xfff0e6, 3.2)
    cle.position.set(-3, 5, 5)
    scene.add(cle)
    const remplissage = new PointLight(0xff9fb5, 14, 40)
    remplissage.position.set(4, 0, 6)
    scene.add(remplissage)
    const contre = new DirectionalLight(0xffffff, 1.6)
    contre.position.set(2, 3, -5)
    scene.add(contre)

    const gauche = fabriquer(1)
    const droite = fabriquer(-1)
    scene.add(gauche.racine, droite.racine)

    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let visible = false
    let echelle = 1
    let cadre = 0
    let dernier = performance.now()
    let horloge = 0

    const dessiner = () => renderer.render(scene, camera)

    const ajuster = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const marge = (w - LARGEUR_CONTENU) / 2
      visible = marge >= MARGE_MIN
      canvas.style.display = visible ? 'block' : 'none'
      if (!visible) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const hautMonde = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z
      const pxVersMonde = hautMonde / h
      const diametrePx = Math.min(marge * 0.8, h * 0.28, 300)
      echelle = (diametrePx * pxVersMonde) / 1.9
      const xMonde = (w / 2 - marge / 2) * pxVersMonde
      gauche.racine.scale.setScalar(echelle)
      droite.racine.scale.setScalar(echelle)
      gauche.racine.position.x = -xMonde
      droite.racine.position.x = xMonde
      positionner()
      dessiner()
    }

    const positionner = () => {
      const flottement = reduit ? 0 : Math.sin(horloge * 1.1) * 0.05 * echelle
      const y = 1.0 * echelle + flottement
      gauche.racine.position.y = y
      droite.racine.position.y = y
    }

    const boucle = (maintenant) => {
      cadre = requestAnimationFrame(boucle)
      const dt = Math.min(0.05, (maintenant - dernier) / 1000)
      dernier = maintenant
      if (!visible) return
      horloge += dt
      gauche.tourne.rotation.y += VITESSE * dt
      droite.tourne.rotation.y -= VITESSE * dt
      positionner()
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
          const m = o.material
          if (Array.isArray(m)) m.forEach((x) => x.dispose())
          else m?.dispose()
        }
      })
      renderer.dispose()
    }
  }, [])

  return <canvas ref={ref} className="special-roses" aria-hidden="true" />
}