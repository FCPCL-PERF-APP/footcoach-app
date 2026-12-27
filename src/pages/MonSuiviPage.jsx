import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { bornesSaison } from '../lib/saison'
import { matchDeLEquipe, groupeHabituel, suffixeEquipe } from '../lib/groupes'
import { upsertOrQueue, flushQueue, getQueueCount } from '../lib/offlineQueue'
import { useAuth } from '../hooks/useAuth'
import { Card, PageHeader, Spinner } from '../components/UI'
import { THEME, CAT_COLORS } from '../theme'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  ClipboardList, History, Footprints, Swords, WifiOff, CheckCircle2,
  AlertTriangle, Heart, Radio, MessageSquare, Save
} from 'lucide-react'

const RPE_ITEMS = [
  { key: 'difficulte',        label: 'Difficulté ressentie' },
  { key: 'fatigue',           label: 'Fatigue ressentie' },
  { key: 'implication',       label: 'Implication' },
  { key: 'motivation',        label: 'Motivation' },
  { key: 'perf_individuelle', label: 'Perf. individuelle' },
  { key: 'perf_collective',   label: 'Perf. collective' },
]

const FOOTBAR_FIELDS = [
  { key: 'distance_km',     label: 'Distance',       unit: 'km',   placeholder: '8.4',  step: '0.1' },
  { key: 'sprint_max',      label: 'Sprint max',     unit: 'km/h', placeholder: '28.5', step: '0.1' },
  { key: 'sprints',         label: 'Nb sprints',     unit: '',     placeholder: '12',   step: '1' },
  { key: 'distance_hi',     label: 'Haute intensité',unit: 'm',    placeholder: '680',  step: '1' },
  { key: 'temps_jeu',       label: 'Temps de jeu',   unit: 'min',  placeholder: '90',   step: '1' },
  { key: 'ballons_touches', label: 'Ballons',        unit: '',     placeholder: '47',   step: '1' },
  { key: 'nb_passes',       label: 'Passes',         unit: '',     placeholder: '32',   step: '1' },
  { key: 'nb_tirs',         label: 'Tirs',           unit: '',     placeholder: '3',    step: '1' },
]

function rpeColor(v) {
  if (v >= 4.5) return 'var(--danger)'
  if (v >= 4) return '#D85A30'
  if (v >= 3) return 'var(--warning)'
  return 'var(--success)'
}

function RpeBarChart({ rpeList, title }) {
  if (!rpeList.length) return <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas de données.</p>
  const avgGlobal = (() => {
    const vals = rpeList.map(r => {
      const items = RPE_ITEMS.map(i => r[i.key]).filter(v => v != null)
      return items.length ? items.reduce((a,b) => a+b,0)/items.length : null
    }).filter(v => v !== null)
    return vals.length ? (vals.reduce((a,b) => a+b,0)/vals.length).toFixed(1) : '—'
  })()

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
        <p style={{ fontSize: 12, fontWeight: 600 }}>{title}</p>
        <span style={{ fontSize: 13, fontWeight: 700, color: rpeColor(parseFloat(avgGlobal)) }}>{avgGlobal}/5</span>
      </div>
      {RPE_ITEMS.map(item => {
        const vals = rpeList.map(r => r[item.key]).filter(v => v != null)
        const avg = vals.length ? vals.reduce((a,b) => a+b,0)/vals.length : null
        return avg !== null ? (
          <div key={item.key} style={{ marginBottom: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 3 }}>
              <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
              <span style={{ color: rpeColor(avg), fontWeight: 600 }}>{avg.toFixed(1)}/5</span>
            </div>
            <div style={{ height: 7, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 4, background: rpeColor(avg), width: `${avg/5*100}%` }} />
            </div>
          </div>
        ) : null
      })}
    </div>
  )
}

// Grille des 6 curseurs RPE (0 à 5) — factorisée pour être réutilisée à la fois par les
// cartes "À remplir" (matchs/séances convoqués) et par l'ajout manuel d'un match où le
// joueur n'était pas convoqué (cf. onglet Historique).
// Échelle de Borg CR-10 : sert au calcul de la charge (intensité × durée).
const INTENSITE_LIBELLES = { 0: 'Repos', 1: 'Très très facile', 2: 'Facile', 3: 'Modéré', 4: 'Un peu dur', 5: 'Dur', 6: 'Dur', 7: 'Très dur', 8: 'Très dur', 9: 'Très très dur', 10: 'Maximal' }
function intensiteColor(v) {
  if (v >= 8) return 'var(--danger)'
  if (v >= 6) return '#D85A30'
  if (v >= 4) return 'var(--warning)'
  return 'var(--success)'
}

