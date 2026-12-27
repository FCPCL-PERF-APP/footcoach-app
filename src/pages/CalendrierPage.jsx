import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { GROUPES_SENIORS, suffixeEquipe, dansEquipe, equipeParDefaut } from '../lib/groupes'
import { useEquipeVue } from '../hooks/useEquipeVue'
import FiltreGroupe from '../components/FiltreGroupe'
import { supabase, authHeaders } from '../lib/supabase'
import { resumeTab } from '../lib/tirsAuBut'
import { etatsMatchs, libelleMatch } from '../lib/matchJoueur'
import SuiviRetoursCard from '../components/SuiviRetoursCard'
import { savePresenceOrQueue, flushQueue, getQueueCount } from '../lib/offlineQueue'
import { useAuth } from '../hooks/useAuth'
import { avecJoueurs } from '../lib/joueursEquipe'
import { Card, Badge, Button, Input, Select, Spinner, Textarea } from '../components/UI'
import { THEME, CAT_COLORS } from '../theme'
import { format, parseISO, isAfter } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  CalendarDays, CalendarRange, ClipboardList, Repeat, Plus, X, Pencil, Trash2, MapPin, Clock, Send, Hourglass,
  CheckCircle2, RefreshCw, XCircle, Bandage, Heart, Radio, Copy,
  Swords, Footprints, History, WifiOff, Save, Check, Circle, Eye, EyeOff, Info
} from 'lucide-react'

// Championnat/coupe/préparation — même vocabulaire que ConvocationsPage.jsx (cap de
// convocables) et CalendrierGeneralPage.jsx (couleurs du calendrier saison).
const MATCH_TYPE_LABELS = {
  championnat: { label: 'Championnat', cat: 'teal' },
  coupe:       { label: 'Coupe',        cat: 'purple' },
  preparation: { label: 'Préparation',  cat: 'cyan' },
}

