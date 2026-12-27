import { useState, useEffect } from 'react'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { supabase } from '../lib/supabase'
import { bornesSaison, labelSaison } from '../lib/saison'
import { Card, Spinner } from './UI'

const couleur = n => (n >= 7 ? 'var(--success)' : n >= 5 ? 'var(--warning)' : 'var(--danger)')
const nombre = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

// Fiche joueur (vue du joueur) : ses notes de match et les observations que le staff a
// choisi de partager avec lui. La base ne lui renvoie que ses propres lignes.
export default function MesNotes({ joueurId }) {
  const [matchs, setMatchs] = useState(null)
  const [observations, setObservations] = useState([])
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    let actif = true
    const { debut } = bornesSaison()
    Promise.all([
      supabase.from('stats_match').select('evenement_id, note, evenements!inner(titre, date_heure)').eq('joueur_id', joueurId)
        .not('note', 'is', null).gte('evenements.date_heure', debut),
      supabase.from('commentaires_joueurs').select('id, contenu, auteur_nom, created_at').eq('joueur_id', joueurId)
        .eq('visible_joueur', true).order('created_at', { ascending: false }),
    ]).then(([m, o]) => {
      if (!actif) return
      if (m.error) { setErreur(m.error.message); return }
      setMatchs((m.data || []).filter(x => x.evenements).sort((a, b) => String(b.evenements.date_heure).localeCompare(String(a.evenements.date_heure))))
      setObservations(o.data || [])
    }, e => actif && setErreur(e.message))
    return () => { actif = false }
  }, [joueurId])

  if (erreur) return <Card><p style={{ fontSize: 13, color: 'var(--danger)' }}>Notes indisponibles : {erreur}</p></Card>
  if (!matchs) return <Card><Spinner /></Card>
  const moyenne = matchs.length ? matchs.reduce((a, m) => a + Number(m.note), 0) / matchs.length : null

  return (
    <>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
          <p style={{ fontSize: 13, fontWeight: 600 }}>Mes notes de match · {labelSaison()}</p>
          {moyenne != null && <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Moyenne <b style={{ fontSize: 15, color: couleur(moyenne) }}>{nombre(moyenne)}</b>/10</p>}
        </div>
        {matchs.length === 0
          ? <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Pas encore de note cette saison.</p>
          : matchs.map(m => (
            <div key={m.evenement_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: '0.5px solid var(--border)' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.evenements.titre}</span>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>{format(parseISO(m.evenements.date_heure), 'd MMMM', { locale: fr })}</span>
              </span>
              <span style={{ fontSize: 16, fontWeight: 700, color: couleur(Number(m.note)) }}>{nombre(Number(m.note))}<span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>/10</span></span>
            </div>
          ))}
      </Card>
      {observations.length > 0 && (
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Observations du staff</p>
          {observations.map(o => (
            <div key={o.id} style={{ padding: '9px 0', borderTop: '0.5px solid var(--border)' }}>
              <p style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{o.contenu}</p>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{o.auteur_nom}{o.created_at ? ` · ${format(parseISO(o.created_at), 'd MMMM', { locale: fr })}` : ''}</p>
            </div>
          ))}
        </Card>
      )}
    </>
  )
}
