import OptionsJoueurs from './OptionsJoueurs'
import { useState } from 'react'
import { Eye, EyeOff, Radio, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Card } from './UI'

const btn = (actif) => ({
  padding: '8px 12px', borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
  border: actif ? 'none' : '0.5px solid var(--border)', background: actif ? 'var(--primary)' : 'transparent',
  color: actif ? '#fff' : 'var(--text-secondary)',
})

// Staff : rend la compo ou la causerie visible aux joueurs (copie dans match_publications).
// `champ` : 'compo' | 'causerie' ; `contenu` : ce qui sera publié, null s'il n'y a rien.
export function PublierAuxJoueurs({ evenementId, champ, contenu, publie, onChange }) {
  const [envoi, setEnvoi] = useState(false)
  const nom = champ === 'compo' ? 'La compo' : 'La causerie'

  async function publier(valeur) {
    setEnvoi(true)
    const { error } = await supabase.from('match_publications')
      .upsert({ evenement_id: evenementId, [champ]: valeur, updated_at: new Date().toISOString() }, { onConflict: 'evenement_id' })
    setEnvoi(false)
    if (error) { alert('Publication impossible : ' + error.message); return }
    onChange(!!valeur)
  }

  return (
    <Card style={{ background: publie ? 'var(--success-bg)' : 'var(--bg-secondary)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {publie ? <Eye size={16} color="var(--success)" /> : <EyeOff size={16} color="var(--text-muted)" />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 12, fontWeight: 700 }}>{nom} {publie ? 'est visible par les joueurs' : 'n\'est pas visible par les joueurs'}</p>
          <p style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {publie ? 'Mise à jour à chaque « Enregistrer ».'
              : !contenu ? 'Rien à publier pour l\'instant.'
              : champ === 'compo' ? 'Terrain, remplaçants et capitaine.' : 'Causerie, animations et CPA. Jamais les débriefs ni l\'adversaire.'}
          </p>
        </div>
        {publie
          ? <button disabled={envoi} onClick={() => publier(null)} style={btn(false)}>Retirer</button>
          : <button disabled={envoi || !contenu} onClick={() => publier(contenu)} style={{ ...btn(true), opacity: contenu ? 1 : .5 }}>Publier</button>}
      </div>
    </Card>
  )
}

// Staff : joueurs désignés pour tenir le suivi live de ce match. `operateurs` : Set d'id.
export function OperateursLive({ evenementId, joueurs, operateurs, onChange }) {
  async function modifier(joueurId, ajouter) {
    const { error } = ajouter
      ? await supabase.from('live_operateurs').upsert({ evenement_id: evenementId, joueur_id: joueurId }, { onConflict: 'evenement_id,joueur_id' })
      : await supabase.from('live_operateurs').delete().eq('evenement_id', evenementId).eq('joueur_id', joueurId)
    if (error) { alert('Modification impossible : ' + error.message); return }
    const n = new Set(operateurs)
    if (ajouter) n.add(joueurId); else n.delete(joueurId)
    onChange(n)
  }
  const designes = joueurs.filter(j => operateurs.has(j.id))

  return (
    <Card>
      <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Radio size={14} color="var(--primary)" /> Suivi tenu par un joueur
      </p>
      <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 10 }}>
        Un joueur désigné peut démarrer le direct et noter buts, cartons, changements et pénaltys ratés depuis son appli, le jour du match. Ses saisies apparaissent ici : relis-les puis « Enregistrer » pour qu'elles comptent dans les stats.
      </p>
      {designes.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {designes.map(j => (
            <button key={j.id} onClick={() => modifier(j.id, false)} aria-label={`Retirer ${j.prenom} ${j.nom}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 20, border: 'none', background: 'var(--primary-bg)', color: 'var(--primary)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
              {j.prenom} {j.nom} <X size={12} />
            </button>
          ))}
        </div>
      )}
      <select value="" onChange={e => e.target.value && modifier(e.target.value, true)} aria-label="Désigner un joueur"
        style={{ width: '100%', padding: '9px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 13, background: 'var(--bg-card)', color: 'var(--text-primary)' }}>
        <option value="">Désigner un joueur…</option>
        <OptionsJoueurs joueurs={joueurs.filter(j => !operateurs.has(j.id))} />
      </select>
    </Card>
  )
}