export default function CalendrierPage() {
  const { isCoach, isAdjoint, isJoueur, profile } = useAuth()
  const navigate = useNavigate()
  const [equipe, setEquipe] = useEquipeVue()
  const [events, setEvents] = useState([])
  // Joueur : matchs où il est convoqué, même avec une autre équipe que la sienne.
  const [mesConvocations, setMesConvocations] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [showRecurring, setShowRecurring] = useState(false)
  const [filterType, setFilterType] = useState('tous')
  const [filterPeriode, setFilterPeriode] = useState('avenir')
  const [selectedPastEvent, setSelectedPastEvent] = useState('')
  const [editingEvent, setEditingEvent] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [form, setForm] = useState({
    type: 'match', titre: '', date: '', heure: '15:00',
    lieu: '', domicile: true, rdv_heure: '14:00', rdv_lieu: '',
    match_type: 'championnat', commentaire: '', duree_min: ''
  })
  const [saving, setSaving] = useState(false)
  const [queueCount, setQueueCount] = useState(0)

  useEffect(() => { loadEvents() }, [])
  const joueurId = isJoueur ? profile?.id : null
  useEffect(() => {
    if (!joueurId) return
    supabase.from('convocations').select('evenement_id').eq('joueur_id', joueurId).eq('convoque', true)
      .then(({ data }) => setMesConvocations(new Set((data || []).map(c => c.evenement_id))), () => {})
  }, [joueurId])

  // Synchronise les présences saisies hors-ligne (ex: au stade, en zone blanche) dès
  // que la page se charge, en plus du flush automatique déclenché au retour réseau.
  useEffect(() => {
    if (!isJoueur) return
    flushQueue('presences').then(() => setQueueCount(getQueueCount('presences')))
    function onQueueChange() { setQueueCount(getQueueCount('presences')) }
    window.addEventListener('fc-offline-queue-changed', onQueueChange)
    return () => window.removeEventListener('fc-offline-queue-changed', onQueueChange)
  }, [isJoueur])

  async function loadEvents() {
    setLoading(true)
    const { data } = await supabase.from('evenements').select('*').order('date_heure', { ascending: true })
    setEvents(data || [])
    setLoading(false)
  }

  // Nouveau match : par défaut dans l'équipe regardée.
  const equipeForm = form.equipe || (equipe === 'tous' ? 'A' : equipe)

  async function saveEvent() {
    if (!form.titre || !form.date) return
    setSaving(true)
    const payload = {
      type: form.type, titre: form.titre,
      date_heure: `${form.date}T${form.heure}:00`,
      lieu: form.lieu, domicile: form.domicile,
      rdv_heure: form.type === 'match' ? form.rdv_heure : null,
      rdv_lieu: form.type === 'match' ? form.rdv_lieu : null,
      match_type: form.type === 'match' ? form.match_type : null,
      equipe: form.type === 'match' ? equipeForm : 'A',
      // Commentaire libre du coach (synthétique, RDV sur place...) — visible par tous
      // sur la carte du match, éditable uniquement par le coach.
      commentaire: form.type === 'match' ? (form.commentaire || null) : null,
      // Durée réelle d'une séance (calcul de la charge) ; vide = 90 min par défaut.
      duree_min: form.type === 'seance' && parseInt(form.duree_min) > 0 ? parseInt(form.duree_min) : null,
    }
    const { error } = editingEvent
      ? await supabase.from('evenements').update(payload).eq('id', editingEvent.id)
      : await supabase.from('evenements').insert(payload)
    setSaving(false)
    if (error) {
      alert('Erreur lors de l\'enregistrement : ' + error.message)
      return
    }

    // Un événement créé ou déplacé n'envoyait jusqu'ici aucune notification (seuls les
    // rappels automatiques J-1/J-2 existent) — sans ça, un match ajouté ou reprogrammé
    // pouvait passer totalement inaperçu jusqu'à la veille.
    const reschedule = editingEvent && editingEvent.date_heure !== payload.date_heure
    if (!editingEvent || reschedule) {
      const dateStr = new Date(payload.date_heure).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
      fetch('/api/notif-evenement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ titre: payload.titre + suffixeEquipe(payload), dateStr, reschedule: !!reschedule, type: payload.type, equipe: payload.equipe, evenementId: editingEvent?.id })
      }).catch(err => console.error('Erreur notif événement:', err))
    }

    setShowAdd(false); setEditingEvent(null)
    setForm({ type: 'match', titre: '', date: '', heure: '15:00', lieu: '', domicile: true, rdv_heure: '14:00', rdv_lieu: '', match_type: 'championnat', commentaire: '', duree_min: '' })
    loadEvents()
  }

  function startEdit(ev) {
    setEditingEvent(ev)
    setForm({
      type: ev.type, titre: ev.titre,
      date: ev.date_heure?.split('T')[0] || '',
      heure: ev.date_heure?.split('T')[1]?.slice(0,5) || '15:00',
      lieu: ev.lieu || '', domicile: ev.domicile !== false,
      rdv_heure: ev.rdv_heure || '14:00', rdv_lieu: ev.rdv_lieu || '',
      equipe: ev.equipe || 'A', match_type: ev.match_type || 'championnat', commentaire: ev.commentaire || '',
      duree_min: ev.duree_min || ''
    })
    setShowAdd(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Tables qui référencent evenement_id — supprimées explicitement avant l'événement
  // lui-même, plutôt que de compter sur une contrainte ON DELETE CASCADE en base (pas
  // garantie sur toutes ces tables, certaines créées avant que cette convention soit
  // systématique). Sans ça, supprimer un événement passé qui a déjà des stats/présences
  // pouvait échouer avec une erreur de clé étrangère.
  const TABLES_LIEES_EVENEMENT = [
    'presences', 'rpe', 'rpe_coach', 'footbar', 'stats_match', 'stats_collectives',
    'rapports_match', 'convocations', 'notif_relances', 'forme_joueur', 'pronostics',
  ]

  async function deleteEvent(ev) {
    for (const table of TABLES_LIEES_EVENEMENT) {
      const { error } = await supabase.from(table).delete().eq('evenement_id', ev.id)
      // Une table sans aucune ligne pour cet événement n'est pas une erreur — mais une
      // vraie erreur réseau/permission sur l'une d'elles ne doit pas empêcher de tenter
      // les autres, ni de masquer le problème au coach.
      if (error) console.error(`Erreur suppression ${table}:`, error)
    }
    const { error } = await supabase.from('evenements').delete().eq('id', ev.id)
    if (error) {
      alert('Erreur lors de la suppression : ' + error.message)
      return
    }
    setDeleteConfirm(null); loadEvents()
  }

  function duplicateEvent(ev) {
    setEditingEvent(null)
    setForm({
      type: ev.type, titre: ev.titre,
      date: ev.date_heure?.split('T')[0] || '',
      heure: ev.date_heure?.split('T')[1]?.slice(0,5) || '15:00',
      lieu: ev.lieu || '', domicile: ev.domicile !== false,
      rdv_heure: ev.rdv_heure || '14:00', rdv_lieu: ev.rdv_lieu || '',
      // Pas de report du commentaire — spécifique au match d'origine (synthétique, RDV
      // sur place...), qui n'a aucune raison d'être valable pour le match dupliqué.
      equipe: ev.equipe || 'A', match_type: ev.match_type || 'championnat', commentaire: '',
      duree_min: ev.duree_min || ''
    })
    setShowAdd(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const monEquipe = isJoueur && equipe === equipeParDefaut(profile, true)
  const filtered = events.filter(e => (filterType === 'tous' || e.type === filterType)
    && (dansEquipe(e, equipe) || (monEquipe && mesConvocations.has(e.id))))
  // Un événement reste dans "À venir" jusqu'à la fin de sa journée (et non jusqu'à son heure
  // de début) : pendant et juste après un match, il faut pouvoir le retrouver tout de suite
  // pour saisir les stats, sans aller le chercher dans "Passés".
  const debutAujourdhui = new Date(); debutAujourdhui.setHours(0, 0, 0, 0)
  const enCoursOuAVenir = e => {
    const d = parseISO(e.date_heure)
    return isAfter(d, new Date()) || d >= debutAujourdhui
  }
  const upcoming = filtered.filter(enCoursOuAVenir)
  const past = filtered.filter(e => !enCoursOuAVenir(e)).reverse()

  // Événement passé affiché : celui choisi, sinon le plus récent de la liste filtrée.
  const selectedPastEventData = past.find(e => e.id === selectedPastEvent) || past[0]

  function formatEventLabel(ev) {
    if (!ev) return ''
    const dateStr = ev.date_heure ? format(parseISO(ev.date_heure), 'd MMM yyyy', { locale: fr }) : ''
    return `${ev.titre}${suffixeEquipe(ev)} — ${dateStr}`
  }

  return (
    <div style={{ padding: 12 }}>
      {queueCount > 0 && (
        <div style={{ background: 'var(--warning-bg)', color: 'var(--warning)', fontSize: 11, fontWeight: 600, padding: '6px 10px', borderRadius: 8, marginBottom: 10, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <WifiOff size={13} /> {queueCount} présence(s) en attente de synchronisation
        </div>
      )}
      {/* Modal suppression */}
      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 20, width: '100%', maxWidth: 340 }}>
            <p style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Supprimer cet événement ?</p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              <strong>{deleteConfirm.titre}</strong> sera définitivement supprimé.
              {new Date(deleteConfirm.date_heure) < new Date() && (
                <> Les présences, RPE, stats et convocations déjà enregistrées pour cet événement seront supprimées avec lui.</>
              )}
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setDeleteConfirm(null)} style={{ flex: 1, padding: 10, border: '0.5px solid var(--border)', borderRadius: 10, cursor: 'pointer', background: 'transparent', fontSize: 13 }}>Annuler</button>
              <button onClick={() => deleteEvent(deleteConfirm)} style={{ flex: 1, padding: 10, border: 'none', borderRadius: 10, cursor: 'pointer', background: 'var(--danger)', color: '#fff', fontSize: 13, fontWeight: 600 }}>Supprimer</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h1 style={{ fontSize: 18, fontWeight: 600 }}>Agenda</h1>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => navigate('/calendrier-visuel')} style={{ padding: '5px 10px', borderRadius: 8, border: '0.5px solid var(--border)', background: 'transparent', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
            <CalendarDays size={13} /> Vue mois
          </button>
          <button onClick={() => navigate('/calendrier-general')} style={{ padding: '5px 10px', borderRadius: 8, border: '0.5px solid var(--border)', background: 'transparent', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
            <CalendarRange size={13} /> Saison
          </button>
          {isCoach && <button onClick={() => setShowRecurring(!showRecurring)} style={{ padding: '5px 10px', borderRadius: 8, border: '0.5px solid var(--border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            <Repeat size={14} />
          </button>}
          {isCoach && <button onClick={() => { setEditingEvent(null); setShowAdd(!showAdd) }}
            style={{ padding: '5px 12px', borderRadius: 8, border: 'none', background: 'var(--primary)', color: '#fff', fontSize: 11, cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
            {showAdd && !editingEvent ? <X size={13} /> : <><Plus size={13} /> Ajouter</>}
          </button>}
        </div>
      </div>

      {/* Staff : RPE et Footbar du dernier événement, à relancer sans quitter l'Agenda */}
      {(isCoach || isAdjoint) && <SuiviRetoursCard compact />}

      {/* Équipe : les séances sont communes à tous */}
      <FiltreGroupe valeur={equipe} onChange={setEquipe} style={{ marginBottom: 8 }} />

      {/* Filtres type */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        {['tous','match','seance'].map(f => (
          <button key={f} onClick={() => setFilterType(f)} style={{
            padding: '5px 12px', borderRadius: 8, fontSize: 11, cursor: 'pointer',
            border: '0.5px solid var(--border)',
            background: filterType === f ? 'var(--primary-bg)' : 'transparent',
            color: filterType === f ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: filterType === f ? 600 : 400,
            display: 'flex', alignItems: 'center', gap: 5
          }}>
            {f === 'match' && <Swords size={12} />}
            {f === 'seance' && <Footprints size={12} />}
            {f === 'tous' ? 'Tous' : f === 'match' ? 'Matchs' : 'Séances'}
          </button>
        ))}
      </div>

      {/* Filtres période */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        {[['avenir', CalendarDays, 'À venir'],['passes', History, 'Passés']].map(([p, Icon, lbl]) => (
          <button key={p} onClick={() => setFilterPeriode(p)} style={{
            padding: '5px 12px', borderRadius: 8, fontSize: 11, cursor: 'pointer',
            border: `0.5px solid ${filterPeriode === p ? 'var(--primary)' : 'var(--border)'}`,
            background: filterPeriode === p ? 'var(--primary-bg)' : 'transparent',
            color: filterPeriode === p ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: filterPeriode === p ? 600 : 400,
            display: 'flex', alignItems: 'center', gap: 5
          }}><Icon size={12} /> {lbl} ({p === 'avenir' ? upcoming.length : past.length})</button>
        ))}
      </div>

      {/* Formulaire coach */}
      {showAdd && isCoach && (
        <Card>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
            {editingEvent ? <><Pencil size={14} /> Modifier l'événement</> : 'Nouvel événement'}
          </p>
          <Select label="Type" value={form.type} onChange={v => setForm(p => ({...p, type: v}))}
            options={[{value:'match',label:'Match'},{value:'seance',label:'Séance'}]} />
          <Input label="Adversaire / Intitulé" value={form.titre} onChange={v => setForm(p => ({...p, titre: v}))} placeholder="vs FC Nancy R" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <Input label="Date" type="date" value={form.date} onChange={v => setForm(p => ({...p, date: v}))} />
            <Input label="Heure" type="time" value={form.heure} onChange={v => setForm(p => ({...p, heure: v}))} />
          </div>
          <Input label="Lieu" value={form.lieu} onChange={v => setForm(p => ({...p, lieu: v}))} placeholder="Stade municipal..." />
          {form.type === 'seance' && (
            <Input label="Durée (min) — pour le calcul de la charge" type="number" value={form.duree_min}
              onChange={v => setForm(p => ({...p, duree_min: v}))} placeholder="90" />
          )}
          {form.type === 'match' && (
            <>
              <Select label="Domicile / Déplacement" value={form.domicile ? 'dom' : 'dep'}
                onChange={v => setForm(p => ({...p, domicile: v === 'dom'}))}
                options={[{value:'dom',label:'Domicile'},{value:'dep',label:'Déplacement'}]} />
              <Select label="Équipe" value={equipeForm} onChange={v => setForm(p => ({...p, equipe: v}))}
                options={GROUPES_SENIORS.map(g => ({ value: g, label: `Équipe ${g}` }))} />
              <Select label="Type de match" value={form.match_type || 'championnat'}
                onChange={v => setForm(p => ({...p, match_type: v}))}
                options={[
                  {value:'championnat',label:'Championnat'},
                  {value:'coupe',label:'Coupe'},
                  {value:'preparation',label:'Préparation'},
                ]} />
              <div style={{ background: 'var(--primary-bg)', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={12} /> Rendez-vous joueurs
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <Input label="Heure de RDV" type="time" value={form.rdv_heure} onChange={v => setForm(p => ({...p, rdv_heure: v}))} />
                  <Input label="Lieu de RDV" value={form.rdv_lieu} onChange={v => setForm(p => ({...p, rdv_lieu: v}))} placeholder="Vestiaires..." />
                </div>
              </div>
              {/* Commentaire libre, visible par tous sur la carte du match (staff et
                  joueurs), mais éditable uniquement ici par le coach. */}
              <Textarea label="Commentaire (visible par tous)" rows={2}
                value={form.commentaire} onChange={v => setForm(p => ({...p, commentaire: v}))}
                placeholder="Ex : match sur synthétique, RDV 14h sur place pour ceux qui viennent directement..." />
            </>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="primary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }} onClick={saveEvent} disabled={saving}>
              {saving ? '...' : editingEvent ? <><Save size={13} /> Modifier</> : <><Check size={13} /> Créer</>}
            </Button>
            {editingEvent && <Button onClick={() => { setEditingEvent(null); setShowAdd(false) }}>Annuler</Button>}
          </div>
        </Card>
      )}

      {showRecurring && isCoach && <RecurringModal onClose={() => setShowRecurring(false)} onSave={loadEvents} />}

      {loading ? <Spinner /> : (
        <>
          {/* À VENIR — liste ordonnée */}
          {filterPeriode === 'avenir' && (
            upcoming.length === 0 ? (
              <Card><p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>Aucun événement à venir.{isCoach && ' Clique sur "+ Ajouter".'}</p></Card>
            ) : (
              upcoming.map(ev => (
                <EventCard key={ev.id} ev={ev} isCoach={isCoach} isAdjoint={isAdjoint} isJoueur={isJoueur}
                  navigate={navigate} profile={profile}
                  onEdit={startEdit} onDelete={() => setDeleteConfirm(ev)} onDuplicate={duplicateEvent} />
              ))
            )
          )}

          {/* PASSÉS — menu déroulant */}
          {filterPeriode === 'passes' && (
            past.length === 0 ? (
              <Card><p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>Aucun événement passé.</p></Card>
            ) : (
              <>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Choisir un événement</label>
                  <select value={selectedPastEventData?.id || ''} onChange={e => setSelectedPastEvent(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', border: '0.5px solid var(--border)', borderRadius: 12, fontSize: 13, outline: 'none', boxSizing: 'border-box', background: 'var(--bg-card)' }}>
                    {past.map(ev => (
                      <option key={ev.id} value={ev.id}>{formatEventLabel(ev)}</option>
                    ))}
                  </select>
                </div>
                {selectedPastEventData && (
                  <EventCard ev={selectedPastEventData} isCoach={isCoach} isAdjoint={isAdjoint} isJoueur={isJoueur}
                    navigate={navigate} profile={profile}
                    onEdit={startEdit} onDelete={() => setDeleteConfirm(selectedPastEventData)} onDuplicate={duplicateEvent} past />
                )}
              </>
            )
          )}
        </>
      )}
    </div>
  )
}

function EventCard({ ev, isCoach, isAdjoint, isJoueur, navigate, past = false, profile, onEdit, onDelete, onDuplicate }) {
  const isStaff = isCoach || isAdjoint
  const [presenceCount, setPresenceCount] = useState(null)
  const [convoque, setConvoque] = useState(null)
  // Pour un joueur, la liste nominative n'est chargée/affichée qu'à la demande (bouton
  // "Voir les présences"), pas automatiquement à l'ouverture de l'agenda — pour le
  // staff en revanche le résumé reste visible d'emblée, comme avant.
  const [showPresences, setShowPresences] = useState(false)
  const [showConvoques, setShowConvoques] = useState(false)
  const [listeConvoques, setListeConvoques] = useState(null)
  const [score, setScore] = useState(null)
  // Direct, compo/causerie publiées ou suivi à tenir (cf. MatchLivePage) : bouton vers la page match.
  const [live, setLive] = useState(null)
  const enDirect = !!live?.statut && live.statut !== 'termine'
  const date = parseISO(ev.date_heure)
  const dateStr = format(date, "EEE d MMM · HH'h'mm", { locale: fr })

  useEffect(() => {
    if (isStaff) loadPresenceCount()
    if (isJoueur && profile?.id) checkConvocation()
    // Le score est public une fois saisi — visible par tous, pas seulement le staff,
    // pour que la liste de l'agenda serve aussi de suivi rapide des résultats.
    if (ev.type === 'match') { loadScore(); loadLive() }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fonctions de chargement relues à chaque rendu
  }, [ev.id, ev.type, isStaff, isJoueur, profile?.id])

  async function loadLive() {
    const etats = await etatsMatchs(isJoueur ? profile?.id : null, ev.id)
    setLive(etats.get(ev.id) || null)
  }

  async function loadScore() {
    const { data } = await supabase.from('stats_collectives').select('buts_marques, buts_encaisses, tab_marques, tab_encaisses').eq('evenement_id', ev.id).maybeSingle()
    if (data && data.buts_marques !== null && data.buts_encaisses !== null) setScore(data)
  }

  function toggleShowPresences() {
    if (!showPresences && presenceCount === null) loadPresenceCount()
    setShowPresences(p => !p)
  }

  // Les joueurs peuvent aussi voir qui est présent/absent (pas seulement le staff) —
  // le join sur joueurs(nom,prenom) sert à leur afficher les noms, pas juste le compte.
  async function loadPresenceCount() {
    const { data: brut } = await supabase.from('presences').select('statut, joueur_id').eq('evenement_id', ev.id)
    const data = brut ? await avecJoueurs(brut) : brut
    if (data) setPresenceCount({
      present: data.filter(p => p.statut === 'present').length,
      absent: data.filter(p => p.statut === 'absent').length,
      blesse: data.filter(p => p.statut === 'blesse').length,
      exterieur: data.filter(p => p.statut === 'exterieur').length,
      total: data.length,
      detail: data
    })
  }

  async function checkConvocation() {
    if (ev.type !== 'match') { setConvoque(null); return }
    const { data } = await supabase.from('convocations').select('convoque')
      .eq('evenement_id', ev.id).eq('joueur_id', profile.id).maybeSingle()
    // null = le coach n'a pas encore fait sa sélection (à distinguer de "non retenu")
    setConvoque(data ? data.convoque : null)
  }

  // Un joueur non retenu voyait juste son propre badge "Non convoqué", sans pouvoir
  // vérifier la liste des retenus — ce bouton lui montre qui l'est, comme le staff le
  // voit sur la page Convocations, pour qu'il comprenne sans avoir à demander.
  function toggleShowConvoques() {
    if (!showConvoques && listeConvoques === null) loadConvoques()
    setShowConvoques(p => !p)
  }
  async function loadConvoques() {
    const { data: brut } = await supabase.from('convocations').select('joueur_id')
      .eq('evenement_id', ev.id).eq('convoque', true)
    const data = await avecJoueurs(brut || [])
    setListeConvoques((data || [])
      .filter(c => c.joueurs)
      .sort((a, b) => (a.joueurs?.nom || '').localeCompare(b.joueurs?.nom || '')))
  }

  // Liseré coloré à gauche pour distinguer les cartes d'un coup d'œil dans la liste
  // (même couleur que le badge type, au lieu d'un simple bloc blanc uniforme).
  const typeColor = ev.type === 'match' ? 'var(--primary)' : 'var(--success)'

  return (
    <Card style={{ opacity: past ? 0.85 : 1, marginBottom: 10, borderLeft: `3px solid ${typeColor}` }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, flexWrap: 'wrap' }}>
          <Badge type={ev.type}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              {ev.type === 'match' ? <Swords size={10} /> : <Footprints size={10} />} {ev.type === 'match' ? 'Match' : 'Séance'}
            </span>
          </Badge>
          {/* Championnat/coupe/préparation — saisi à la création du match mais jusqu'ici
              jamais affiché nulle part sur la fiche/carte de l'événement. */}
          {ev.type === 'match' && ev.match_type && MATCH_TYPE_LABELS[ev.match_type] && (
            <span style={{
              fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
              background: CAT_COLORS[MATCH_TYPE_LABELS[ev.match_type].cat].bg,
              color: CAT_COLORS[MATCH_TYPE_LABELS[ev.match_type].cat].color,
            }}>{MATCH_TYPE_LABELS[ev.match_type].label}</span>
          )}
          <span style={{ fontSize: 13, fontWeight: 600 }}>{ev.titre}{suffixeEquipe(ev)}</span>
          {/* Score — visible dès qu'il a été saisi dans Stats collectives, pour retrouver
              d'un coup d'œil dans l'agenda la série de résultats en s'enchaînant. */}
          {score && (() => {
            const dom = ev.domicile !== false
            const scoreNous = dom ? score.buts_marques : score.buts_encaisses
            const scoreAdv = dom ? score.buts_encaisses : score.buts_marques
            const resultat = score.buts_marques > score.buts_encaisses ? 'V' : score.buts_marques < score.buts_encaisses ? 'D' : 'N'
            const resultatColor = { V: 'var(--success)', N: 'var(--warning)', D: 'var(--danger)' }[resultat]
            const resultatBg = { V: 'var(--success-bg)', N: 'var(--warning-bg)', D: 'var(--danger-bg)' }[resultat]
            return (
              <span style={{
                fontSize: 12, fontWeight: 700, padding: '2px 9px', borderRadius: 20,
                background: resultatBg, color: resultatColor,
                display: 'inline-flex', alignItems: 'center', gap: 5
              }}>
                <Circle size={7} fill={resultatColor} color={resultatColor} />
                {dom ? `${scoreNous} - ${scoreAdv}` : `${scoreAdv} - ${scoreNous}`}
                {(() => {
                  const tab = resumeTab(score)
                  if (!tab) return null
                  return <span style={{ fontWeight: 600, color: tab.qualifie ? 'var(--success)' : 'var(--danger)' }}>
                    · TAB {dom ? `${tab.marques}-${tab.encaisses}` : `${tab.encaisses}-${tab.marques}`}
                  </span>
                })()}
              </span>
            )
          })()}
          {/* Badge convocation joueur */}
          {isJoueur && ev.type === 'match' && convoque !== null && (
            <span style={{
              fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
              background: convoque ? 'var(--primary-bg)' : 'var(--bg-secondary)',
              color: convoque ? 'var(--primary)' : 'var(--text-muted)',
              display: 'inline-flex', alignItems: 'center', gap: 4
            }}>
              {convoque ? <Send size={10} /> : <Hourglass size={10} />} {convoque ? 'Convoqué' : 'Non convoqué'}
            </span>
          )}
        </div>
        {isCoach && (
          <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
            <button onClick={() => onEdit(ev)} style={{ border: 'none', background: 'rgba(24,95,165,.1)', borderRadius: 6, padding: '4px 7px', cursor: 'pointer', display: 'flex' }}><Pencil size={12} color={'var(--primary)'} /></button>
            <button onClick={() => onDelete(ev)} style={{ border: 'none', background: 'var(--danger-bg)', borderRadius: 6, padding: '4px 7px', cursor: 'pointer', display: 'flex' }}><Trash2 size={12} color={'var(--danger)'} /></button>
          </div>
        )}
      </div>

      <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
        <CalendarDays size={11} color={'var(--primary)'} /> {dateStr}{ev.type === 'match' ? (ev.domicile ? ' · Domicile' : ' · Déplacement') : ''}
      </p>
      {ev.lieu && <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><MapPin size={11} color={CAT_COLORS.violet.color} /> {ev.lieu}</p>}
      {ev.type === 'match' && ev.rdv_heure && (
        <p style={{ fontSize: 11, color: 'var(--primary)', marginBottom: 8, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4 }}>
          <Clock size={11} /> RDV {ev.rdv_heure}{ev.rdv_lieu ? ` · ${ev.rdv_lieu}` : ''}
        </p>
      )}
      {/* Commentaire libre du coach (terrain synthétique, RDV pour ceux qui viennent
          directement...) — visible par tout le monde, éditable uniquement par le coach
          via le formulaire de modification de l'événement. */}
      {ev.type === 'match' && ev.commentaire && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, marginBottom: 8, padding: '6px 9px', background: 'var(--warning-bg)', borderRadius: 8 }}>
          <Info size={12} color={'var(--warning)'} style={{ flexShrink: 0, marginTop: 1 }} />
          <p style={{ fontSize: 11, color: 'var(--warning)' }}>{ev.commentaire}</p>
        </div>
      )}

      {/* Côté joueur, le résumé n'est pas affiché d'office : un bouton "Voir les
          présences" le charge et l'affiche à la demande, pour ne pas surcharger
          l'agenda par défaut. Le staff continue à le voir automatiquement. */}
      {isJoueur && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <button onClick={toggleShowPresences} style={{
            border: 'none', background: 'var(--bg-secondary)', borderRadius: 8, padding: '5px 10px',
            fontSize: 11, color: 'var(--text-secondary)', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: 5
          }}>
            {showPresences ? <EyeOff size={12} /> : <Eye size={12} />} {showPresences ? 'Masquer les présences' : 'Voir les présences'}
          </button>
          {/* Uniquement une fois que le coach a fait sa sélection (convoque !== null) —
              sinon la liste serait vide et prêterait à confusion. */}
          {ev.type === 'match' && convoque !== null && (
            <button onClick={toggleShowConvoques} style={{
              border: 'none', background: 'var(--bg-secondary)', borderRadius: 8, padding: '5px 10px',
              fontSize: 11, color: 'var(--text-secondary)', cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 5
            }}>
              {showConvoques ? <EyeOff size={12} /> : <Eye size={12} />} {showConvoques ? 'Masquer les convoqués' : 'Voir les convoqués'}
            </button>
          )}
        </div>
      )}

      {isJoueur && showConvoques && (
        <div style={{ marginBottom: 8, padding: '6px 10px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
          {listeConvoques === null ? (
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Chargement...</p>
          ) : listeConvoques.length === 0 ? (
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Aucun joueur convoqué pour l'instant.</p>
          ) : (
            <>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>{listeConvoques.length} convoqué(s)</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {listeConvoques.map((c, i) => (
                  <span key={i} style={{ fontSize: 10, padding: '2px 7px', borderRadius: 12, background: 'var(--primary-bg)', color: 'var(--primary)' }}>
                    {c.joueurs?.prenom} {c.joueurs?.nom}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Résumé présences — compte visible au staff comme aux joueurs, détail nominatif
          (qui est présent/absent) réservé aux joueurs : le staff a déjà cette info en
          détail via la page Présences dédiée, pas besoin de dupliquer ici. */}
      {((isStaff && presenceCount !== null) || (isJoueur && showPresences && presenceCount !== null)) && (
        <div style={{ marginBottom: 8, padding: '6px 10px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={11} /> {presenceCount.present}</span>
            {presenceCount.exterieur > 0 && <span style={{ fontSize: 11, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 3 }}><RefreshCw size={11} /> {presenceCount.exterieur}</span>}
            <span style={{ fontSize: 11, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 3 }}><XCircle size={11} /> {presenceCount.absent}</span>
            <span style={{ fontSize: 11, color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: 3 }}><Bandage size={11} /> {presenceCount.blesse}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>· {presenceCount.total} réponse(s)</span>
          </div>
          {isJoueur && presenceCount.detail.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
              {presenceCount.detail
                .filter(p => p.statut !== 'inconnu')
                .sort((a, b) => (a.joueurs?.nom || '').localeCompare(b.joueurs?.nom || ''))
                .map((p, i) => {
                  const style = {
                    present:   { bg: 'var(--success-bg)', color: 'var(--success)' },
                    exterieur: { bg: 'var(--primary-bg)', color: 'var(--primary)' },
                    absent:    { bg: 'var(--danger-bg)',  color: 'var(--danger)' },
                    blesse:    { bg: 'var(--warning-bg)', color: 'var(--warning)' },
                  }[p.statut] || { bg: 'var(--bg-card)', color: 'var(--text-muted)' }
                  return (
                    <span key={i} style={{ fontSize: 10, padding: '2px 7px', borderRadius: 12, background: style.bg, color: style.color }}>
                      {p.joueurs?.prenom} {p.joueurs?.nom}
                    </span>
                  )
                })}
            </div>
          )}
        </div>
      )}

      {/* Boutons STAFF (coach + adjoint/préparateur/gardien) — icône colorée par
          catégorie pour les distinguer d'un coup d'œil, au lieu d'une rangée de
          pilules grises identiques. */}
      {libelleMatch(live) && (
        <button onClick={() => navigate(`/match-live/${ev.id}`)} style={{
          width: '100%', marginTop: 8, padding: '9px 10px', borderRadius: 10, border: 'none', cursor: 'pointer',
          background: enDirect ? 'var(--danger-bg)' : 'var(--primary-bg)',
          color: enDirect ? 'var(--danger)' : 'var(--primary)',
          fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
        }}>
          {enDirect && <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--danger)', display: 'inline-block' }} />}
          {libelleMatch(live)}
        </button>
      )}
      {isStaff && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {ev.type === 'match' && (
            <button onClick={() => navigate(`/match/${ev.id}`)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: 'none', background: 'var(--primary)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <ClipboardList size={13} /> Feuille de match
            </button>
          )}
          {isStaff && ev.type === 'match' && <Button size="sm" onClick={() => navigate(`/convocations/${ev.id}`)}><Send size={11} color={CAT_COLORS.blue.color} style={{ marginRight: 4, verticalAlign: -2 }} />Convocations</Button>}
          <Button size="sm" onClick={() => navigate(`/presences/${ev.id}`)}><CheckCircle2 size={11} color={'var(--success)'} style={{ marginRight: 4, verticalAlign: -2 }} />Présences</Button>
          {/* Match : stats, RPE et Footbar s'ouvrent depuis la Feuille de match. */}
          {ev.type !== 'match' && <Button size="sm" onClick={() => navigate(`/rpe?event=${ev.id}`)}><Heart size={11} color={CAT_COLORS.rose.color} style={{ marginRight: 4, verticalAlign: -2 }} />RPE</Button>}
          {ev.type !== 'match' && <Button size="sm" onClick={() => navigate(`/footbar?event=${ev.id}`)}><Radio size={11} color={CAT_COLORS.orange.color} style={{ marginRight: 4, verticalAlign: -2 }} />Footbar</Button>}
          {isCoach && <Button size="sm" onClick={() => onDuplicate(ev)}><Copy size={11} color={CAT_COLORS.slate.color} style={{ marginRight: 4, verticalAlign: -2 }} />Dupliquer</Button>}
        </div>
      )}

      {/* Actions JOUEUR */}
      {isJoueur && <JoueurEventActions ev={ev} navigate={navigate} profile={profile} convoque={convoque} />}
    </Card>
  )
}

function JoueurEventActions({ ev, navigate, profile, convoque }) {
  const [statut, setStatut] = useState(null)
  const [motif, setMotif] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [wasQueued, setWasQueued] = useState(false)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  useEffect(() => { if (profile?.id) loadStatut() }, [ev.id, profile?.id])

  async function loadStatut() {
    setLoading(true)
    const { data } = await supabase.from('presences').select('statut, motif')
      .eq('evenement_id', ev.id).eq('joueur_id', profile?.id).maybeSingle()
    setStatut(data?.statut || null)
    setMotif(data?.motif || '')
    setLoading(false)
  }

  async function handleStatut(newStatut) {
    if (!profile?.id) return
    setSaving(true)
    setWasQueued(false)
    const newMotif = newStatut === 'absent' ? motif : ''
    let result
    try {
      result = await savePresenceOrQueue(ev.id, profile.id, newStatut, newMotif)
    } catch (err) {
      setSaving(false)
      alert('Erreur lors de la mise à jour de ta présence : ' + err.message)
      return
    }
    setStatut(newStatut)
    setMotif(newMotif)
    setWasQueued(result.queued)
    // Hors-ligne : pas la peine d'appeler l'API, elle échouerait de toute façon — le
    // coach sera notifié dès que la présence sera synchronisée normalement.
    if (!result.queued) {
      try {
        await fetch('/api/notif-presence-resume', {
          method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({ eventId: ev.id })
        })
      } catch (err) { console.error(err) }
    }
    setSaving(false)
    if (result.queued) setTimeout(() => setWasQueued(false), 4000)
  }

  // Édition du motif seule (pas un changement de statut) : ne redéclenche pas la
  // notification push au coach à chaque fois que le joueur retouche le texte — il a
  // déjà été notifié de l'absence elle-même via handleStatut('absent').
  async function saveMotifOnly() {
    if (!profile?.id || statut !== 'absent') return
    try {
      await savePresenceOrQueue(ev.id, profile.id, 'absent', motif)
    } catch (err) {
      console.error('Erreur enregistrement motif:', err)
    }
  }

  const isMatch = ev.type === 'match'

  // Statuts selon le type d'événement — le code couleur reste la source d'info
  // principale (vert/bleu/rouge/orange), l'icône vient en renfort visuel.
  const STATUTS_SEANCE = [
    { key: 'present',   label: 'Présent',   icon: CheckCircle2, bg: 'var(--success-bg)', color: 'var(--success)', border: 'var(--success)' },
    { key: 'exterieur', label: 'Extérieur', icon: RefreshCw,    bg: 'var(--primary-bg)', color: 'var(--primary)', border: 'var(--primary)' },
    { key: 'absent',    label: 'Absent',    icon: XCircle,      bg: 'var(--danger-bg)',  color: 'var(--danger)',  border: 'var(--danger)' },
    { key: 'blesse',    label: 'Blessé',    icon: Bandage,      bg: 'var(--warning-bg)', color: 'var(--warning)',     border: 'var(--warning)' },
  ]
  const STATUTS_MATCH = [
    { key: 'present', label: 'Présent', icon: CheckCircle2, bg: 'var(--success-bg)', color: 'var(--success)', border: 'var(--success)' },
    { key: 'absent',  label: 'Absent',  icon: XCircle,      bg: 'var(--danger-bg)',  color: 'var(--danger)',  border: 'var(--danger)' },
    { key: 'blesse',  label: 'Blessé',  icon: Bandage,      bg: 'var(--warning-bg)', color: 'var(--warning)',     border: 'var(--warning)' },
  ]

  const STATUTS = isMatch ? STATUTS_MATCH : STATUTS_SEANCE

  // Sur un match, seuls les joueurs convoqués remplissent RPE/Footbar — la disponibilité
  // déclarée avant sélection ne suffit pas.
  const peutRemplir = (statut === 'present' || statut === 'exterieur') && (!isMatch || convoque === true)
  const estEmpêche = statut === 'absent' || statut === 'blesse'
  // Match pas encore décidé par le coach, ou joueur non retenu
  const enAttenteSelection = isMatch && convoque !== true

  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: '0.5px solid var(--bg-secondary)' }}>
      <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
        {isMatch ? (convoque === true ? 'Ma présence au match :' : 'Ma disponibilité pour ce match :') : 'Ma présence à l\'entraînement :'}
      </p>

      {wasQueued && (
        <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '6px 10px', marginBottom: 8, fontSize: 11, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          <WifiOff size={12} /> Pas de réseau — sera synchronisé automatiquement
        </div>
      )}

      {loading ? <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Chargement...</p> : (
        <div style={{ display: 'flex', gap: 5, marginBottom: 10, flexWrap: isMatch ? 'nowrap' : 'wrap' }}>
          {STATUTS.map(s => (
            <button key={s.key} onClick={() => handleStatut(s.key)} disabled={saving} style={{
              flex: 1, padding: '7px 4px', borderRadius: 8, fontSize: isMatch ? 10 : 11,
              border: `1.5px solid ${statut === s.key ? s.border : 'var(--border)'}`,
              background: statut === s.key ? s.bg : 'transparent',
              color: statut === s.key ? s.color : 'var(--text-muted)',
              fontWeight: statut === s.key ? 600 : 400,
              cursor: saving ? 'not-allowed' : 'pointer', transition: 'all .15s',
              whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4
            }}><s.icon size={isMatch ? 11 : 12} /> {s.label}</button>
          ))}
        </div>
      )}

      {/* Extérieur info */}
      {statut === 'exterieur' && (
        <div style={{ background: 'var(--primary-bg)', borderRadius: 8, padding: '6px 10px', marginBottom: 8, fontSize: 11, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 5 }}>
          <RefreshCw size={12} /> Entraînement extérieur — RPE et Footbar disponibles
        </div>
      )}

      {/* Bloqué si absent/blessé */}
      {estEmpêche && (
        <div style={{ background: statut === 'blesse' ? 'var(--warning-bg)' : 'var(--danger-bg)', borderRadius: 8, padding: '7px 10px', fontSize: 11,
          color: statut === 'blesse' ? 'var(--warning)' : 'var(--danger)', display: 'flex', alignItems: 'center', gap: 5 }}>
          {statut === 'blesse' ? <><Bandage size={12} /> Tu es blessé — pas de RPE ni Footbar requis.</> : <><XCircle size={12} /> Tu es absent — pas de RPE ni Footbar requis.</>}
        </div>
      )}

      {/* Motif optionnel de l'absence, à destination du coach */}
      {statut === 'absent' && (
        <input value={motif} onChange={e => setMotif(e.target.value)}
          onBlur={saveMotifOnly}
          placeholder="Motif (optionnel)..."
          style={{ width: '100%', marginTop: 6, padding: '6px 10px', border: '0.5px solid var(--border)', borderRadius: 8, fontSize: 11, outline: 'none', boxSizing: 'border-box', background: 'var(--bg-card)', color: 'var(--text-primary)' }} />
      )}

      {/* Disponible mais pas encore convoqué/retenu par le coach */}
      {!estEmpêche && enAttenteSelection && (statut === 'present' || statut === 'exterieur') && (
        <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: '7px 10px', fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
          <Hourglass size={12} /> En attente de la sélection du coach — RPE et Footbar débloqués si tu es convoqué.
        </div>
      )}

      {/* Bouton RPE + Footbar si présent/extérieur et (séance, ou match + convoqué) */}
      {peutRemplir && (
        <button onClick={() => navigate('/mon-suivi')}
          style={{ width: '100%', padding: '7px 4px', borderRadius: 8, fontSize: 11, border: '0.5px solid var(--border)', background: 'transparent', cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Heart size={12} color={CAT_COLORS.rose.color} /> RPE / <Radio size={12} color={CAT_COLORS.orange.color} /> Footbar
        </button>
      )}

      {/* Statut de forme avant la séance/le match (uniquement si éligible RPE/Footbar) */}
      {peutRemplir && (
        <FormeWidget evenementId={ev.id} joueurId={profile?.id} />
      )}

      {/* Pas encore répondu */}
      {!statut && !loading && (
        <p style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'center', marginTop: 4 }}>
          {isMatch ? 'Indique ta disponibilité pour ce match' : 'Indique ta présence pour accéder au RPE et Footbar'}
        </p>
      )}
    </div>
  )
}

function FormeWidget({ evenementId, joueurId }) {
  const [forme, setForme] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase.from('forme_joueur').select('forme')
      .eq('evenement_id', evenementId).eq('joueur_id', joueurId).maybeSingle()
      .then(({ data }) => { if (data) setForme(data.forme) })
  }, [evenementId, joueurId])

  async function saveForme(val) {
    setSaving(true)
    const ancienneForme = forme
    setForme(val)
    const { data: existing } = await supabase.from('forme_joueur').select('id')
      .eq('evenement_id', evenementId).eq('joueur_id', joueurId).maybeSingle()
    const { error } = existing?.id
      ? await supabase.from('forme_joueur').update({ forme: val }).eq('id', existing.id)
      : await supabase.from('forme_joueur').insert({ evenement_id: evenementId, joueur_id: joueurId, forme: val })
    setSaving(false)
    if (error) {
      setForme(ancienneForme)
      alert('Erreur lors de l\'enregistrement : ' + error.message)
    }
  }

  return (
    <div style={{ marginTop: 8, padding: '8px 10px', background: 'var(--bg-secondary)', borderRadius: 10 }}>
      <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>Comment tu te sens aujourd'hui ?</p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        {[['var(--success)', 'bien', 'Bien'], ['var(--warning)', 'moyen', 'Moyen'], ['var(--danger)', 'fatigue', 'Fatigué']].map(([dotColor, val, label]) => (
          <button key={val} onClick={() => saveForme(val)} disabled={saving} style={{
            flex: 1, padding: '6px 4px', borderRadius: 8, cursor: 'pointer', textAlign: 'center',
            border: `1.5px solid ${forme === val ? 'var(--primary)' : 'var(--border)'}`,
            background: forme === val ? 'var(--primary-bg)' : 'transparent',
            fontSize: 11, fontWeight: forme === val ? 600 : 400,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5
          }}>
            <Circle size={9} fill={dotColor} color={dotColor} /> {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function RecurringModal({ onClose, onSave }) {
  const [form, setForm] = useState({ titre: 'Entraînement', jour: '2', heure: '19:30', lieu: '', dateDebut: '', dateFin: '', duree_min: '' })
  const JOURS = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi']
  const [saving, setSaving] = useState(false)
  const iStyle = { width: '100%', padding: '8px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 13, outline: 'none', boxSizing: 'border-box' }

  async function handleSave() {
    if (!form.titre || !form.dateDebut || !form.dateFin) return
    setSaving(true)
    const start = new Date(form.dateDebut), end = new Date(form.dateFin)
    const jourNum = parseInt(form.jour), seances = []
    const current = new Date(start)
    while (current.getDay() !== jourNum) current.setDate(current.getDate() + 1)
    while (current <= end) {
      seances.push({ type: 'seance', titre: form.titre, date_heure: `${current.toISOString().split('T')[0]}T${form.heure}:00`, lieu: form.lieu, domicile: true, duree_min: parseInt(form.duree_min) > 0 ? parseInt(form.duree_min) : null })
      current.setDate(current.getDate() + 7)
    }
    const { error } = await supabase.from('evenements').insert(seances)
    setSaving(false)
    if (error) {
      alert('Erreur lors de la création des séances : ' + error.message)
      return
    }
    // Une seule notification récapitulative plutôt qu'une par séance créée (qui
    // spammerait pour un cycle de plusieurs mois d'entraînements récurrents).
    fetch('/api/notif-evenement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({
        titre: form.titre,
        dateStr: `${seances.length} séances, tous les ${JOURS[jourNum].toLowerCase()} à ${form.heure}`
      })
    }).catch(err => console.error('Erreur notif événement:', err))
    alert(`${seances.length} séances créées !`)
    onSave(); onClose()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 200, display: 'flex', alignItems: 'flex-end' }}>
      <div style={{ background: 'var(--bg-card)', borderRadius: '20px 20px 0 0', padding: 20, width: '100%', maxWidth: 'var(--app-max-width)', margin: '0 auto' }}>
        <p style={{ fontSize: 15, fontWeight: 700, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Repeat size={15} color={'var(--primary)'} /> Séances récurrentes
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div style={{ gridColumn: '1/-1' }}><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Intitulé</label><input value={form.titre} onChange={e => setForm(p => ({...p, titre: e.target.value}))} style={iStyle} /></div>
          <div><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Jour</label><select value={form.jour} onChange={e => setForm(p => ({...p, jour: e.target.value}))} style={iStyle}>{JOURS.map((j,i) => <option key={i} value={i}>{j}</option>)}</select></div>
          <div><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Heure</label><input type="time" value={form.heure} onChange={e => setForm(p => ({...p, heure: e.target.value}))} style={iStyle} /></div>
          <div><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Date début</label><input type="date" value={form.dateDebut} onChange={e => setForm(p => ({...p, dateDebut: e.target.value}))} style={iStyle} /></div>
          <div><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Date fin</label><input type="date" value={form.dateFin} onChange={e => setForm(p => ({...p, dateFin: e.target.value}))} style={iStyle} /></div>
          <div style={{ gridColumn: '1/-1' }}><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Lieu</label><input value={form.lieu} onChange={e => setForm(p => ({...p, lieu: e.target.value}))} placeholder="Terrain 1" style={iStyle} /></div>
          <div style={{ gridColumn: '1/-1' }}><label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>Durée (min)</label><input type="number" value={form.duree_min} onChange={e => setForm(p => ({...p, duree_min: e.target.value}))} placeholder="90" style={iStyle} /></div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button onClick={handleSave} disabled={saving} style={{ flex: 1, padding: 12, background: 'var(--gradient)', color: '#fff', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            {saving ? 'Création...' : 'Créer toutes les séances'}
          </button>
          <button onClick={onClose} style={{ padding: '12px 16px', background: 'var(--bg-secondary)', border: 'none', borderRadius: 10, cursor: 'pointer' }}>Annuler</button>
        </div>
      </div>
    </div>
  )
}
