import { useState, useEffect } from 'react'
import { Radio, Plus } from 'lucide-react'
import { supabase, authHeaders } from '../lib/supabase'
import { queryEquipe } from '../lib/joueursEquipe'
import { PHASES_BUT } from '../lib/chronologie'
import { nouvelId, saisieOuverte } from '../lib/suiviLive'
import { Card, Button } from './UI'

const TYPES = [
  ['but_pour', 'But pour nous'], ['but_contre', 'But encaissé'], ['changement', 'Changement'],
  ['carton_jaune', 'Carton jaune'], ['carton_rouge', 'Carton rouge'], ['penalty_rate', 'Pénalty raté'],
]
const PHASES = [['en_cours', '1ère mi-temps'], ['mi_temps', 'Mi-temps'], ['seconde_mt', '2nde mi-temps'], ['termine', 'Terminé']]
// Champs « joueur » de chaque type de fait.
const JOUEURS_DU_FAIT = {
  but_pour: [['buteur_id', 'Buteur…'], ['passeur_id', 'Passeur (facultatif)…']],
  carton_jaune: [['joueur_id', 'Joueur…']], carton_rouge: [['joueur_id', 'Joueur…']], penalty_rate: [['joueur_id', 'Tireur…']],
  changement: [['sortant_id', 'Sortant…'], ['entrant_id', 'Entrant…']],
}
const champ = { width: '100%', padding: '11px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 16, boxSizing: 'border-box', background: 'var(--bg-card)', color: 'var(--text-primary)' }

// Saisie du direct par un joueur désigné. Tout passe par des fonctions de la base, qui
// revérifient la désignation, le jour du match et le contenu.
export default function SaisieLive({ evenementId, dateHeure, live, recharger }) {
  const [joueurs, setJoueurs] = useState([])
  const [type, setType] = useState('but_pour')
  const [fait, setFait] = useState({ id: nouvelId(), minute: '' })
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    let actif = true
    Promise.all([
      queryEquipe('id, nom, prenom'),
      supabase.from('convocations').select('joueur_id').eq('evenement_id', evenementId).eq('convoque', true),
    ]).then(([{ data: equipe }, { data: conv }]) => {
      const ids = new Set((conv || []).map(c => c.joueur_id))
      if (actif) setJoueurs((equipe || []).filter(j => !ids.size || ids.has(j.id)))
    })
    return () => { actif = false }
  }, [evenementId])

  async function appeler(fonction, params) {
    setEnvoi(true); setErreur(null)
    const { error } = await supabase.rpc(fonction, { p_evenement: evenementId, ...params })
    setEnvoi(false)
    if (error) { setErreur(/fetch|network/i.test(error.message) ? 'Pas de réseau : réessaie.' : error.message); return false }
    await recharger()
    return true
  }

  async function demarrer() {
    if (!window.confirm('Démarrer le direct ? Toute l\'équipe reçoit une notification.')) return
    if (!await appeler('fc_live_statut', { p_statut: 'en_cours' })) return
    try {
      await fetch('/api/notif-evenement', {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ matchLiveId: evenementId }),
      })
    } catch { /* le direct est démarré : la notification est un plus */ }
  }

  async function ajouter() {
    if (fait.minute === '') { setErreur('Indique la minute.'); return }
    // L'identifiant reste le même tant que l'envoi n'a pas réussi : pas de doublon.
    if (await appeler('fc_live_ajouter', { p_fait: { ...fait, type } })) setFait({ id: nouvelId(), minute: '' })
  }

  if (!saisieOuverte(dateHeure)) return new Date(dateHeure) > new Date() ? (
    <Card style={{ background: 'var(--primary-bg)' }}>
      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>Tu tiens le suivi live de ce match</p>
      <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Reviens ici le jour du match pour démarrer le direct.</p>
    </Card>
  ) : null

  return (
    <Card style={{ border: '1px solid var(--primary)' }}>
      <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}><Radio size={14} color="var(--primary)" /> Tu tiens le suivi live</p>
      {!live ? (
        <>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>Démarre au coup d'envoi, puis note les faits de jeu. L'équipe les voit aussitôt.</p>
          <Button variant="primary" style={{ width: '100%' }} disabled={envoi} onClick={demarrer}>Démarrer le direct</Button>
        </>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
            {PHASES.map(([k, l]) => {
              const actif = live.statut === k
              return <button key={k} disabled={envoi} aria-pressed={actif} onClick={() => !actif && appeler('fc_live_statut', { p_statut: k })} style={{
                padding: '9px 4px', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontWeight: actif ? 700 : 400,
                border: `1.5px solid ${actif ? 'var(--primary)' : 'var(--border)'}`, background: actif ? 'var(--primary-bg)' : 'transparent',
                color: actif ? 'var(--primary)' : 'var(--text-secondary)',
              }}>{l}</button>
            })}
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '84px 1fr', gap: 6 }}>
              <input type="number" inputMode="numeric" min="0" max="130" placeholder="Min." aria-label="Minute" value={fait.minute} onChange={e => setFait(p => ({ ...p, minute: e.target.value }))} style={{ ...champ, textAlign: 'center' }} />
              <select aria-label="Type de fait" value={type} onChange={e => { setType(e.target.value); setFait(p => ({ id: p.id, minute: p.minute })) }} style={champ}>
                {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            {(JOUEURS_DU_FAIT[type] || []).map(([k, l]) => (
              <select key={k} aria-label={l} value={fait[k] || ''} onChange={e => setFait(p => ({ ...p, [k]: e.target.value }))} style={champ}>
                <option value="">{l}</option>
                {joueurs.map(j => <option key={j.id} value={j.id}>{j.nom} {j.prenom}</option>)}
              </select>
            ))}
            {(type === 'but_pour' || type === 'but_contre') && (
              <select aria-label="Origine du but" value={fait.phase || ''} onChange={e => setFait(p => ({ ...p, phase: e.target.value }))} style={champ}>
                <option value="">Origine du but (facultatif)…</option>
                {PHASES_BUT.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            )}
            <Button variant="primary" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }} disabled={envoi} onClick={ajouter}><Plus size={14} /> {envoi ? 'Envoi…' : 'Ajouter'}</Button>
          </div>
        </>
      )}
      {erreur && <p role="alert" style={{ fontSize: 12, color: 'var(--danger)', marginTop: 8 }}>{erreur}</p>}
    </Card>
  )
}
