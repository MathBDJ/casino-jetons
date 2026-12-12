import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const idDe = (q, i) => q.id || `q${i}`
const vide = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

export default function FormulaireSpecial({ formulaire, onClose }) {
  const questions = Array.isArray(formulaire?.questions) ? formulaire.questions : []
  const [valeurs, setValeurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [envoye, setEnvoye] = useState(false)

  useEffect(() => {
    const auClavier = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', auClavier)
    return () => window.removeEventListener('keydown', auClavier)
  }, [onClose])

  const maj = (id, v) => setValeurs((x) => ({ ...x, [id]: v }))
  const basculer = (id, option) => {
    const actuel = valeurs[id] || []
    maj(id, actuel.includes(option) ? actuel.filter((o) => o !== option) : [...actuel, option])
  }

  const valider = async () => {
    setErreur('')
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (q.obligatoire && vide(valeurs[idDe(q, i)])) return setErreur(`Il manque une réponse : ${q.label}`)
    }
    const reponses = questions
      .map((q, i) => ({ question: q.label, reponse: valeurs[idDe(q, i)] }))
      .filter((r) => !vide(r.reponse))
    setEnvoi(true)
    const { error } = await supabase.rpc('submit_special_form', { p_reponses: reponses })
    setEnvoi(false)
    if (error) return setErreur(error.message)
    setEnvoye(true)
  }

  return (
    <div className="modal-fond">
      <div className="modal special-form">
        {formulaire.titre && <span className="script">{formulaire.titre}</span>}

        {envoye ? (
          <>
            <p className="poeme">{formulaire.fin || 'Merci, ta réponse a bien été enregistrée.'}</p>
            <div className="boutons" style={{ justifyContent: 'center' }}>
              <button onClick={onClose}>Fermer</button>
            </div>
          </>
        ) : (
          <>
            {formulaire.intro && <p className="poeme">{formulaire.intro}</p>}

            {questions.map((q, i) => {
              const id = idDe(q, i)
              const v = valeurs[id]
              return (
                <div key={id} className="sf-question">
                  <span className="sf-titre">{q.label}{q.obligatoire ? ' *' : ''}</span>

                  {q.type === 'texte' && (
                    <input value={v || ''} placeholder={q.placeholder || ''} onChange={(e) => maj(id, e.target.value)} />
                  )}
                  {q.type === 'long' && (
                    <textarea value={v || ''} placeholder={q.placeholder || ''} onChange={(e) => maj(id, e.target.value)} />
                  )}
                  {q.type === 'choix' && (
                    <div className="sf-options">
                      {(q.options || []).map((o) => (
                        <label key={o} className="sf-option">
                          <input type="radio" name={id} checked={v === o} onChange={() => maj(id, o)} />
                          {o}
                        </label>
                      ))}
                    </div>
                  )}
                  {q.type === 'cases' && (
                    <div className="sf-options">
                      {(q.options || []).map((o) => (
                        <label key={o} className="sf-option">
                          <input type="checkbox" checked={(v || []).includes(o)} onChange={() => basculer(id, o)} />
                          {o}
                        </label>
                      ))}
                    </div>
                  )}
                  {q.type === 'curseur' && (
                    <div className="sf-curseur">
                      <input
                        type="range"
                        min={q.min ?? 0}
                        max={q.max ?? 10}
                        value={v ?? Math.round(((q.min ?? 0) + (q.max ?? 10)) / 2)}
                        onChange={(e) => maj(id, Number(e.target.value))}
                      />
                      <div className="sf-echelle">
                        <span>{q.gauche || (q.min ?? 0)}</span>
                        <strong>{v === undefined ? '' : v}</strong>
                        <span>{q.droite || (q.max ?? 10)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}

            <p className="sf-note">Tes réponses sont enregistrées et lisibles par la personne qui a créé ce formulaire.</p>
            {erreur && <p className="erreur">{erreur}</p>}
            <div className="boutons">
              <button className="secondaire" onClick={onClose}>Fermer</button>
              <button disabled={envoi} onClick={valider}>{envoi ? 'Envoi…' : 'Envoyer'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}