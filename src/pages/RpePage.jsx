import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { supabase, authHeaders } from '../lib/supabase'
import { Card, PageHeader, Badge, Button, Select, Textarea, BarChart, Spinner, AlertCard } from '../components/UI'
import { GROUPES_SEANCE, groupeSurEvenement, suffixeEquipe } from '../lib/groupes'
import FiltreGroupe from '../components/FiltreGroupe'
import { THEME } from '../theme'
import { BarChart3, Users, Hourglass, AlertTriangle, CheckCircle2, MessageSquare, Bell, ClipboardCheck, Save } from 'lucide-react'

const RPE_ITEMS_SEANCE = [
  { key: 'difficulte',        label: 'Difficulté ressentie' },
  { key: 'fatigue',           label: 'Fatigue ressentie' },
  { key: 'implication',       label: 'Implication' },
  { key: 'motivation',        label: 'Motivation' },
  { key: 'perf_individuelle', label: 'Perf. individuelle' },
  { key: 'perf_collective',   label: 'Perf. collective' },
]
const RPE_ITEMS_MATCH = [
  { key: 'perf_individuelle', label: 'Perf. individuelle' },
  { key: 'perf_collective',   label: 'Perf. collective' },
  { key: 'motivation',        label: 'Motivation' },
  { key: 'implication',       label: 'Implication' },
  { key: 'fatigue',           label: 'Fatigue ressentie' },
]

// "Perçu par le coach" — recentré sur ce qu'un coach peut réellement observer de
// l'extérieur (contrairement à fatigue/implication/motivation, qui sont des ressentis
// internes déjà couverts par le RPE auto-déclaré du joueur). Mêmes 4 items pour une
// séance ou un match.
const RPE_COACH_ITEMS = [
  { key: 'perf_individuelle', label: 'Performance individuelle' },
  { key: 'investissement',    label: 'Investissement / intensité observée' },
  { key: 'consignes',         label: 'Respect des consignes' },
  { key: 'qualite_technique', label: 'Qualité technique' },
]

const RPE_COLORS = ['#3B6D11','#639922','#97C459','#BA7517','#D85A30','#A32D2D']

function rpeColor(v) {
  if (v >= 5) return '#A32D2D'
  if (v >= 4) return '#D85A30'
  if (v >= 3) return '#BA7517'
  if (v >= 2) return '#97C459'
  return '#3B6D11'
}

