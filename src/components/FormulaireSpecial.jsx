import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Symboles des quatre couleurs (version texte, jamais en emoji)
const SYMBOLES = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2666\uFE0E', '\u2663\uFE0E']
const idDe = (q, i) => q.id || `q${i}`
const vide = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

export default function FormulaireSpecial({ formulaire, onClose }) {
  const questions = Array.isArray(formulaire?.questions) ? formulaire.questions : []
  const total = questions.length
  const [etape, setEtape] = useState(-1) // -1 = accueil, 0 à total-1 = manches
  const [valeurs, setValeurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [termine, setTermine] = useState(false)
  const [texteFin, setTexteFin] = useState('')

  const enCours = etape >= 0 && !termine

  const fermer = () => {
    if (enCours && Object.keys(valeurs).length > 0 && !window.confirm('Quitter la partie ? Tes réponses ne seront pas enregistrées.')) return
    onClose()
  }

  // La page derrière ne défile pas pendant la partie
  useEffect(() => {
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = avant
    }
  }, [])

  useEffect(() => {
    if (enCours) return
    const auClavier = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', auClavier)
    return () => window.removeEventListener('keydown', auClavier)
  }, [enCours, onClose])

  const maj = (id, v) => setValeurs((x) => ({ ...x, [id]: v }))
  const basculer = (id, option) => {
    const actuel = valeurs[id] || []
    maj(id, actuel.includes(option) ? actuel.filter((o) => o !== option) : [...actuel, option])
  }

  // Fin adaptée à la réponse donnée à la question indiquée dans "fins"
  const calculerFin = () => {
    const f = formulaire.fins
    if (f?.q && Array.isArray(f.textes)) {
      const qi = questions.findIndex((q, i) => idDe(q, i) === f.q)
      const rep = valeurs[f.q]
      const idx = qi >= 0 && questions[qi].options ? questions[qi].options.indexOf(rep) : -1
      if (idx >= 0 && f.textes[idx]) return f.textes[idx]
    }
    return formulaire.fin || 'Merci, ta réponse a bien été enregistrée.'
  }

  const valider = async () => {
    setErreur('')
    setEnvoi(true)
    const reponses = questions
      .map((q, i) => ({ manche: i + 1, titre: q.court || undefined, question: q.label, reponse: valeurs[idDe(q, i)] }))
      .filter((r) => !vide(r.reponse))
    const { error } = await supabase.rpc('submit_special_form', { p_reponses: reponses })
    setEnvoi(false)
    if (error) return setErreur(error.message)
    setTexteFin(calculerFin())
    setTermine(true)
  }

  const question = enCours ? questions[etape] : null
  const id = question ? idDe(question, etape) : ''
  const v = question ? valeurs[id] : undefined
  const reponduOk = question ? !vide(v) || question.obligatoire === false : false
  const derniere = etape === total - 1

  return (
    <div className="jeu-fond">
      <div className="jeu-carte" role="dialog" aria-modal="true" aria-label={formulaire.titre || 'Formulaire'}>
        <button className="jeu-fermer" onClick={fermer} aria-label="Fermer">&times;</button>

        {etape === -1 && !termine && (
          <div className="jeu-ecran" key="accueil">
            <span className="jeu-script">{formulaire.titre}</span>
            <div className="jeu-couleurs" aria-hidden="true">
              <span>{SYMBOLES[0]}</span><span className="rouge">{SYMBOLES[1]}</span>
              <span className="rouge">{SYMBOLES[2]}</span><span>{SYMBOLES[3]}</span>
            </div>
            {formulaire.intro && <p className="jeu-texte">{formulaire.intro}</p>}
            <p className="jeu-note">Tes réponses sont enregistrées et lisibles par la personne qui a créé ce formulaire.</p>
            <button className="jeu-bouton" onClick={() => setEtape(0)} disabled={total === 0}>Commencer la partie</button>
          </div>
        )}

        {enCours && (
          <div className="jeu-ecran" key={id}>
            <div className="jeu-entete">
              <span className="jeu-manche">Manche {etape + 1} sur {total}</span>
              <div className="jeu-jetons" aria-hidden="true">
                {questions.map((_, i) => (
                  <span key={i} className={i < etape ? 'jeton fait' : i === etape ? 'jeton courant' : 'jeton'} />
                ))}
              </div>
            </div>

            {question.contexte && <p className="jeu-contexte">{question.contexte}</p>}
            <h2 className="jeu-question">{question.label}</h2>

            {(question.type === 'choix' || question.type === 'cases') && (
              <div className="jeu-options" role={question.type === 'choix' ? 'radiogroup' : 'group'}>
                {(question.options || []).map((o, k) => {
                  const choisi = question.type === 'cases' ? (v || []).includes(o) : v === o
                  const rouge = k % 4 === 1 || k % 4 === 2
                  return (
                    <label key={o} className={`jeu-option${rouge ? ' rouge' : ''}${choisi ? ' choisi' : ''}`} data-sym={SYMBOLES[k % 4]}>
                      <input
                        type={question.type === 'cases' ? 'checkbox' : 'radio'}
                        name={id}
                        checked={choisi}
                        onChange={() => (question.type === 'cases' ? basculer(id, o) : maj(id, o))}
                      />
                      <span>{o}</span>
                    </label>
                  )
                })}
              </div>
            )}
            {question.type === 'texte' && (
              <input className="jeu-champ" value={v || ''} placeholder={question.placeholder || ''} onChange={(e) => maj(id, e.target.value)} />
            )}
            {question.type === 'long' && (
              <textarea className="jeu-champ" value={v || ''} placeholder={question.placeholder || ''} onChange={(e) => maj(id, e.target.value)} />
            )}
            {question.type === 'curseur' && (
              <div className="jeu-curseur">
                <input
                  type="range"
                  min={question.min ?? 0}
                  max={question.max ?? 10}
                  value={v ?? Math.round(((question.min ?? 0) + (question.max ?? 10)) / 2)}
                  onChange={(e) => maj(id, Number(e.target.value))}
                />
                <div className="jeu-echelle">
                  <span>{question.gauche || (question.min ?? 0)}</span>
                  <strong>{v === undefined ? '' : v}</strong>
                  <span>{question.droite || (question.max ?? 10)}</span>
                </div>
              </div>
            )}

            {erreur && <p className="erreur">{erreur}</p>}
            <div className="jeu-nav">
              <button className="secondaire" onClick={() => setEtape(etape - 1)} disabled={envoi}>Précédent</button>
              {derniere ? (
                <button className="jeu-bouton" disabled={!reponduOk || envoi} onClick={valider}>
                  {envoi ? 'Envoi…' : 'Valider la partie'}
                </button>
              ) : (
                <button className="jeu-bouton" disabled={!reponduOk} onClick={() => setEtape(etape + 1)}>Manche suivante</button>
              )}
            </div>
          </div>
        )}

        {termine && (
          <div className="jeu-ecran" key="fin">
            <span className="jeu-script">Fin de la partie</span>
            <div className="jeu-couleurs" aria-hidden="true">
              <span>{SYMBOLES[0]}</span><span className="rouge">{SYMBOLES[1]}</span>
              <span className="rouge">{SYMBOLES[2]}</span><span>{SYMBOLES[3]}</span>
            </div>
            <p className="jeu-texte jeu-resultat">{texteFin}</p>
            <button className="jeu-bouton" onClick={onClose}>Fermer</button>
          </div>
        )}
      </div>
    </div>
  )
}