import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { useAuth } from '../AuthContext'
import { supabase } from '../lib/supabase'
import FormulaireSpecial from './FormulaireSpecial'

// Les roses 3D ne se chargent que pour les comptes concernés, et seulement à la demande
const Roses3D = lazy(() => import('./Roses3D'))

// Décoratif : si les roses échouent, le reste de l'application continue de fonctionner
class Garde extends Component {
  state = { erreur: false }
  static getDerivedStateFromError() {
    return { erreur: true }
  }
  render() {
    return this.state.erreur ? null : this.props.children
  }
}

const lire = (cle) => {
  try {
    return sessionStorage.getItem(cle)
  } catch {
    return null
  }
}
const ecrire = (cle, valeur) => {
  try {
    sessionStorage.setItem(cle, valeur)
  } catch {
    /* sans importance */
  }
}

export default function InterfaceSpeciale() {
  const { session } = useAuth()
  const userId = session?.user?.id
  // Le choix est mémorisé le temps de la session : à chaque nouvelle connexion, on repart de l'interface classique
  const cle = `interface_perso:${userId}:${session?.user?.last_sign_in_at || ''}`
  const [etat, setEtat] = useState({ id: null, data: null })
  const [perso, setPerso] = useState(false)
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)

  // Demande à la base si ce compte a une interface personnalisée (les autres comptes ne reçoivent rien)
  useEffect(() => {
    if (!userId) return
    let encore = true
    supabase.rpc('get_my_special').then(({ data }) => {
      if (!encore) return
      const ligne = data && data.length ? data[0] : null
      setEtat({ id: userId, data: ligne })
      setPerso(!!ligne && lire(cle) === 'on')
    })
    return () => {
      encore = false
    }
  }, [userId, cle])

  const special = etat.id === userId ? etat.data : null
  const actif = !!special && perso

  useEffect(() => {
    const racine = document.documentElement
    if (actif) racine.setAttribute('data-theme', 'special')
    else racine.removeAttribute('data-theme')
    return () => racine.removeAttribute('data-theme')
  }, [actif])

  const basculer = () => {
    const suivant = !perso
    setPerso(suivant)
    ecrire(cle, suivant ? 'on' : 'off')
    if (!suivant) setFormulaireOuvert(false)
  }

  if (!special) return null

  const formulaire = special.formulaire
  const aFormulaire = Array.isArray(formulaire?.questions) && formulaire.questions.length > 0

  return (
    <>
      {actif && (
        <Garde>
          <Suspense fallback={null}>
            <Roses3D />
          </Suspense>
        </Garde>
      )}

      <button className="special-btn special-gauche no-print" onClick={basculer}>
        {actif ? 'Interface classique' : 'Interface personnalisée'}
      </button>

      {actif && aFormulaire && (
        <button className="special-btn special-droite no-print" onClick={() => setFormulaireOuvert(true)}>
          Formulaire
        </button>
      )}

      {actif && formulaireOuvert && (
        <FormulaireSpecial formulaire={formulaire} onClose={() => setFormulaireOuvert(false)} />
      )}
    </>
  )
}