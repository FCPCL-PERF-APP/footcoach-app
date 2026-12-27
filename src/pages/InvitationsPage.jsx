import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, Mail } from 'lucide-react'
import { supabase, authHeaders } from '../lib/supabase'
import { useEquipeVue } from '../hooks/useEquipeVue'
import { GROUPES_SENIORS, groupeHabituel, joueurDansEquipe } from '../lib/groupes'
import { etatInvitation, problemeEmail, aussiStaff, messageErreur, normEmail } from '../lib/invitations'
import { Card, Button, Spinner } from '../components/UI'
import FiltreGroupe from '../components/FiltreGroupe'

// Suivi des invitations : saisir les e-mails, inviter, voir qui s'est connecté.
export default function InvitationsPage() {
  const navigate = useNavigate()
  const [equipe, setEquipe] = useEquipeVue()
  const [joueurs, setJoueurs] = useState([])
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [etat, setEtat] = useState('a_inviter')
  const [saisies, setSaisies] = useState({}) // e-mails tapés, par joueur
  const [infos, setInfos] = useState({}) // message sous chaque ligne : { ok, texte }
  const [annonce, setAnnonce] = useState('') // dernier envoi réussi : la ligne change de liste
  const [envoi, setEnvoi] = useState(null) // joueur dont l'invitation part

  useEffect(() => {
    Promise.all([
      supabase.from('joueurs').select('id, nom, prenom, groupe, email, auth_id, last_seen, archive').order('nom'),
      supabase.from('staff').select('nom, prenom, email'),
    ]).then(([j, s]) => {
      if (j.error || s.error) setErreur('Chargement impossible. Recharge la page.')
      setJoueurs((j.data || []).filter(x => !x.archive))
      setStaff(s.data || [])
      setLoading(false)
    })
  }, [])

  const info = (id, ok, texte) => setInfos(p => ({ ...p, [id]: texte ? { ok, texte } : null }))
  const majJoueur = (id, champs) => setJoueurs(l => l.map(j => (j.id === id ? { ...j, ...champs } : j)))
  const valeur = j => saisies[j.id] ?? j.email ?? ''

  // Enregistre l'adresse en quittant le champ, sans rien envoyer.
  async function garder(j) {
    const email = normEmail(valeur(j))
    if (email === normEmail(j.email)) return
    if (email) {
      const pb = problemeEmail(email, j, joueurs, staff)
      if (pb) { info(j.id, false, pb); return }
    }
    const { error } = await supabase.from('joueurs').update({ email: email || null }).eq('id', j.id)
    if (error) { info(j.id, false, 'Adresse non enregistrée : ' + error.message); return }
    majJoueur(j.id, { email: email || null })
    info(j.id, true, email ? 'Adresse enregistrée, invitation non envoyée.' : '')
  }

  async function inviter(j) {
    const email = normEmail(valeur(j))
    const pb = problemeEmail(email, j, joueurs, staff)
    if (pb) { info(j.id, false, pb); return }
    if (!window.confirm(`Envoyer l'invitation à ${j.prenom} ${j.nom} (${email}) ?`)) return
    setEnvoi(j.id); setAnnonce('')
    try {
      const res = await fetch('/api/invite-joueur', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ email, joueurId: j.id, nom: j.nom, prenom: j.prenom }),
      })
      const data = await res.json()
      if (data.success) {
        majJoueur(j.id, { email, ...(data.userId ? { auth_id: data.userId } : {}) })
        info(j.id)
        setAnnonce(data.mode === 'reset' ? `${j.prenom} ${j.nom} avait déjà un compte : e-mail de mot de passe envoyé.` : `Invitation envoyée à ${j.prenom} ${j.nom} (${email}).`)
      } else info(j.id, false, messageErreur(data.error))
    } catch {
      info(j.id, false, 'Erreur réseau. Réessaie.')
    }
    setEnvoi(null)
  }

  if (loading) return <div style={{ padding: 12 }}><Spinner /></div>

  const deLEquipe = joueurs.filter(j => joueurDansEquipe(j, equipe))
  const nb = e => deLEquipe.filter(j => etatInvitation(j) === e).length
  const liste = deLEquipe.filter(j => etatInvitation(j) === etat)
  const compte = { tous: joueurs.length, ...Object.fromEntries(GROUPES_SENIORS.map(g => [g, joueurs.filter(j => groupeHabituel(j) === g).length])) }

  return (
    <div style={{ padding: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <button onClick={() => navigate('/joueurs')} aria-label="Retour" style={{ border: 'none', background: 'none', cursor: 'pointer', display: 'flex', color: 'var(--text-primary)' }}><ArrowLeft size={20} /></button>
        <h1 style={{ fontSize: 18, fontWeight: 600 }}>Invitations</h1>
      </div>
      <FiltreGroupe valeur={equipe} onChange={setEquipe} compte={compte} />
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {[['a_inviter', 'À inviter'], ['invite', 'Pas encore venus'], ['connecte', 'Connectés']].map(([k, l]) => (
          <button key={k} onClick={() => setEtat(k)} aria-pressed={etat === k} style={{
            flex: 1, padding: '8px 4px', borderRadius: 10, fontSize: 11, cursor: 'pointer', border: '0.5px solid var(--border)',
            background: etat === k ? 'var(--primary-bg)' : 'var(--bg-card)', color: etat === k ? 'var(--primary)' : 'var(--text-secondary)', fontWeight: etat === k ? 700 : 500,
          }}><b style={{ display: 'block', fontSize: 16 }}>{nb(k)}</b>{l}</button>
        ))}
      </div>
      {erreur && <p style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 8 }}>{erreur}</p>}
      {annonce && <p role="status" style={{ fontSize: 12, color: 'var(--success)', background: 'var(--success-bg)', borderRadius: 8, padding: '8px 12px', marginBottom: 10 }}><Check size={12} style={{ verticalAlign: -1 }} /> {annonce}</p>}
      {etat !== 'connecte' && (
        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10 }}>
          {etat === 'a_inviter' ? 'L\'adresse est enregistrée dès que tu quittes la case. Rien ne part tant que tu n\'as pas touché « Inviter ».' : 'Leur lien n\'est valable que 24 h : renvoie-le si besoin.'}
        </p>
      )}

      {liste.length === 0 && <Card><p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: 12 }}>Personne dans cette liste.</p></Card>}
      {liste.map(j => (
        <Card key={j.id} style={{ padding: '10px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <p onClick={() => navigate(`/joueurs/${j.id}`)} style={{ flex: 1, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{j.nom} {j.prenom}</p>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>{groupeHabituel(j)}</span>
          </div>
          {etat === 'connecte' ? <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{j.email}</p> : (
            <>
              {aussiStaff(j, staff) && <p style={{ fontSize: 11, color: 'var(--warning)', marginTop: 3 }}>Aussi membre du staff : invite-le plutôt depuis la page Staff.</p>}
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <input type="email" aria-label={`E-mail de ${j.prenom} ${j.nom}`} value={valeur(j)} placeholder="E-mail" autoCapitalize="none" autoCorrect="off"
                  onChange={e => { setSaisies(p => ({ ...p, [j.id]: e.target.value })); info(j.id) }}
                  onBlur={() => garder(j)}
                  style={{ flex: 1, minWidth: 0, padding: '8px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 16, background: 'var(--bg-card)', color: 'var(--text-primary)' }} />
                <Button variant="primary" size="sm" onClick={() => inviter(j)} disabled={envoi !== null || !valeur(j).trim()}>
                  <Mail size={12} style={{ marginRight: 4, verticalAlign: -2 }} />{envoi === j.id ? '...' : etat === 'invite' ? 'Renvoyer' : 'Inviter'}
                </Button>
              </div>
            </>
          )}
          {infos[j.id] && <p role="status" style={{ fontSize: 11, marginTop: 5, color: infos[j.id].ok ? 'var(--success)' : 'var(--danger)' }}>{infos[j.id].ok && <Check size={11} style={{ verticalAlign: -1 }} />} {infos[j.id].texte}</p>}
        </Card>
      ))}
    </div>
  )
}
