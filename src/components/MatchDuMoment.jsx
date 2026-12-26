import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Swords, ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { etatsMatchs, libelleMatch } from '../lib/matchJoueur'

const H = 60 * 60 * 1000

// Accueil joueur : le match du moment (de 24 h après à 7 jours avant) s'il y a quelque
// chose à ouvrir. Rien ne s'affiche sinon.
export default function MatchDuMoment({ joueurId }) {
  const navigate = useNavigate()
  const [match, setMatch] = useState(null)

  useEffect(() => {
    if (!joueurId) return
    let actif = true
    const t = Date.now()
    Promise.all([
      supabase.from('evenements').select('id, titre, date_heure').eq('type', 'match')
        .gte('date_heure', new Date(t - 24 * H).toISOString()).lte('date_heure', new Date(t + 168 * H).toISOString()).order('date_heure'),
      etatsMatchs(joueurId),
    ]).then(([{ data }, etats]) => {
      const ev = (data || []).find(e => libelleMatch(etats.get(e.id)))
      if (actif && ev) setMatch({ ...ev, libelle: libelleMatch(etats.get(ev.id)) })
    }, () => {})
    return () => { actif = false }
  }, [joueurId])

  if (!match) return null
  return (
    <button onClick={() => navigate(`/match-live/${match.id}`)} style={{
      width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', marginBottom: 14, borderRadius: 14,
      border: 'none', background: 'var(--primary)', color: '#fff', cursor: 'pointer', textAlign: 'left',
    }}>
      <Swords size={18} style={{ flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{match.libelle}</span>
        <span style={{ display: 'block', fontSize: 12, opacity: .85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {match.titre} · {format(parseISO(match.date_heure), "EEE d MMM HH'h'mm", { locale: fr })}
        </span>
      </span>
      <ArrowRight size={16} />
    </button>
  )
}
