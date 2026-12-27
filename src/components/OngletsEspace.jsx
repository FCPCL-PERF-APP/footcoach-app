import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trophy, User } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { ficheACompleter } from '../lib/ficheJoueur'

const ONGLETS = [
  { cle: 'saison', path: '/mon-bilan', icon: Trophy, label: 'Ma saison' },
  { cle: 'fiche', path: '/ma-fiche', icon: User, label: 'Ma fiche' },
]

// « Mon espace » du joueur : Ma saison (ce que j'ai fait) et Ma fiche (ce que je remplis).
// Une pastille signale une fiche incomplète. `manquants` : nombre déjà connu de la page,
// sinon il est lu ici.
export default function OngletsEspace({ actif, joueurId, manquants }) {
  const navigate = useNavigate()
  const [lu, setLu] = useState(0)
  const aLire = manquants === undefined

  useEffect(() => {
    if (!aLire || !joueurId) return
    let monte = true
    Promise.all([
      supabase.from('joueurs').select('*').eq('id', joueurId).maybeSingle(),
      supabase.from('objectifs_joueur').select('*').eq('joueur_id', joueurId).maybeSingle(),
      supabase.from('suivi_poids').select('id').eq('joueur_id', joueurId).limit(1),
    ]).then(([j, o, p]) => { if (monte && !j.error && !o.error) setLu(ficheACompleter(j.data, o.data, (p.data || []).length > 0).total) }, () => {})
    return () => { monte = false }
  }, [aLire, joueurId])
  const nb = aLire ? lu : manquants

  return (
    <nav aria-label="Mon espace" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, padding: 4, marginBottom: 14, background: 'var(--bg-card)', border: '0.5px solid var(--border)', borderRadius: 14 }}>
      {ONGLETS.map(o => {
        const ici = o.cle === actif
        return (
          <button key={o.cle} onClick={() => !ici && navigate(o.path, { replace: true })} aria-current={ici ? 'page' : undefined} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '11px 6px', borderRadius: 10, border: 'none', cursor: 'pointer',
            fontSize: 14, fontWeight: ici ? 700 : 500, background: ici ? 'var(--primary)' : 'transparent', color: ici ? '#fff' : 'var(--text-secondary)',
          }}>
            <o.icon size={15} /> {o.label}
            {o.cle === 'fiche' && nb > 0 && <span role="img" aria-label="Fiche à compléter" style={{ width: 9, height: 9, borderRadius: '50%', background: '#F59E0B', flexShrink: 0 }} />}
          </button>
        )
      })}
    </nav>
  )
}