export default function RpePage() {
  const [searchParams] = useSearchParams()
  const eventIdParam = searchParams.get('event')

  const [activeTab, setActiveTab] = useState('bilan')
  const [events, setEvents] = useState([])
  const [selectedEvent, setSelectedEvent] = useState(eventIdParam || '')
  const [rpeBrut, setRpeData] = useState([])
  const [joueurs, setJoueurs] = useState([])
  const [convoqueIds, setConvoqueIds] = useState(null)
  const [absentIds, setAbsentIds] = useState(new Set())
  const [presentIds, setPresentIds] = useState(new Set())
  const [groupesSeance, setGroupesSeance] = useState({})
  const [groupe, setGroupe] = useState('tous')
  const [loading, setLoading] = useState(true)
  const [relanceState, setRelanceState] = useState(null)
  const [rpeCoachData, setRpeCoachData] = useState([])
  const [selectedJoueurCoach, setSelectedJoueurCoach] = useState('')
  const [formCoach, setFormCoach] = useState({})
  const [savingCoach, setSavingCoach] = useState(false)
  const [savedCoach, setSavedCoach] = useState(false)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  useEffect(() => { loadEvents(); loadJoueurs() }, [])
  useEffect(() => {
    if (selectedEvent) { loadRpe(); loadConvocations(); loadPresences(); loadRpeCoach() }
    // Changer d'événement doit vider la sélection joueur de l'onglet RPE Coach — sinon
    // le formulaire affichait encore les notes du joueur sélectionné sur l'événement
    // précédent, en les faisant passer pour celles du nouvel événement.
    setSelectedJoueurCoach('')
    setFormCoach({})
  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  }, [selectedEvent])

  async function loadEvents() {
    // Pas de limite arbitraire — une saison ne dépasse jamais quelques centaines
    // d'événements (cf. MonSuiviPage.jsx), sinon les événements les plus anciens
    // (ex: matchs de préparation de juillet/août) disparaissaient du menu dès que
    // plus de 20 événements plus récents/futurs existaient. Ordre chronologique
    // (du plus ancien au plus récent) pour un menu déroulant lisible.
    const { data } = await supabase.from('evenements').select('*').order('date_heure', { ascending: true })
    setEvents(data || [])
    if (!selectedEvent && data?.length) {
      // Par défaut : l'événement passé le plus récent (le plus utile à renseigner),
      // sinon le plus proche à venir s'il n'y a encore aucun événement passé.
      const now = new Date()
      const passes = data.filter(e => new Date(e.date_heure) <= now)
      setSelectedEvent((passes[passes.length - 1] || data[0]).id)
    }
    setLoading(false)
  }

  async function loadJoueurs() {
    const { data } = await supabase.from('joueurs').select('id,nom,prenom,poste,groupe').eq('archive', false).order('nom')
    setJoueurs(data || [])
  }

  async function loadRpe() {
    const { data } = await supabase.from('rpe').select('*, joueurs(nom,prenom,poste,groupe)').eq('evenement_id', selectedEvent)
    setRpeData(data || [])
  }

  async function loadRpeCoach() {
    const { data } = await supabase.from('rpe_coach').select('*, joueurs(nom,prenom,poste)').eq('evenement_id', selectedEvent)
    setRpeCoachData(data || [])
  }

  // Sélectionne un joueur dans l'onglet "RPE Coach" — précharge sa saisie existante
  // pour cet événement s'il y en a déjà une, sinon repart d'un formulaire vide.
  function selectJoueurCoach(joueurId) {
    setSelectedJoueurCoach(joueurId)
    const existing = rpeCoachData.find(r => r.joueur_id === joueurId)
    setFormCoach(existing
      ? Object.fromEntries(RPE_COACH_ITEMS.map(i => [i.key, existing[i.key]]))
      : {})
  }

  async function saveRpeCoach() {
    if (!selectedJoueurCoach) return
    setSavingCoach(true)
    const payload = {
      evenement_id: selectedEvent,
      joueur_id: selectedJoueurCoach,
      ...Object.fromEntries(RPE_COACH_ITEMS.map(i => [i.key, formCoach[i.key] ?? null]))
    }
    const { error } = await supabase.from('rpe_coach').upsert(payload, { onConflict: 'evenement_id,joueur_id' })
    setSavingCoach(false)
    if (error) { alert('Erreur lors de l\'enregistrement : ' + error.message); return }

    // La Note (/10) de stats_match — jusqu'ici tapée à la main dans Stats match —
    // devient calculée depuis le RPE Coach : moyenne des 4 items (x2 pour rester sur la
    // même échelle /10 qu'avant, pour ne rien casser des radars/comparatifs/badges qui
    // en dépendent déjà). Upsert ciblé sur la seule colonne "note" : ne touche pas aux
    // autres champs de stats_match (temps de jeu, buts...) saisis par ailleurs.
    const vals = RPE_COACH_ITEMS.map(i => payload[i.key]).filter(v => v !== null && v !== undefined)
    if (vals.length) {
      const moyenne = vals.reduce((a, b) => a + b, 0) / vals.length
      await supabase.from('stats_match').upsert({
        evenement_id: selectedEvent, joueur_id: selectedJoueurCoach, note: parseFloat((moyenne * 2).toFixed(1))
      }, { onConflict: 'evenement_id,joueur_id' })
    }

    setSavedCoach(true); setTimeout(() => setSavedCoach(false), 2000)
    loadRpeCoach()
  }

  // Sur un match, seuls les joueurs convoqués sont concernés par le RPE — requête directe
  // sur l'événement (pas via la liste `events`) pour éviter un souci d'ordre de chargement
  // quand la page est ouverte directement sur un match via ?event=.
  async function loadConvocations() {
    const { data: ev } = await supabase.from('evenements').select('type').eq('id', selectedEvent).single()
    if (ev?.type !== 'match') { setConvoqueIds(null); return }
    const { data } = await supabase.from('convocations').select('joueur_id').eq('evenement_id', selectedEvent).eq('convoque', true)
    setConvoqueIds(new Set((data || []).map(c => c.joueur_id)))
  }

  // Un joueur absent ou blessé sur cet événement n'a pas à remplir de RPE — sans ce
  // filtre, il apparaissait dans "Manquants" au même titre que ceux qui devaient
  // réellement le faire, ce qui gonflait artificiellement la liste de relance.
  async function loadPresences() {
    const { data } = await supabase.from('presences').select('joueur_id, statut, groupe').eq('evenement_id', selectedEvent)
    setAbsentIds(new Set((data || []).filter(p => p.statut === 'absent' || p.statut === 'blesse').map(p => p.joueur_id)))
    setPresentIds(new Set((data || []).filter(p => p.statut === 'present' || p.statut === 'exterieur').map(p => p.joueur_id)))
    setGroupesSeance(Object.fromEntries((data || []).filter(p => p.groupe).map(p => [p.joueur_id, p.groupe])))
  }

  const currentEvent = events.find(e => e.id === selectedEvent)
  const items = currentEvent?.type === 'match' ? RPE_ITEMS_MATCH : RPE_ITEMS_SEANCE

  // Revient sur "Bilan groupe" si l'onglet RPE Coach était affiché et que
  // l'événement sélectionné change pour une séance (onglet réservé aux matchs).
  useEffect(() => {
    if (activeTab === 'coach' && currentEvent && currentEvent.type !== 'match') setActiveTab('bilan')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  }, [currentEvent?.type])

  // Bilan du RPE Coach pour cet événement — même principe que "Bilan groupe" côté RPE
  // joueur, pour que le coach puisse relire une synthèse de ses propres évaluations
  // plutôt que de devoir rouvrir chaque joueur un par un.
  function groupAvgCoach(key) {
    const vals = rpeCoachData.map(r => r[key]).filter(v => v !== null && v !== undefined)
    if (!vals.length) return null
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }
  const bilanCoachData = RPE_COACH_ITEMS.map(item => ({
    label: item.label,
    value: groupAvgCoach(item.key) ?? 0,
    color: rpeColor(groupAvgCoach(item.key) ?? 0)
  }))
  // Effectif ciblé : les convoqués pour un match ; pour une séance, les présents (tout
  // l'effectif tant que les présences ne sont pas saisies). Moins les absents/blessés.
  const concernes = (convoqueIds ? joueurs.filter(j => convoqueIds.has(j.id)) : presentIds.size ? joueurs.filter(j => presentIds.has(j.id)) : joueurs)
    .filter(j => !absentIds.has(j.id))
  // Filtre A/B/C/D : sur les séances seulement, un match n'ayant qu'une équipe.
  const parGroupe = currentEvent?.type === 'seance'
  const groupeDe = (id, joueur) => groupeSurEvenement(currentEvent, joueur || joueurs.find(j => j.id === id), groupesSeance[id])
  const garde = (id, joueur) => !parGroupe || groupe === 'tous' || groupeDe(id, joueur) === groupe
  const joueursCibles = concernes.filter(j => garde(j.id, j))
  const rpeData = rpeBrut.filter(r => garde(r.joueur_id, r.joueurs))
  const nbRemplis = joueursCibles.filter(j => rpeData.some(r => r.joueur_id === j.id)).length
  const compteGroupes = concernes.reduce((c, j) => { const g = groupeDe(j.id, j); return { ...c, [g]: (c[g] || 0) + 1 } }, { tous: concernes.length })

  // Calcul moyennes groupe
  function groupAvg(key) {
    const vals = rpeData.map(r => r[key]).filter(v => v !== null && v !== undefined)
    if (!vals.length) return null
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }

  const bilanData = items.map(item => ({
    label: item.label,
    value: groupAvg(item.key) ?? 0,
    color: rpeColor(groupAvg(item.key) ?? 0)
  }))

  // Alertes surcharge
  const alerts = rpeData.filter(r => {
    const avg = items.reduce((s, i) => s + (r[i.key] || 0), 0) / items.length
    return avg >= 4.5
  })

  const joueursSansRpe = joueursCibles.filter(j => !rpeData.find(r => r.joueur_id === j.id))

  async function relancerManquants() {
    setRelanceState('sending')
    try {
      const res = await fetch('/api/notif-manquants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({
          type: 'rpe',
          eventTitre: currentEvent?.titre,
          joueurIds: joueursSansRpe.map(j => j.id)
        })
      })
      const data = await res.json()
      // Distingue "personne n'a activé les notifications" (total=0, rien d'anormal) d'un
      // vrai échec d'envoi (total>0 mais sent<total, ex. souci VAPID/serveur) — sinon le
      // coach ne peut pas savoir si "0 envoyée" est normal ou un bug à signaler.
      setRelanceState(data.success
        ? (data.total > 0
            ? `${data.sent}/${data.total} notification(s) envoyée(s)`
            : '0 joueur avec notifications activées')
        : `Erreur : ${data.error || 'inconnue'}`)
    } catch {
      setRelanceState('Erreur réseau')
    }
    setTimeout(() => setRelanceState(null), 4000)
  }

  return (
    <div style={{ padding: 12 }}>
      <PageHeader title="Suivi RPE" />

      {/* Sélecteur événement */}
      <Select
        label="Événement"
        value={selectedEvent}
        onChange={setSelectedEvent}
        options={events.map(e => ({
          value: e.id,
          label: `${e.titre}${suffixeEquipe(e)} — ${e.date_heure ? format(parseISO(e.date_heure), 'd MMM', { locale: fr }) : ''}`
        }))}
      />

      {parGroupe && <FiltreGroupe groupes={GROUPES_SEANCE} valeur={groupe} onChange={setGroupe} compte={compteGroupes} />}

      {/* Tabs — RPE Coach n'a d'intérêt que sur un match pour l'instant (pas de sens
          côté séance pour le moment), donc masqué sur une séance. */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {[
          ['bilan', BarChart3, 'Bilan groupe'],
          ['detail', Users, 'Par joueur'],
          ['manquants', Hourglass, 'Manquants'],
          ...(currentEvent?.type === 'match' ? [['coach', ClipboardCheck, 'RPE Coach']] : []),
        ].map(([tab, Icon, lbl]) => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            padding: '5px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer',
            border: '0.5px solid var(--border)',
            background: activeTab === tab ? 'var(--primary-bg)' : 'transparent',
            color: activeTab === tab ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === tab ? 600 : 400, whiteSpace: 'nowrap',
            display: 'flex', alignItems: 'center', gap: 5
          }}><Icon size={12} /> {lbl}</button>
        ))}
      </div>

      {loading ? <Spinner /> : (
        <>
          {/* BILAN GROUPE */}
          {activeTab === 'bilan' && (
            <>
              {alerts.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  {alerts.map(r => (
                    <AlertCard key={r.id} type="red"
                      title={<span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><AlertTriangle size={13} /> {r.joueurs?.nom} {r.joueurs?.prenom} — Charge élevée</span>}
                      message="RPE moyen ≥ 4.5 sur cette session. Surveiller la récupération." />
                  ))}
                </div>
              )}

              <Card>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                  {parGroupe && groupe !== 'tous' ? `Moyenne groupe ${groupe}` : 'Moyenne équipe'} — {rpeData.length} réponse(s)
                </p>
                <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  0 = Très faible · 5 = Très élevé
                </p>
                {rpeData.length === 0
                  ? <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Aucune donnée RPE pour cet événement.</p>
                  : <BarChart data={bilanData} maxValue={5} />
                }
              </Card>

              {/* Taux de complétion */}
              <Card>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Taux de complétion</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 64, height: 64, borderRadius: '50%',
                    border: `6px solid ${nbRemplis / Math.max(joueursCibles.length, 1) >= 0.8 ? 'var(--success)' : 'var(--warning)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 16, fontWeight: 700
                  }}>
                    {joueursCibles.length ? Math.round(nbRemplis / joueursCibles.length * 100) : 0}%
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>{nbRemplis}</strong> joueur(s) ont rempli leur RPE<br />
                    sur <strong style={{ color: 'var(--text-primary)' }}>{joueursCibles.length}</strong> {convoqueIds ? 'convoqué(s)' : presentIds.size ? 'présent(s)' : 'dans l\'effectif'}
                  </div>
                </div>
              </Card>
            </>
          )}

          {/* DÉTAIL PAR JOUEUR */}
          {activeTab === 'detail' && (
            <Card>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>RPE par joueur</p>
              {rpeData.length === 0
                ? <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Aucune donnée.</p>
                : rpeData.map(r => {
                    const avg = (items.reduce((s, i) => s + (r[i.key] || 0), 0) / items.length).toFixed(1)
                    return (
                      <div key={r.id} style={{ marginBottom: 14, paddingBottom: 14, borderBottom: '0.5px solid var(--bg-secondary)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <div>
                            <span style={{ fontSize: 13, fontWeight: 600 }}>{r.joueurs?.nom} {r.joueurs?.prenom}</span>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>{r.joueurs?.poste}</span>
                          </div>
                          <span style={{
                            fontSize: 13, fontWeight: 700, color: '#fff',
                            background: rpeColor(parseFloat(avg)),
                            padding: '2px 8px', borderRadius: 8
                          }}>{avg}/5</span>
                        </div>
                        <BarChart
                          data={items.map(item => ({ label: item.label, value: r[item.key] || 0, color: rpeColor(r[item.key] || 0) }))}
                          maxValue={5}
                        />
                        {r.commentaire && (
                          <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: '6px 10px', marginTop: 6, fontSize: 12, color: '#555', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                            <MessageSquare size={12} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: 2 }} /> {r.commentaire}
                          </div>
                        )}
                      </div>
                    )
                  })
              }
            </Card>
          )}

          {/* JOUEURS MANQUANTS */}
          {activeTab === 'manquants' && (
            <Card>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Joueurs n'ayant pas rempli leur RPE</p>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10 }}>
                Envoie une notification push pour les relancer.
              </p>
              {joueursSansRpe.length === 0
                ? <p style={{ fontSize: 13, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={14} /> Tous les joueurs ont rempli leur RPE !</p>
                : <>
                    {joueursSansRpe.map(j => (
                      <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '0.5px solid var(--bg-secondary)' }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{j.nom} {j.prenom}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{j.poste}</div>
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: 4 }}><Hourglass size={11} /> En attente</span>
                      </div>
                    ))}
                    <Button variant="primary" style={{ width: '100%', marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                      disabled={relanceState === 'sending'}
                      onClick={relancerManquants}>
                      {relanceState === 'sending' ? 'Envoi...' : relanceState || <><Bell size={13} /> Relancer par notification push</>}
                    </Button>
                  </>
              }
            </Card>
          )}

          {/* RPE COACH — perception du coach, joueur par joueur, même échelle que le
              RPE auto-déclaré, pour pouvoir comparer ressenti déclaré et perçu. */}
          {activeTab === 'coach' && (
            <>
              {/* Bilan — synthèse des évaluations déjà saisies pour cet événement, pour
                  ne pas avoir à rouvrir chaque joueur pour se faire une idée d'ensemble. */}
              <Card>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Bilan RPE Coach</p>
                <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  Moyenne de tes évaluations — {rpeCoachData.length}/{joueursCibles.length} joueur(s) évalué(s)
                </p>
                {rpeCoachData.length === 0
                  ? <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Aucune évaluation pour l'instant.</p>
                  : <BarChart data={bilanCoachData} maxValue={5} />
                }
              </Card>

              <Card>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>Ton évaluation, joueur par joueur</p>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>
                0 = très faible · 5 = très élevé
              </p>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>
                La moyenne de ces 4 items remplace automatiquement la Note (/10) du joueur dans Stats match.
              </p>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Joueur</label>
                <select value={selectedJoueurCoach} onChange={e => selectJoueurCoach(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 13, outline: 'none', boxSizing: 'border-box' }}>
                  <option value="">— Choisir —</option>
                  {joueursCibles.map(j => (
                    <option key={j.id} value={j.id}>
                      {rpeCoachData.find(r => r.joueur_id === j.id) ? '✓ ' : ''}{j.nom} {j.prenom} — {j.poste}
                    </option>
                  ))}
                </select>
              </div>

              {selectedJoueurCoach && (
                <>
                  {RPE_COACH_ITEMS.map(item => {
                    const val = formCoach[item.key]
                    return (
                      <div key={item.key} style={{ marginBottom: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                          <label style={{ fontSize: 12, fontWeight: 600 }}>{item.label}</label>
                          <span style={{ fontSize: 13, fontWeight: 700, color: val !== undefined && val !== null ? rpeColor(val) : 'var(--border)' }}>
                            {val !== undefined && val !== null ? val : '—'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 5 }}>
                          {[0,1,2,3,4,5].map(v => (
                            <button key={v} onClick={() => setFormCoach(p => ({ ...p, [item.key]: v }))} style={{
                              flex: 1, padding: '8px 4px', borderRadius: 8,
                              border: `1.5px solid ${val === v ? rpeColor(v) : 'var(--border)'}`,
                              background: val === v ? `${rpeColor(v)}20` : 'transparent',
                              color: val === v ? rpeColor(v) : 'var(--text-secondary)',
                              fontSize: 13, fontWeight: val === v ? 700 : 400, cursor: 'pointer'
                            }}>{v}</button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                  <Button variant="primary" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    disabled={savingCoach} onClick={saveRpeCoach}>
                    {savedCoach ? <><CheckCircle2 size={13} /> Enregistré !</> : <><Save size={13} /> {savingCoach ? 'Enregistrement...' : 'Enregistrer'}</>}
                  </Button>
                </>
              )}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
