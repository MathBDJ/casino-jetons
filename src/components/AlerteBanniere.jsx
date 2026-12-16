import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function AlerteBanniere() {
  const [nouvelles, setNouvelles] = useState([])

  const charger = useCallback(async () => {
    const { data } = await supabase.rpc('get_alerts', { p_limit: 50 })
    if (!data) return
    setNouvelles(data.filter((a) => a.statut === 'nouvelle'))
  }, [])

  useEffect(() => {
    charger()
    const t = setInterval(charger, 10000)
    const canal = supabase
      .channel('alertes-staff')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, charger)
      .subscribe()
    return () => {
      clearInterval(t)
      supabase.removeChannel(canal)
    }
  }, [charger])

  const derniere = nouvelles[0]
  if (!derniere) return null

  return (
    <div className="bandeau-alerte no-print">
      <span>
        {nouvelles.length} alerte(s) sécurité en attente : {derniere.lieu} : {derniere.message.slice(0, 90)}
      </span>
      <Link to="/respo/alertes">Traiter</Link>
    </div>
  )
}