function IntensiteInput({ value, onChange }) {
  return (
    <div style={{ marginBottom: 16, padding: 10, borderRadius: 10, background: 'var(--bg-secondary)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <label style={{ fontSize: 12, fontWeight: 700 }}>Intensité de l'effort</label>
        <span style={{ fontSize: 12, fontWeight: 700, color: value !== undefined ? intensiteColor(value) : 'var(--text-muted)' }}>
          {value !== undefined ? `${value}/10 · ${INTENSITE_LIBELLES[value]}` : '—'}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(11, 1fr)', gap: 3 }}>
        {[0,1,2,3,4,5,6,7,8,9,10].map(v => (
          <button key={v} onClick={() => onChange('intensite', v)} style={{
            padding: '9px 0', borderRadius: 7,
            border: `1.5px solid ${value === v ? intensiteColor(v) : 'var(--border)'}`,
            background: value === v ? `${intensiteColor(v)}20` : '#fff',
            color: value === v ? intensiteColor(v) : 'var(--text-secondary)',
            fontSize: 12, fontWeight: value === v ? 700 : 400, cursor: 'pointer'
          }}>{v}</button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3 }}>
        <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Repos</span>
        <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Effort maximal</span>
      </div>
    </div>
  )
}

function RpeInputs({ value, onChange }) {
  return (
    <>
      <IntensiteInput value={value.intensite} onChange={onChange} />
      {RPE_ITEMS.map(item => {
        const val = value[item.key]
        return (
          <div key={item.key} style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>{item.label}</label>
              <span style={{ fontSize: 13, fontWeight: 700, color: val !== undefined ? rpeColor(val) : 'var(--border)' }}>{val !== undefined ? val : '—'}</span>
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              {[0,1,2,3,4,5].map(v => (
                <button key={v} onClick={() => onChange(item.key, v)} style={{
                  flex: 1, padding: '9px 4px', borderRadius: 8,
                  border: `1.5px solid ${val === v ? rpeColor(v) : 'var(--border)'}`,
                  background: val === v ? `${rpeColor(v)}20` : '#fff',
                  color: val === v ? rpeColor(v) : 'var(--text-secondary)',
                  fontSize: 13, fontWeight: val === v ? 700 : 400, cursor: 'pointer'
                }}>{v}</button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3 }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Très faible</span>
              <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Très élevé</span>
            </div>
          </div>
        )
      })}
    </>
  )
}

// Grille des champs Footbar — même logique de factorisation que RpeInputs ci-dessus.
function FootbarInputs({ value, onChange }) {
  return (
    <>
      {FOOTBAR_FIELDS.map(f => (
        <div key={f.key}>
          <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 3 }}>
            {f.label} {f.unit && <span style={{ color: 'var(--text-muted)' }}>({f.unit})</span>}
          </label>
          <input type="number" step={f.step} placeholder={f.placeholder}
            value={value[f.key] || ''}
            onChange={e => onChange(f.key, e.target.value)}
            style={{ width: '100%', padding: '8px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
        </div>
      ))}
    </>
  )
}

function FootbarBilan({ footList, title }) {
  if (!footList.length) return <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas de données.</p>
  return (
    <div>
      <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 10 }}>{title} — {footList.length} session(s)</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>
        {FOOTBAR_FIELDS.map(f => {
          const vals = footList.map(d => d[f.key]).filter(v => v != null && v > 0)
          const avg = vals.length ? (vals.reduce((a,b) => a+b,0)/vals.length) : null
          const max = vals.length ? Math.max(...vals) : null
          return (
            <div key={f.key} style={{ background: 'var(--bg-secondary)', borderRadius: 10, padding: '10px 12px' }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: avg !== null ? 'var(--primary)' : 'var(--border)' }}>
                {avg !== null ? `${parseFloat(avg.toFixed(1))}${f.unit}` : '—'}
              </div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{f.label} (moy.)</div>
              {max !== null && <div style={{ fontSize: 9, color: 'var(--text-secondary)', marginTop: 2 }}>Max : {max}{f.unit}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function MonSuiviPage() {
  const { profile } = useAuth()

  const [activeTab, setActiveTab] = useState('afaire')
  const [eventsAFaire, setEventsAFaire] = useState([])
  // Matchs de la saison où le joueur n'a pas été convoqué (ex : il a joué avec une autre
  // équipe ce jour-là) — proposés en ajout manuel dans l'onglet Historique, jamais dans
  // "À remplir" (pas de relance pour un match qui ne le concernait pas a priori).
  const [matchsNonConvoques, setMatchsNonConvoques] = useState([])
  const [showAjoutManuel, setShowAjoutManuel] = useState(false)
  const [ajoutEventId, setAjoutEventId] = useState('')
  const [rpeHistory, setRpeHistory] = useState([])
  const [footHistory, setFootHistory] = useState([])
  const [selectedHistEvent, setSelectedHistEvent] = useState('')
  // Complément/correction d'un événement déjà dans l'historique (ex : RPE rempli mais
  // Footbar oublié) — le Footbar étant facultatif, il ne fait pas rester l'événement
  // dans "À remplir" une fois le RPE saisi ; ceci permet d'y revenir volontairement.
  const [showEditHist, setShowEditHist] = useState(false)
  const [rpeForms, setRpeForms] = useState({})
  const [footForms, setFootForms] = useState({})
  const [commentaires, setCommentaires] = useState({})
  const [savingEventId, setSavingEventId] = useState(null)
  const [savedEventId, setSavedEventId] = useState(null)
  const [savedWasQueued, setSavedWasQueued] = useState({})
  const [saveError, setSaveError] = useState({})
  const [queueCountRpe, setQueueCountRpe] = useState(0)
  const [queueCountFoot, setQueueCountFoot] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.id) return
    Promise.all([flushQueue('rpe'), flushQueue('footbar')]).then(() => {
      setQueueCountRpe(getQueueCount('rpe'))
      setQueueCountFoot(getQueueCount('footbar'))
      loadData()
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  }, [profile])

  // Version toujours à jour de loadData pour l'écouteur ci-dessous : sans elle, il
  // gardait l'état du moment où il a été posé (événement sélectionné, etc.).
  const loadDataRef = useRef(loadData)
  loadDataRef.current = loadData

  useEffect(() => {
    if (!profile?.id) return
    function onQueueChange() {
      setQueueCountRpe(getQueueCount('rpe'))
      setQueueCountFoot(getQueueCount('footbar'))
      loadDataRef.current()
    }
    window.addEventListener('fc-offline-queue-changed', onQueueChange)
    return () => window.removeEventListener('fc-offline-queue-changed', onQueueChange)
  }, [profile])

  async function loadData() {
    if (!profile?.id) return
    setLoading(true)
    const { debut, fin } = bornesSaison()

    // Événements de la saison en cours, sans limite arbitraire (une saison ne dépasse
    // jamais quelques centaines d'événements) — sinon les entrées RPE/Footbar les plus
    // anciennes de la saison (ex: août) disparaissaient de l'historique et des bilans
    // dès que plus de 50 entrées plus récentes existaient.
    const { data: evs } = await supabase.from('evenements').select('*')
      .gte('date_heure', debut).lte('date_heure', fin)
      .order('date_heure', { ascending: false })
    const idsSaison = (evs || []).map(e => e.id)

    const [{ data: rpe }, { data: foot }] = await Promise.all([
      supabase.from('rpe').select('*, evenements(titre,type,date_heure)')
        .eq('joueur_id', profile.id).in('evenement_id', idsSaison).order('created_at', { ascending: false }),
      supabase.from('footbar').select('*, evenements(titre,type,date_heure)')
        .eq('joueur_id', profile.id).in('evenement_id', idsSaison).order('created_at', { ascending: false }),
    ])
    setRpeHistory(rpe || [])
    setFootHistory(foot || [])

    const rpeIds = new Set((rpe || []).map(r => r.evenement_id))
    const passes = (evs || []).filter(e => new Date(e.date_heure) < new Date())

    // Filtrer les événements où le joueur est absent, blessé, ou (pour un match) non convoqué
    const eventIds = passes.map(e => e.id)
    const [{ data: presData }, { data: convocData }] = await Promise.all([
      supabase.from('presences').select('evenement_id, statut')
        .eq('joueur_id', profile.id).in('evenement_id', eventIds),
      supabase.from('convocations').select('evenement_id, convoque')
        .eq('joueur_id', profile.id).in('evenement_id', eventIds),
    ])
    const presMap = {}
    for (const p of (presData || [])) presMap[p.evenement_id] = p.statut
    const convocMap = {}
    for (const c of (convocData || [])) convocMap[c.evenement_id] = c.convoque

    // Le Footbar est facultatif (capteur pas toujours dispo/porté, club amateur) : seul
    // le RPE conditionne la sortie de "à faire", pour un match comme pour une séance.
    // Sur un match, seuls les joueurs convoqués sont concernés.
    // Au-delà d'une semaine, un RPE non rempli reste non rempli par flemme plutôt que par
    // oubli — on arrête de le réclamer dans "à faire" pour ne pas laisser traîner
    // indéfiniment une liste de formulaires en retard que le joueur ne remplira jamais.
    const uneSemaine = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const eligibles = passes.filter(e => {
      if (new Date(e.date_heure) < uneSemaine) return false
      if (presMap[e.id] === 'absent' || presMap[e.id] === 'blesse') return false
      if (e.type === 'match' && !convocMap[e.id]) return false
      return true
    })
    setEventsAFaire(eligibles.filter(e => !rpeIds.has(e.id)))

    // Matchs passés de la saison où le joueur n'était pas convoqué (absent de
    // `convocations`, ou marqué convoque:false) — proposés dans "Historique" pour un
    // ajout manuel volontaire, indépendamment du délai d'une semaine ci-dessus.
    setMatchsNonConvoques(
      passes.filter(e => e.type === 'match' && convocMap[e.id] !== true)
        // Ceux de son équipe d'abord, puis les autres (dépannage avec une autre équipe).
        .sort((a, b) => matchDeLEquipe(b, groupeHabituel(profile)) - matchDeLEquipe(a, groupeHabituel(profile))
          || new Date(b.date_heure) - new Date(a.date_heure))
    )

    if (!selectedHistEvent) {
      // Le premier événement (par date, pas par date de saisie) ayant un RPE ou un
      // Footbar — cohérent avec l'ordre affiché dans le menu déroulant "Historique".
      const footIds = new Set((foot || []).map(f => f.evenement_id))
      const firstEvent = (evs || []).find(e => rpeIds.has(e.id) || footIds.has(e.id))
      if (firstEvent) setSelectedHistEvent(firstEvent.id)
    }
    setLoading(false)
  }

  async function handleSave(eventId) {
    const rpeForm = rpeForms[eventId] || {}
    const footForm = footForms[eventId] || {}
    const doRpe = Object.keys(rpeForm).length > 0
    const doFoot = Object.values(footForm).some(v => v !== undefined && v !== null && v !== '')
    if (!doRpe && !doFoot) return

    setSavingEventId(eventId)
    const queued = {}
    const errors = {}

    if (doRpe) {
      const payload = {
        joueur_id: profile.id, evenement_id: eventId,
        commentaire: commentaires[eventId] || '',
        ...Object.fromEntries(RPE_ITEMS.map(i => [i.key, rpeForm[i.key] !== undefined ? parseFloat(rpeForm[i.key]) : null])),
        intensite: rpeForm.intensite !== undefined ? parseInt(rpeForm.intensite) : null,
      }
      try {
        const result = await upsertOrQueue('rpe', payload, 'evenement_id,joueur_id')
        queued.rpe = result.queued
        setRpeForms(p => ({ ...p, [eventId]: {} }))
      } catch (err) {
        errors.rpe = err.message || 'Erreur inconnue'
      }
    }

    if (doFoot) {
      const payload = {
        joueur_id: profile.id, evenement_id: eventId,
        // Champs au pas de 1 (nb de sprints, minutes, ballons...) arrondis : une colonne
        // entière en base refuse "12.5" et faisait échouer toute la saisie.
        ...Object.fromEntries(FOOTBAR_FIELDS.map(f => {
          const n = footForm[f.key] ? parseFloat(footForm[f.key]) : null
          return [f.key, n !== null && !Number.isNaN(n) && f.step === '1' ? Math.round(n) : (Number.isNaN(n) ? null : n)]
        }))
      }
      try {
        const result = await upsertOrQueue('footbar', payload, 'evenement_id,joueur_id')
        queued.footbar = result.queued
        setFootForms(p => ({ ...p, [eventId]: {} }))
      } catch (err) {
        errors.footbar = err.message || 'Erreur inconnue'
      }
    }

    setSavedEventId(eventId)
    setSavedWasQueued(p => ({ ...p, [eventId]: queued }))
    setSaveError(p => ({ ...p, [eventId]: errors }))
    setTimeout(() => setSavedEventId(null), 3000)
    setQueueCountRpe(getQueueCount('rpe'))
    setQueueCountFoot(getQueueCount('footbar'))
    // Une erreur d'enregistrement ne doit jamais passer inaperçue : avant, quand le RPE
    // passait mais pas le Footbar, loadData() ci-dessous faisait sortir l'événement de
    // "À remplir" (RPE présent) et le message d'erreur disparaissait avec la carte — le
    // joueur croyait tout enregistré alors que le Footbar était perdu. On prévient donc
    // explicitement et on ne recharge pas, pour garder la carte et les valeurs saisies.
    if (errors.footbar || errors.rpe) {
      const quoi = [errors.rpe && `RPE (${errors.rpe})`, errors.footbar && `Footbar (${errors.footbar})`].filter(Boolean).join(' et ')
      alert(`⚠️ Non enregistré : ${quoi}.\n${errors.footbar && !errors.rpe && doRpe ? 'Ton RPE est bien enregistré. ' : ''}Tes valeurs sont conservées : réessaie, et si ça persiste, préviens le coach avec ce message.`)
    } else if (queued.rpe === false || queued.footbar === false) loadData()
    setSavingEventId(null)
  }

  // Ouvre le formulaire de complément/correction pour l'événement actuellement
  // sélectionné dans "Historique", pré-rempli avec les valeurs déjà enregistrées (pour
  // ne pas les écraser en ne complétant que le Footbar oublié, par exemple).
  function openEditHist() {
    if (!rpeForms[selectedHistEvent]) {
      const init = {}
      RPE_ITEMS.forEach(i => { if (selectedRpe?.[i.key] != null) init[i.key] = selectedRpe[i.key] })
      if (selectedRpe?.intensite != null) init.intensite = selectedRpe.intensite
      setRpeForms(p => ({ ...p, [selectedHistEvent]: init }))
    }
    if (!footForms[selectedHistEvent]) {
      const init = {}
      FOOTBAR_FIELDS.forEach(f => { if (selectedFoot?.[f.key] != null) init[f.key] = selectedFoot[f.key] })
      setFootForms(p => ({ ...p, [selectedHistEvent]: init }))
    }
    if (selectedRpe?.commentaire && !commentaires[selectedHistEvent]) {
      setCommentaires(p => ({ ...p, [selectedHistEvent]: selectedRpe.commentaire }))
    }
    setShowEditHist(true)
  }

  const rpeEntrainement = rpeHistory.filter(r => r.evenements?.type === 'seance')
  const rpeMatch = rpeHistory.filter(r => r.evenements?.type === 'match')
  const footEntrainement = footHistory.filter(f => f.evenements?.type === 'seance')
  const footMatch = footHistory.filter(f => f.evenements?.type === 'match')
  const selectedRpe = rpeHistory.find(r => r.evenement_id === selectedHistEvent)
  const selectedFoot = footHistory.find(f => f.evenement_id === selectedHistEvent)

  // Union dédupliquée des événements présents dans l'historique RPE ou Footbar, triée par date
  const histEventsMap = new Map()
  for (const r of rpeHistory) if (!histEventsMap.has(r.evenement_id)) histEventsMap.set(r.evenement_id, r.evenements)
  for (const f of footHistory) if (!histEventsMap.has(f.evenement_id)) histEventsMap.set(f.evenement_id, f.evenements)
  const histEvents = Array.from(histEventsMap.entries())
    .map(([id, ev]) => ({ id, ev }))
    .sort((a, b) => new Date(b.ev?.date_heure || 0) - new Date(a.ev?.date_heure || 0))

  function formatEventLabel(ev) {
    if (!ev) return ''
    const dateStr = ev.date_heure ? format(parseISO(ev.date_heure), 'd MMM yyyy', { locale: fr }) : ''
    return `${ev.titre}${suffixeEquipe(ev)} — ${dateStr}`
  }

  const tabs = [
    ['afaire', ClipboardList, `À remplir${eventsAFaire.length > 0 ? ` (${eventsAFaire.length})` : ''}`],
    ['historique', History, 'Historique'],
    ['bilan-entrainement', Footprints, 'Bilan entr.'],
    ['bilan-match', Swords, 'Bilan match'],
  ]

  return (
    <div style={{ padding: 12 }}>
      <PageHeader title="Mon suivi" />

      {(queueCountRpe > 0 || queueCountFoot > 0) && (
        <div style={{ background: 'var(--warning-bg)', color: 'var(--warning)', fontSize: 11, fontWeight: 600, padding: '6px 10px', borderRadius: 8, marginBottom: 10, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <WifiOff size={13} /> {[queueCountRpe > 0 && `${queueCountRpe} RPE`, queueCountFoot > 0 && `${queueCountFoot} Footbar`].filter(Boolean).join(' + ')} en attente de synchronisation
        </div>
      )}

      <div style={{ display: 'flex', gap: 5, marginBottom: 12, overflowX: 'auto', paddingBottom: 2 }}>
        {tabs.map(([tab, Icon, lbl]) => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            padding: '5px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap',
            border: `0.5px solid ${tab === 'afaire' && eventsAFaire.length > 0 ? 'var(--danger)' : 'var(--border)'}`,
            background: activeTab === tab ? 'var(--primary-bg)' : 'transparent',
            color: activeTab === tab ? 'var(--primary)' : tab === 'afaire' && eventsAFaire.length > 0 ? 'var(--danger)' : 'var(--text-secondary)',
            fontWeight: activeTab === tab || (tab === 'afaire' && eventsAFaire.length > 0) ? 600 : 400,
            display: 'flex', alignItems: 'center', gap: 5
          }}><Icon size={12} /> {lbl}</button>
        ))}
      </div>

      {loading ? <Spinner /> : (
        <>
          {/* À FAIRE */}
          {activeTab === 'afaire' && (
            eventsAFaire.length === 0 ? (
              <Card>
                <div style={{ textAlign: 'center', padding: 20 }}>
                  <CheckCircle2 size={36} color={'var(--success)'} style={{ marginBottom: 8 }} />
                  <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--success)' }}>Tout est à jour !</p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>RPE et Footbar remplis pour tous les événements récents.</p>
                </div>
              </Card>
            ) : (
              eventsAFaire.map(ev => {
                const rpeForm = rpeForms[ev.id] || {}
                const footForm = footForms[ev.id] || {}
                const hasRpe = Object.keys(rpeForm).length > 0
                const hasFoot = Object.values(footForm).some(v => v !== undefined && v !== null && v !== '')
                const hasAny = hasRpe || hasFoot
                const errors = saveError[ev.id] || {}
                const queued = savedWasQueued[ev.id] || {}
                return (
                  <Card key={ev.id} style={{ marginBottom: 12 }}>
                    <div style={{ marginBottom: 14, paddingBottom: 10, borderBottom: '0.5px solid var(--bg-secondary)' }}>
                      <p style={{ fontSize: 13, fontWeight: 700 }}>{ev.titre}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {ev.type === 'match' ? <Swords size={11} /> : <Footprints size={11} />} {ev.type === 'match' ? 'Match' : 'Séance'} · {ev.date_heure ? format(parseISO(ev.date_heure), 'd MMM yyyy', { locale: fr }) : ''}
                      </p>
                    </div>

                    {/* Bloc RPE */}
                    <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Heart size={13} color={CAT_COLORS.rose.color} /> RPE
                    </p>
                    <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 10 }}>0 = très faible · 5 = très élevé</p>
                    <RpeInputs value={rpeForm} onChange={(k, v) => setRpeForms(p => ({ ...p, [ev.id]: { ...(p[ev.id]||{}), [k]: v } }))} />
                    <div style={{ marginBottom: 4 }}>
                      <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Commentaire (optionnel)</label>
                      <textarea value={commentaires[ev.id] || ''} onChange={e => setCommentaires(p => ({ ...p, [ev.id]: e.target.value }))}
                        placeholder="Comment tu t'es senti ?" rows={2}
                        style={{ width: '100%', padding: '8px 10px', border: '0.5px solid var(--border)', borderRadius: 10, fontSize: 13, outline: 'none', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }} />
                    </div>

                    <div style={{ borderTop: '0.5px solid var(--bg-secondary)', margin: '14px 0' }} />

                    {/* Bloc Footbar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <p style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Radio size={13} color={CAT_COLORS.orange.color} /> Footbar
                      </p>
                      {ev.type === 'match'
                        ? <span style={{ fontSize: 10, color: 'var(--primary)', background: 'var(--primary-bg)', padding: '2px 8px', borderRadius: 20, fontWeight: 600 }}>Recommandé</span>
                        : <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Optionnel</span>
                      }
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                      <FootbarInputs value={footForm} onChange={(k, v) => setFootForms(p => ({ ...p, [ev.id]: { ...(p[ev.id]||{}), [k]: v } }))} />
                    </div>

                    {savedEventId === ev.id && queued.rpe !== undefined && (
                      queued.rpe
                        ? <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><WifiOff size={14} /> RPE — pas de réseau, sera synchronisé automatiquement</div>
                        : <div style={{ background: 'var(--success-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--success)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><CheckCircle2 size={14} /> RPE enregistré !</div>
                    )}
                    {savedEventId === ev.id && queued.footbar !== undefined && (
                      queued.footbar
                        ? <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><WifiOff size={14} /> Footbar — pas de réseau, sera synchronisé automatiquement</div>
                        : <div style={{ background: 'var(--success-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--success)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><CheckCircle2 size={14} /> Footbar enregistré !</div>
                    )}
                    {errors.rpe && (
                      <div style={{ background: 'var(--danger-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--danger)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertTriangle size={13} /> RPE : {errors.rpe}</div>
                    )}
                    {errors.footbar && (
                      <div style={{ background: 'var(--danger-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--danger)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertTriangle size={13} /> Footbar : {errors.footbar}</div>
                    )}

                    <button onClick={() => handleSave(ev.id)} disabled={savingEventId === ev.id || !hasAny}
                      style={{ width: '100%', padding: 13, background: hasAny ? 'var(--gradient)' : 'var(--border)', color: hasAny ? '#fff' : 'var(--text-muted)', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: hasAny ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      {savingEventId === ev.id ? 'Enregistrement...' : <><Save size={14} /> Enregistrer</>}
                    </button>
                  </Card>
                )
              })
            )
          )}

          {/* HISTORIQUE — menu déroulant */}
          {activeTab === 'historique' && (
            <>
              {/* Ajout manuel d'un match où le joueur n'était pas convoqué (ex : il a joué
                  avec une autre équipe ce jour-là) — pour son suivi personnel uniquement,
                  ça n'entre pas dans les stats globales de ce match côté club. */}
              {matchsNonConvoques.length > 0 && (
                <Card style={{ marginBottom: 12 }}>
                  {!showAjoutManuel ? (
                    <button onClick={() => setShowAjoutManuel(true)} style={{
                      width: '100%', padding: '10px 12px', background: 'var(--bg-secondary)', border: 'none',
                      borderRadius: 10, fontSize: 12, fontWeight: 600, color: 'var(--primary)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}>+ Ajouter un match où je n'étais pas convoqué</button>
                  ) : (
                    <>
                      <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Match où je n'étais pas convoqué</p>
                      <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 10 }}>
                        Pour ton suivi personnel uniquement — n'entre pas dans les statistiques globales du match.
                      </p>
                      <select value={ajoutEventId} onChange={e => setAjoutEventId(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', border: '0.5px solid var(--border)', borderRadius: 12, fontSize: 13, outline: 'none', boxSizing: 'border-box', background: 'var(--bg-card)', marginBottom: ajoutEventId ? 14 : 0 }}>
                        <option value="">— Choisir un match —</option>
                        {matchsNonConvoques.map(ev => (
                          <option key={ev.id} value={ev.id}>{formatEventLabel(ev)}</option>
                        ))}
                      </select>

                      {ajoutEventId && (() => {
                        const rpeForm = rpeForms[ajoutEventId] || {}
                        const footForm = footForms[ajoutEventId] || {}
                        const hasAny = Object.keys(rpeForm).length > 0 || Object.values(footForm).some(v => v !== undefined && v !== null && v !== '')
                        const errors = saveError[ajoutEventId] || {}
                        const queued = savedWasQueued[ajoutEventId] || {}
                        return (
                          <>
                            <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                              <Heart size={13} color={CAT_COLORS.rose.color} /> RPE
                            </p>
                            <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 10 }}>0 = très faible · 5 = très élevé</p>
                            <RpeInputs value={rpeForm} onChange={(k, v) => setRpeForms(p => ({ ...p, [ajoutEventId]: { ...(p[ajoutEventId]||{}), [k]: v } }))} />

                            <div style={{ borderTop: '0.5px solid var(--bg-secondary)', margin: '14px 0' }} />

                            <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                              <Radio size={13} color={CAT_COLORS.orange.color} /> Footbar
                            </p>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                              <FootbarInputs value={footForm} onChange={(k, v) => setFootForms(p => ({ ...p, [ajoutEventId]: { ...(p[ajoutEventId]||{}), [k]: v } }))} />
                            </div>

                            {savedEventId === ajoutEventId && queued.rpe !== undefined && (
                              queued.rpe
                                ? <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><WifiOff size={14} /> RPE — pas de réseau, sera synchronisé automatiquement</div>
                                : <div style={{ background: 'var(--success-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--success)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><CheckCircle2 size={14} /> RPE enregistré !</div>
                            )}
                            {savedEventId === ajoutEventId && queued.footbar !== undefined && (
                              queued.footbar
                                ? <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><WifiOff size={14} /> Footbar — pas de réseau, sera synchronisé automatiquement</div>
                                : <div style={{ background: 'var(--success-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--success)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><CheckCircle2 size={14} /> Footbar enregistré !</div>
                            )}
                            {errors.rpe && (
                              <div style={{ background: 'var(--danger-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--danger)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertTriangle size={13} /> RPE : {errors.rpe}</div>
                            )}
                            {errors.footbar && (
                              <div style={{ background: 'var(--danger-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--danger)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertTriangle size={13} /> Footbar : {errors.footbar}</div>
                            )}

                            <button onClick={async () => { await handleSave(ajoutEventId); loadData() }} disabled={savingEventId === ajoutEventId || !hasAny}
                              style={{ width: '100%', padding: 13, background: hasAny ? 'var(--gradient)' : 'var(--border)', color: hasAny ? '#fff' : 'var(--text-muted)', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: hasAny ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                              {savingEventId === ajoutEventId ? 'Enregistrement...' : <><Save size={14} /> Enregistrer</>}
                            </button>
                          </>
                        )
                      })()}

                      <button onClick={() => { setShowAjoutManuel(false); setAjoutEventId('') }} style={{
                        width: '100%', padding: '8px 12px', background: 'transparent', border: 'none',
                        fontSize: 11, color: 'var(--text-muted)', cursor: 'pointer', marginTop: 10
                      }}>Annuler</button>
                    </>
                  )}
                </Card>
              )}

              {histEvents.length === 0 ? (
                <Card><p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: 16 }}>Aucune donnée enregistrée.</p></Card>
              ) : (
                <>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Choisir un événement</label>
                  <select value={selectedHistEvent} onChange={e => { setSelectedHistEvent(e.target.value); setShowEditHist(false) }}
                    style={{ width: '100%', padding: '10px 12px', border: '0.5px solid var(--border)', borderRadius: 12, fontSize: 13, outline: 'none', boxSizing: 'border-box', background: 'var(--bg-card)' }}>
                    {histEvents.map(({ id, ev }) => (
                      <option key={id} value={id}>{formatEventLabel(ev)}</option>
                    ))}
                  </select>
                </div>

                <Card style={{ marginBottom: 12 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Heart size={13} color={CAT_COLORS.rose.color} /> RPE
                  </p>
                  {!selectedRpe ? (
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas de RPE pour cet événement.</p>
                  ) : (
                    <>
                      <div style={{ textAlign: 'right', marginBottom: 8 }}>
                        {(() => { const avg = (RPE_ITEMS.reduce((s,i) => s+(selectedRpe[i.key]||0),0)/RPE_ITEMS.length).toFixed(1); return (
                          <span style={{ fontSize: 16, fontWeight: 800, color: rpeColor(parseFloat(avg)) }}>{avg}/5</span>
                        ) })()}
                      </div>
                      {selectedRpe.intensite != null && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 10, fontWeight: 600 }}>
                          <span>Intensité de l'effort</span>
                          <span style={{ color: intensiteColor(selectedRpe.intensite) }}>{selectedRpe.intensite}/10 · {INTENSITE_LIBELLES[selectedRpe.intensite]}</span>
                        </div>
                      )}
                      {RPE_ITEMS.map(item => {
                        const val = selectedRpe[item.key]
                        return (
                          <div key={item.key} style={{ marginBottom: 10 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                              <span>{item.label}</span>
                              <span style={{ fontWeight: 700, color: val != null ? rpeColor(val) : 'var(--text-muted)' }}>{val ?? '—'}/5</span>
                            </div>
                            <div style={{ height: 8, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden' }}>
                              <div style={{ height: '100%', borderRadius: 4, background: val != null ? rpeColor(val) : 'var(--border)', width: `${val != null ? val/5*100 : 0}%` }} />
                            </div>
                          </div>
                        )
                      })}
                      {selectedRpe.commentaire && (
                        <div style={{ background: 'var(--bg-secondary)', borderRadius: 8, padding: '8px 10px', marginTop: 10, display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                          <MessageSquare size={12} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: 2 }} />
                          <p style={{ fontSize: 11, color: 'var(--text-secondary)', fontStyle: 'italic' }}>{selectedRpe.commentaire}</p>
                        </div>
                      )}
                    </>
                  )}
                </Card>

                <Card>
                  <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Radio size={13} color={CAT_COLORS.orange.color} /> Footbar
                  </p>
                  {!selectedFoot ? (
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas de Footbar pour cet événement.</p>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>
                      {FOOTBAR_FIELDS.map(f => (
                        <div key={f.key} style={{ background: 'var(--bg-secondary)', borderRadius: 10, padding: '10px 12px' }}>
                          <div style={{ fontSize: 18, fontWeight: 700, color: selectedFoot[f.key] != null ? 'var(--primary)' : 'var(--border)' }}>
                            {selectedFoot[f.key] != null ? `${selectedFoot[f.key]}${f.unit}` : '—'}
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{f.label}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Complément/correction — ex : RPE rempli mais Footbar oublié à la fin
                    d'une séance. Le Footbar étant facultatif, remplir le RPE seul fait
                    sortir l'événement de "À remplir" ; ce bouton permet d'y revenir. */}
                {!showEditHist ? (
                  <button onClick={openEditHist} style={{
                    width: '100%', padding: '10px 12px', background: 'var(--bg-secondary)', border: 'none',
                    borderRadius: 10, fontSize: 12, fontWeight: 600, color: 'var(--primary)', cursor: 'pointer',
                    marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                  }}>Compléter / modifier cet événement</button>
                ) : (() => {
                  const rpeForm = rpeForms[selectedHistEvent] || {}
                  const footForm = footForms[selectedHistEvent] || {}
                  const hasAny = Object.keys(rpeForm).length > 0 || Object.values(footForm).some(v => v !== undefined && v !== null && v !== '')
                  const errors = saveError[selectedHistEvent] || {}
                  const queued = savedWasQueued[selectedHistEvent] || {}
                  return (
                    <Card style={{ marginTop: 12 }}>
                      <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Heart size={13} color={CAT_COLORS.rose.color} /> RPE
                      </p>
                      <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 10 }}>0 = très faible · 5 = très élevé</p>
                      <RpeInputs value={rpeForm} onChange={(k, v) => setRpeForms(p => ({ ...p, [selectedHistEvent]: { ...(p[selectedHistEvent]||{}), [k]: v } }))} />

                      <div style={{ borderTop: '0.5px solid var(--bg-secondary)', margin: '14px 0' }} />

                      <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Radio size={13} color={CAT_COLORS.orange.color} /> Footbar
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                        <FootbarInputs value={footForm} onChange={(k, v) => setFootForms(p => ({ ...p, [selectedHistEvent]: { ...(p[selectedHistEvent]||{}), [k]: v } }))} />
                      </div>

                      {savedEventId === selectedHistEvent && queued.rpe !== undefined && (
                        queued.rpe
                          ? <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><WifiOff size={14} /> RPE — pas de réseau, sera synchronisé automatiquement</div>
                          : <div style={{ background: 'var(--success-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--success)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><CheckCircle2 size={14} /> RPE enregistré !</div>
                      )}
                      {savedEventId === selectedHistEvent && queued.footbar !== undefined && (
                        queued.footbar
                          ? <div style={{ background: 'var(--warning-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--warning)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><WifiOff size={14} /> Footbar — pas de réseau, sera synchronisé automatiquement</div>
                          : <div style={{ background: 'var(--success-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--success)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><CheckCircle2 size={14} /> Footbar enregistré !</div>
                      )}
                      {errors.rpe && (
                        <div style={{ background: 'var(--danger-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--danger)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertTriangle size={13} /> RPE : {errors.rpe}</div>
                      )}
                      {errors.footbar && (
                        <div style={{ background: 'var(--danger-bg)', borderRadius: 8, padding: '10px 12px', marginBottom: 8, fontSize: 13, color: 'var(--danger)', textAlign: 'center', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><AlertTriangle size={13} /> Footbar : {errors.footbar}</div>
                      )}

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={async () => { await handleSave(selectedHistEvent); loadData() }} disabled={savingEventId === selectedHistEvent || !hasAny}
                          style={{ flex: 1, padding: 13, background: hasAny ? 'var(--gradient)' : 'var(--border)', color: hasAny ? '#fff' : 'var(--text-muted)', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: hasAny ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                          {savingEventId === selectedHistEvent ? 'Enregistrement...' : <><Save size={14} /> Enregistrer</>}
                        </button>
                        <button onClick={() => setShowEditHist(false)} style={{ padding: '13px 16px', background: 'var(--bg-secondary)', border: 'none', borderRadius: 12, fontSize: 13, cursor: 'pointer' }}>Fermer</button>
                      </div>
                    </Card>
                  )
                })()}
                </>
              )}
            </>
          )}

          {/* BILAN ENTRAÎNEMENT */}
          {activeTab === 'bilan-entrainement' && (
            <>
              <Card style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Moyennes sur {rpeEntrainement.length} séance(s)</p>
                {rpeEntrainement.length === 0
                  ? <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas de données d'entraînement.</p>
                  : <RpeBarChart rpeList={rpeEntrainement} title="Bilan RPE entraînements" />
                }
              </Card>
              <Card><FootbarBilan footList={footEntrainement} title="Bilan Footbar entraînements" /></Card>
            </>
          )}

          {/* BILAN MATCH */}
          {activeTab === 'bilan-match' && (
            <>
              <Card style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Moyennes sur {rpeMatch.length} match(s)</p>
                {rpeMatch.length === 0
                  ? <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas de données de match.</p>
                  : <RpeBarChart rpeList={rpeMatch} title="Bilan RPE matchs" />
                }
              </Card>
              <Card><FootbarBilan footList={footMatch} title="Bilan Footbar matchs" /></Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
