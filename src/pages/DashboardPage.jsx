import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useEquipeVue } from '../hooks/useEquipeVue'
import FiltreGroupe from '../components/FiltreGroupe'
import { joueurDansEquipe, suffixeEquipe, uneSeuleEquipe } from '../lib/groupes'
import { toutLire } from '../lib/toutLire'
import { Card, PageHeader, BarChart, Spinner, ListRow, IconTile, StatTile } from '../components/UI'
import { THEME, CAT_COLORS } from '../theme'
import { computePresenceBreakdown } from '../lib/presenceStats'
import { labelSaison } from '../lib/saison'
import { computeAlertes, alertKey, fetchNonConvoqueSet } from '../lib/alertes'
import { derniersMatchsACompleter } from '../lib/chargerFeuilleMatch'
import { intensiteRpe } from '../lib/charge'
import { attendus, presenceSeancesParSemaine } from '../lib/suiviRetours'
import SuiviRetoursCard from '../components/SuiviRetoursCard'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  ClipboardCheck, ClipboardList, HelpCircle, FileText, Send, Calendar, Users, BarChart3, Heart,
  AlertTriangle, CheckCircle2, TrendingUp, Circle, ArrowRight
} from 'lucide-react'

function AlertCard({ type, title, message, joueurId, navigate, onTraite }) {
  const colors = {
    red:    { border: 'var(--danger)', bg: 'var(--danger-bg)' },
    orange: { border: '#D08A1E', bg: 'var(--warning-bg)' },
    yellow: { border: 'var(--warning)', bg: 'var(--warning-bg)' },
  }
  const c = colors[type] || colors.yellow
  return (
    <div style={{ borderLeft: `3px solid ${c.border}`, borderRadius: 8, padding: '10px 12px', marginBottom: 8, background: c.bg, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
      <div style={{ flex: 1, cursor: joueurId ? 'pointer' : 'default' }} onClick={() => joueurId && navigate(`/joueurs/${joueurId}`)}>
        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
          <Circle size={8} fill={c.border} color={c.border} /> {title}
        </div>
        <div style={{ fontSize: 11, color: '#555' }}>{message}</div>
        {joueurId && <div style={{ fontSize: 10, color: 'var(--primary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 2 }}>Voir la fiche <ArrowRight size={11} /></div>}
      </div>
      <button onClick={(e) => { e.stopPropagation(); onTraite && onTraite() }}
        style={{ flexShrink: 0, border: 'none', background: 'rgba(0,0,0,.08)', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontSize: 10, color: '#555', fontWeight: 600, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 3 }}>
        <CheckCircle2 size={12} /> Traité
      </button>
    </div>
  )
}

function rpeColor(v) {
  if (v >= 4.5) return '#A32D2D'
  if (v >= 4) return '#D85A30'
  if (v >= 3) return '#BA7517'
  return '#3B6D11'
}

// alertKey importé de ../lib/alertes — partagé avec BottomNav.jsx pour que le badge
// du menu "Plus" et le détail ici pointent sur le même calcul et le même dismiss.

function LineChart({ data, color = 'var(--primary)' }) {
  if (!data || data.length < 2) return <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: 12 }}>Pas assez de données</p>
  const W = 300, H = 80, PAD = 10
  const minV = Math.min(...data.map(d => d.value)) - 0.5
  const maxV = Math.max(...data.map(d => d.value)) + 0.5
  const xStep = (W - PAD * 2) / (data.length - 1)
  const yScale = (v) => H - PAD - ((v - minV) / (maxV - minV)) * (H - PAD * 2)
  const points = data.map((d, i) => `${PAD + i * xStep},${yScale(d.value)}`).join(' ')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 80 }}>
        <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {data.map((d, i) => (
          <g key={i}>
            <circle cx={PAD + i * xStep} cy={yScale(d.value)} r="4" fill={color} />
            <text x={PAD + i * xStep} y={yScale(d.value) - 8} textAnchor="middle" fontSize="9" fill="var(--text-secondary)">{d.value}</text>
          </g>
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>
        {data.map((d, i) => <span key={i}>{d.label}</span>)}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState({ rpeMoy: 0, presence: 0, distMoy: 0, butsMoy: 0 })
  const [rpeParItem, setRpeParItem] = useState([])
  const [rpeParJoueur, setRpeParJoueur] = useState([])
  const [alertes, setAlertes] = useState([])
  const [alertesCollectives, setAlertesCollectives] = useState([])
  const [statsMatchs, setStatsMatchs] = useState({ victoires: 0, nuls: 0, defaites: 0, serie: [] })
  const [rpeEvolution, setRpeEvolution] = useState([])
  const [presenceEvolution, setPresenceEvolution] = useState([])
  const [prochainEvent, setProchainEvent] = useState(null)
  const [nbAlertes, setNbAlertes] = useState(0)
  const [aujourdhui, setAujourdhui] = useState({ presencesAReporter: [], rpeManquants: 0, convocationsManquantes: [] })
  // Dernier match de chaque équipe (7 derniers jours) dont la Feuille de match n'est pas complète.
  const [feuillesACompleter, setFeuillesACompleter] = useState([])
  const [equipe, setEquipe] = useEquipeVue()
  const demande = useRef(0)
  const [sansRpe7j, setSansRpe7j] = useState([])
  const [rpeParItemNb, setRpeParItemNb] = useState(0)
  useEffect(() => {
    let actif = true
    derniersMatchsACompleter(equipe).then(f => { if (actif) setFeuillesACompleter(f) }, () => {})
    return () => { actif = false }
  }, [equipe])
  const [alertesTraitees, setAlertesTraitees] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('fcpcl-alertes-v2') || '{}')
      const now = new Date()
      const lundi = new Date(now)
      lundi.setDate(now.getDate() - ((now.getDay() + 6) % 7))
      lundi.setHours(0, 0, 0, 0)
      if (!stored.resetDate || new Date(stored.resetDate) < lundi) {
        localStorage.setItem('fcpcl-alertes-v2', JSON.stringify({ keys: [], resetDate: now.toISOString() }))
        return []
      }
      return stored.keys || []
    } catch { return [] }
  })

  function marquerTraite(alerteKey) {
    setAlertesTraitees(prev => {
      const next = [...prev, alerteKey]
      try {
        const stored = JSON.parse(localStorage.getItem('fcpcl-alertes-v2') || '{}')
        localStorage.setItem('fcpcl-alertes-v2', JSON.stringify({ ...stored, keys: next }))
      } catch { /* localStorage indisponible, on ignore */ }
      return next
    })
  }

  function marquerToutTraite(alertesC, alertesI) {
    const next = [
      ...alertesC.map(a => alertKey(a)),
      ...alertesI.map(a => alertKey(a, a.joueurId))
    ]
    setAlertesTraitees(next)
    try {
      const stored = JSON.parse(localStorage.getItem('fcpcl-alertes-v2') || '{}')
      localStorage.setItem('fcpcl-alertes-v2', JSON.stringify({ ...stored, keys: next }))
    } catch { /* localStorage indisponible, on ignore */ }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- recharge quand l'équipe change
  useEffect(() => { loadDashboard() }, [equipe])

  async function loadDashboard() {
    const n = ++demande.current
    const perime = () => n !== demande.current // l'équipe a changé pendant le chargement
    setLoading(true)
    // Équipe choisie : ses joueurs habituels (RPE, présences, Footbar) et ses matchs. Le tri
    // se fait dans la requête, sinon les N dernières lignes seraient celles des autres.
    const toutes = equipe === 'tous'
    const { data: actifs } = await supabase.from('joueurs').select('id,nom,prenom,groupe').eq('archive', false).order('nom')
    if (perime()) return
    const joueursData = (actifs || []).filter(j => joueurDansEquipe(j, equipe))
    const idsJoueurs = joueursData.map(j => j.id)
    const desJoueurs = q => (toutes ? q : q.in('joueur_id', idsJoueurs))
    const desMatchs = (q, col = 'equipe') => (toutes ? q : q.eq(col, equipe))

    const [{ data: rpeData }, { data: footData }, { data: statsDataRaw },
           { data: presencesData }, { data: eventsData },
           { data: absencesData }] = await Promise.all([
      // Triées par date de l'événement (evenements.date_heure), pas par created_at :
      // une resaisie/import de présences ou de RPE sur un événement ancien remonte son
      // created_at à aujourd'hui, ce qui le faisait passer devant des événements plus
      // récents dans la fenêtre des N lignes récupérées — et donc apparaître en tête
      // de "Évolution présences/RPE" à la place des séances réellement les plus proches.
      desJoueurs(supabase.from('rpe').select('*, joueurs(id,nom,prenom), evenements(date_heure,type)')).order('date_heure', { foreignTable: 'evenements', ascending: false }).limit(300),
      // Jointure evenements(type) pour ne garder que les données prises en match — sinon
      // la distance moyenne "match" se retrouvait diluée par les footbar de séances
      // d'entraînement, cf. ClassementButeursPage.jsx qui applique le même filtre.
      desJoueurs(supabase.from('footbar').select('joueur_id, evenement_id, distance_km, joueurs(nom,prenom), evenements(type)')).order('created_at', { ascending: false }).limit(100),
      desMatchs(supabase.from('stats_collectives').select('*, evenements!inner(date_heure,titre,match_type,equipe)'), 'evenements.equipe').order('created_at', { ascending: false }).limit(20),
      desJoueurs(supabase.from('presences').select('*, evenements(date_heure)')).order('date_heure', { foreignTable: 'evenements', ascending: false }).limit(500),
      (toutes ? supabase.from('evenements').select('*') : supabase.from('evenements').select('*').or(`type.neq.match,equipe.eq.${equipe}`))
        .gte('date_heure', new Date().toISOString()).order('date_heure', { ascending: true }).limit(1),
      toutLire(() => desJoueurs(supabase.from('presences').select('joueur_id, statut, evenement_id').in('statut', ['absent','blesse']))),
    ])

    // 8 dernières semaines : RPE (intensité, ressenti, par joueur) et séances (présence).
    const depuis8sem = new Date(Date.now() - 56 * 24 * 60 * 60 * 1000).toISOString()
    const [{ data: rpe8 }, { data: seances8 }] = await Promise.all([
      toutLire(() => desJoueurs(supabase.from('rpe').select('joueur_id, evenement_id, intensite, difficulte, fatigue, implication, motivation, perf_individuelle, perf_collective, evenements!inner(date_heure)'))
        .gte('evenements.date_heure', depuis8sem).lte('evenements.date_heure', new Date().toISOString())),
      supabase.from('evenements').select('id, date_heure').eq('type', 'seance')
        .gte('date_heure', depuis8sem).lte('date_heure', new Date().toISOString()).order('date_heure'),
    ])
    const idsSeances8 = (seances8 || []).map(e => e.id)
    const { data: presSeances8 } = idsSeances8.length
      ? await toutLire(() => supabase.from('presences').select('joueur_id, evenement_id, statut').in('evenement_id', idsSeances8))
      : { data: [] }
    if (perime()) return
    const il7j = Date.now() - 7 * 24 * 60 * 60 * 1000
    const rpe7j = (rpe8 || []).filter(r => new Date(r.evenements.date_heure).getTime() >= il7j)
    const moyenne = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)

    // Tous les matchs joués (préparation incluse) triés par date réelle plutôt que par
    // date de saisie — utilisé pour "Buts / match", qui doit compter tous les buts
    // marqués quel que soit le type de match.
    const statsDataTousMatchs = (statsDataRaw || [])
      .sort((a, b) => new Date(b.evenements?.date_heure || 0) - new Date(a.evenements?.date_heure || 0))
    // Matchs officiels (hors préparation) — comme ClassementButeursPage/DashboardStatsPage/
    // BadgesJoueurPage — utilisé pour la série de résultats "Résultats récents".
    const statsData = statsDataTousMatchs
      .filter(s => s.evenements?.match_type !== 'preparation')

    // Prochain événement
    setProchainEvent(eventsData?.[0] || null)

    // Présences par événement (aussi utilisé pour la métrique "Présence moy." ci-dessous)
    // — taux d'engagement = (présent + extérieur) / (total - blessé), cf. src/lib/presenceStats.js
    const presRowsByEvent = {}
    for (const p of (presencesData || [])) {
      const evId = p.evenement_id
      if (!presRowsByEvent[evId]) presRowsByEvent[evId] = { rows: [], date: p.evenements?.date_heure }
      presRowsByEvent[evId].rows.push(p)
    }
    const presByEvent = {}
    for (const [evId, v] of Object.entries(presRowsByEvent)) {
      presByEvent[evId] = { ...computePresenceBreakdown(v.rows), date: v.date }
    }
    // Un joueur peut déclarer sa disponibilité pour un match avant qu'il ait lieu (cf.
    // JoueurEventActions dans CalendrierPage.jsx) — sans exclure les événements futurs,
    // ces déclarations anticipées faussaient "Présence moy." et "Évolution présences"
    // en y mêlant des matchs pas encore joués.
    const maintenant = new Date()
    const unMoisAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const presEventsCeMois = Object.values(presByEvent).filter(p => p.total > 0 && p.date && new Date(p.date) >= unMoisAgo && new Date(p.date) <= maintenant && p.tauxEngagement !== null)
    const presenceMoy = presEventsCeMois.length
      ? presEventsCeMois.reduce((s, p) => s + p.tauxEngagement, 0) / presEventsCeMois.length
      : 0

    // Métriques
    const rpeVals = (rpeData || []).map(r => {
      const items = [r.difficulte, r.fatigue, r.implication, r.motivation, r.perf_individuelle, r.perf_collective].filter(v => v !== null && v !== undefined)
      return items.length ? items.reduce((a, b) => a + b, 0) / items.length : null
    }).filter(v => v !== null)
    const rpeMoy = rpeVals.length ? rpeVals.reduce((a, b) => a + b, 0) / rpeVals.length : 0
    // Exclut les Footbar remplis par un joueur non convoqué à ce match (ex : il a joué
    // avec une autre équipe ce jour-là, cf. MonSuiviPage.jsx) — sinon sa distance
    // faussait la moyenne collective de l'équipe pour ce match.
    const nonConvoqueSet = await fetchNonConvoqueSet(supabase, [...(rpeData || []), ...(footData || [])])
    if (perime()) return
    const distances = (footData || [])
      .filter(f => f.evenements?.type === 'match')
      .filter(f => !nonConvoqueSet.has(`${f.joueur_id}_${f.evenement_id}`))
      .map(f => f.distance_km).filter(Boolean)
    const distMoy = distances.length ? distances.reduce((a, b) => a + b, 0) / distances.length : 0
    // Buts marqués : tous les matchs joués, y compris préparation — seul un vrai score
    // renseigné compte (buts_marques null = pas encore saisi, ne doit pas tirer la
    // moyenne vers 0).
    const buts = statsDataTousMatchs.map(s => s.buts_marques).filter(v => v !== null && v !== undefined)
    const butsMoy = buts.length ? buts.reduce((a, b) => a + b, 0) / buts.length : 0
    const intensite7j = moyenne(rpe7j.map(r => intensiteRpe(r)?.valeur).filter(v => v != null))
    setMetrics({ rpeMoy: rpeMoy.toFixed(1), intensite7j: intensite7j != null ? intensite7j.toFixed(1) : '—', presence: presenceMoy.toFixed(0), distMoy: distMoy.toFixed(1), butsMoy: butsMoy.toFixed(1) })

    // RPE par item
    const itemKeys = ['difficulte','fatigue','implication','motivation','perf_individuelle','perf_collective']
    const itemLabels = ['Difficulté','Fatigue','Implication','Motivation','Perf. indiv.','Perf. coll.']
    setRpeParItemNb(rpe7j.length)
    setRpeParItem(itemKeys.map((key, i) => {
      const vals = rpe7j.map(r => r[key]).filter(v => v !== null && v !== undefined)
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
      return { label: itemLabels[i], value: parseFloat(avg.toFixed(1)), color: rpeColor(avg) }
    }))

    // Intensité déclarée (0-10) par semaine — anciens RPE estimés depuis la difficulté.
    const intParSemaine = new Map()
    for (const r of (rpe8 || [])) {
      const v = intensiteRpe(r)?.valeur
      if (v == null) continue
      const d = parseISO(r.evenements.date_heure)
      const cle = format(d, "RRRR-II")
      if (!intParSemaine.has(cle)) intParSemaine.set(cle, { label: format(d, "'S'I"), vals: [] })
      intParSemaine.get(cle).vals.push(v)
    }
    setRpeEvolution([...intParSemaine.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-8)
      .map(([, w]) => ({ label: w.label, value: parseFloat(moyenne(w.vals).toFixed(1)) })))

    // Présence aux séances par semaine, en % de l'effectif (non-réponse = absent).
    const statutsSeances = new Map()
    for (const p of (presSeances8 || [])) {
      if (!statutsSeances.has(p.evenement_id)) statutsSeances.set(p.evenement_id, new Map())
      statutsSeances.get(p.evenement_id).set(p.joueur_id, p.statut)
    }
    setPresenceEvolution(presenceSeancesParSemaine(seances8 || [], { joueurs: joueursData || [], statuts: statutsSeances }, d => format(parseISO(d), "'S'I")).slice(-8))

    // Intensité déclarée par joueur sur les 7 derniers jours (joueurs sans RPE à part).
    const parJoueur = new Map()
    for (const r of rpe7j) {
      const v = intensiteRpe(r)?.valeur
      if (v == null) continue
      if (!parJoueur.has(r.joueur_id)) parJoueur.set(r.joueur_id, [])
      parJoueur.get(r.joueur_id).push(v)
    }
    const nomJ = id => { const j = (joueursData || []).find(x => x.id === id); return j ? `${j.nom} ${j.prenom?.[0] || ''}.` : '?' }
    setRpeParJoueur([...parJoueur.entries()].map(([id, v]) => {
      const m = moyenne(v)
      return { label: `${nomJ(id)} (${v.length})`, value: parseFloat(m.toFixed(1)), color: m >= 8 ? 'var(--danger)' : m >= 6 ? '#D85A30' : m >= 4 ? 'var(--warning)' : 'var(--success)' }
    }).sort((a, b) => b.value - a.value))
    setSansRpe7j((joueursData || []).filter(j => !parJoueur.has(j.id)))

    // Résultats
    const matchResults = (statsData || []).map(s => s.buts_marques > s.buts_encaisses ? 'V' : s.buts_marques === s.buts_encaisses ? 'N' : 'D')
    setStatsMatchs({ victoires: matchResults.filter(r => r === 'V').length, nuls: matchResults.filter(r => r === 'N').length, defaites: matchResults.filter(r => r === 'D').length, serie: matchResults.slice(0, 5) })
    // Toutes équipes confondues, « 3 défaites de suite » n'aurait pas de sens.
    const serieAlerte = uneSeuleEquipe(statsData.map(s => s.evenements)) ? matchResults : []

    // Alertes — calcul partagé avec BottomNav.jsx (cf. lib/alertes.js) pour que le
    // badge du menu "Plus" pointe sur exactement les mêmes alertes qu'ici.
    const { alertes: alertList, alertesCollectives: collAlertes } = computeAlertes({ rpeData, joueursData, matchResults: serieAlerte, absencesData, nonConvoqueSet })
    setAlertes(alertList.slice(0, 6))
    setAlertesCollectives(collAlertes)
    setNbAlertes(alertList.length + collAlertes.length)

    // ===== AUJOURD'HUI / À FAIRE =====
    const now = new Date()
    const dans7j = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
    const il3j = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString()

    const [
      { data: eventsMatchs7j },
      { data: eventsRecents },
    ] = await Promise.all([
      desMatchs(supabase.from('evenements').select('*').eq('type', 'match'))
        .gte('date_heure', now.toISOString()).lte('date_heure', dans7j)
        .order('date_heure', { ascending: true }),
      supabase.from('evenements').select('id,type,titre,equipe,date_heure')
        .lte('date_heure', now.toISOString()).gte('date_heure', il3j),
    ])

    // Séances récentes que le responsable n'a pas pointées (moins de 10 présences : des
    // joueurs ont pu répondre d'eux-mêmes) et RPE manquants : présents d'une séance, convoqués d'un
    // match. Le Footbar est facultatif, donc pas compté.
    let presencesAReporter = [], rpeManquants = 0
    const eventIdsRecents = (eventsRecents || []).map(e => e.id)
    if (eventIdsRecents.length > 0) {
      const [{ data: rpesFaits }, { data: presRecentes }, { data: convocsRecentes }] = await Promise.all([
        toutLire(() => supabase.from('rpe').select('joueur_id, evenement_id').in('evenement_id', eventIdsRecents)),
        toutLire(() => supabase.from('presences').select('joueur_id, evenement_id, statut').in('evenement_id', eventIdsRecents)),
        toutLire(() => supabase.from('convocations').select('joueur_id, evenement_id').eq('convoque', true).in('evenement_id', eventIdsRecents)),
      ])
      const parEvenement = lignes => {
        const m = new Map(eventIdsRecents.map(id => [id, new Set()]))
        for (const l of lignes || []) m.get(l.evenement_id)?.add(l.joueur_id)
        return m
      }
      const presents = parEvenement((presRecentes || []).filter(p => p.statut === 'present' || p.statut === 'exterieur'))
      const ctx = {
        joueurs: joueursData, presents, convoques: parEvenement(convocsRecentes),
        absents: parEvenement((presRecentes || []).filter(p => p.statut === 'absent' || p.statut === 'blesse')),
      }
      const rpeFaits = parEvenement(rpesFaits), saisies = parEvenement((presRecentes || []).filter(p => p.statut && p.statut !== 'inconnu'))
      presencesAReporter = eventsRecents.filter(e => e.type === 'seance' && saisies.get(e.id).size < 10)
      for (const ev of eventsRecents) {
        if (ev.type !== 'match' && !presents.get(ev.id).size) continue // présences pas encore reportées
        rpeManquants += attendus(ev, ctx).filter(j => !rpeFaits.get(ev.id).has(j.id)).length
      }
    }

    // Matchs à venir (7j) sans aucune convocation envoyée
    let convocationsManquantes = []
    if (eventsMatchs7j?.length) {
      const matchIds = eventsMatchs7j.map(e => e.id)
      const { data: convocsExistantes } = await supabase.from('convocations')
        .select('evenement_id').in('evenement_id', matchIds)
      const idsAvecConvoc = new Set((convocsExistantes || []).map(c => c.evenement_id))
      convocationsManquantes = eventsMatchs7j.filter(e => !idsAvecConvoc.has(e.id))
    }

    if (perime()) return
    setAujourdhui({ presencesAReporter, rpeManquants, convocationsManquantes })
    setLoading(false)
  }


  return (
    <div style={{ padding: 12 }}>
      <PageHeader title="Dashboard" />

      <FiltreGroupe valeur={equipe} onChange={setEquipe} />

      {loading ? <Spinner /> : (
        <>
          {/* AUJOURD'HUI / À FAIRE */}
          {(() => {
            const items = []
            feuillesACompleter.forEach(f => items.push({
              icon: ClipboardList, label: `Feuille de match — ${f.event?.titre || ''}${suffixeEquipe(f.event)}`,
              sub: `${f.faites}/${f.total} étapes faites · ${f.etapes.filter(e => e.obligatoire && !e.fait).map(e => e.label.toLowerCase()).join(', ')}`,
              action: () => navigate(`/match/${f.event.id}`), cat: 'purple'
            }))
            aujourdhui.presencesAReporter.forEach(ev => items.push({
              icon: HelpCircle, label: `Présences à reporter — ${ev.titre}`,
              sub: format(parseISO(ev.date_heure), 'EEE d MMM', { locale: fr }), action: () => navigate(`/presences/${ev.id}`), cat: 'amber'
            }))
            if (aujourdhui.rpeManquants > 0) items.push({
              icon: FileText, label: 'RPE à relancer',
              sub: `${aujourdhui.rpeManquants} formulaire(s) manquant(s)`, action: () => navigate('/rpe'), cat: 'rose'
            })
            aujourdhui.convocationsManquantes.forEach(ev => items.push({
              icon: Send, label: `Convocation à envoyer — ${ev.titre}${suffixeEquipe(ev)}`,
              sub: format(parseISO(ev.date_heure), 'EEE d MMM', { locale: fr }),
              action: () => navigate(`/convocations/${ev.id}`), cat: 'blue'
            }))

            return (
              <Card style={{ marginBottom: 14 }}>
                <p style={{ fontSize: 13, fontWeight: 700, marginBottom: items.length ? 8 : 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ClipboardCheck size={15} color={'var(--primary)'} /> Aujourd'hui
                </p>
                {items.length === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircle2 size={14} /> Tout est à jour
                  </p>
                ) : items.map((it, i) => (
                  <ListRow key={i} icon={it.icon} label={it.label} sublabel={it.sub}
                    iconColor={CAT_COLORS[it.cat]?.color} iconBg={CAT_COLORS[it.cat]?.bg}
                    onClick={it.action} last={i === items.length - 1} />
                ))}
              </Card>
            )
          })()}

          {/* STAT RPE MANQUANTS */}
          {nbAlertes > 0 && (
            <div onClick={() => navigate('/rpe')} style={{
              background: 'var(--danger-bg)', border: `0.5px solid ${'var(--danger)'}55`,
              borderRadius: THEME.radiusMd, padding: '10px 14px', marginBottom: 12,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer'
            }}>
              <div>
                <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={14} /> {Math.max(0, (alertes.length + alertesCollectives.length) - alertesTraitees.length)} point(s) à surveiller
                </p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Dont joueurs sans RPE et surcharges</p>
              </div>
              <ArrowRight size={18} color={'var(--danger)'} />
            </div>
          )}

          {/* SUIVI DES RETOURS (RPE / Footbar) par événement */}
          <SuiviRetoursCard />

          {/* RACCOURCIS RAPIDES */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginBottom: 14 }}>
            {[
              { icon: Calendar, label: 'Agenda', action: () => navigate('/calendrier'), cat: 'blue' },
              { icon: Users, label: 'Joueurs', action: () => navigate('/joueurs'), cat: 'violet' },
              { icon: BarChart3, label: 'Stats matchs', action: () => navigate('/stats-matchs'), cat: 'purple' },
              { icon: Heart, label: 'RPE équipe', action: () => navigate('/rpe'), cat: 'rose' },
            ].map(({ icon, label, action, cat }) => (
              <button key={label} onClick={action} style={{
                background: 'var(--bg-card)', border: `0.5px solid ${'var(--border)'}`,
                borderRadius: THEME.radiusMd, padding: '12px 4px',
                cursor: 'pointer', textAlign: 'center',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6
              }}>
                <IconTile icon={icon} size={17} tileSize={32} color={CAT_COLORS[cat].color} bg={CAT_COLORS[cat].bg} />
                <div style={{ fontSize: 9, color: 'var(--text-secondary)', lineHeight: 1.2 }}>{label}</div>
              </button>
            ))}
          </div>

          {/* Prochain événement */}
          {prochainEvent && (
            <div style={{ background: 'var(--gradient)', borderRadius: 12, padding: '10px 14px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,.7)' }}>Prochain événement</p>
                <p style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>{prochainEvent.titre}{suffixeEquipe(prochainEvent)}</p>
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,.7)' }}>
                  {format(parseISO(prochainEvent.date_heure), "EEE d MMM · HH'h'mm", { locale: fr })}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {prochainEvent.type === 'match' && (
                  <button onClick={() => navigate(`/convocations/${prochainEvent.id}`)}
                    style={{ padding: '6px 10px', background: 'rgba(255,255,255,.2)', border: 'none', borderRadius: 8, color: '#fff', fontSize: 11, cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Send size={12} /> Convoquer
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ALERTES */}
          {(() => {
            const alertesCollFiltrees = alertesCollectives.filter(a => !alertesTraitees.includes(alertKey(a)))
            const alertesFiltrees = alertes.filter(a => !alertesTraitees.includes(alertKey(a, a.joueurId)))
            const totalVisible = alertesCollFiltrees.length + alertesFiltrees.length

            return totalVisible > 0 ? (
              <div style={{ background: 'var(--danger-bg)', border: `0.5px solid ${'var(--danger)'}55`, borderRadius: THEME.radiusLg, padding: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={14} /> {totalVisible} point(s) à surveiller
                  </p>
                  <button onClick={() => marquerToutTraite(alertesCollectives, alertes)}
                    style={{ fontSize: 10, color: 'var(--danger)', background: 'var(--danger-bg)', border: 'none', borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontWeight: 600 }}>
                    Tout traiter
                  </button>
                </div>
                {alertesCollFiltrees.length > 0 && <>
                  <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>Équipe</p>
                  {alertesCollectives.map((a) => {
                    const key = alertKey(a)
                    if (alertesTraitees.includes(key)) return null
                    return <AlertCard key={key} {...a} navigate={navigate} onTraite={() => marquerTraite(key)} />
                  })}
                </>}
                {alertesFiltrees.length > 0 && <>
                  <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6, marginTop: alertesCollFiltrees.length > 0 ? 10 : 0 }}>Individuel</p>
                  {alertes.map((a) => {
                    const key = alertKey(a, a.joueurId)
                    if (alertesTraitees.includes(key)) return null
                    return <AlertCard key={key} {...a} navigate={navigate} onTraite={() => marquerTraite(key)} />
                  })}
                </>}
              </div>
            ) : (
              <div style={{ background: 'var(--success-bg)', border: `0.5px solid ${'var(--success)'}55`, borderRadius: THEME.radiusMd, padding: 12, marginBottom: 14 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={15} /> Aucune alerte — tout va bien !
                </p>
              </div>
            )
          })()}

          {/* Métriques */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8, marginBottom: 12 }}>
            {[
              { label: 'Intensité moy.', value: metrics.intensite7j === '—' ? '—' : `${metrics.intensite7j}/10`, sub: '7 derniers jours · effort déclaré', color: 'var(--primary)' },
              { label: 'Engagement moy.', value: `${metrics.presence}%`, sub: 'Ce mois · présent + extérieur', color: metrics.presence >= 80 ? 'var(--success)' : 'var(--warning)' },
              { label: 'Dist. moy. match', value: `${metrics.distMoy} km`, sub: 'Footbar', color: 'var(--primary)' },
              { label: 'Buts / match', value: metrics.butsMoy, sub: labelSaison(), color: 'var(--primary)' },
            ].map(m => <StatTile key={m.label} {...m} />)}
          </div>

          {/* Résultats */}
          {statsMatchs.serie.length > 0 && (
            <Card>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Résultats récents</p>
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                {statsMatchs.serie.map((r, i) => (
                  <div key={i} style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: r === 'V' ? 'var(--success-bg)' : r === 'N' ? 'var(--warning-bg)' : 'var(--danger-bg)',
                    color: r === 'V' ? 'var(--success)' : r === 'N' ? 'var(--warning)' : 'var(--danger)',
                    fontSize: 12, fontWeight: 700 }}>{r}</div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
                <span style={{ color: 'var(--success)' }}>{statsMatchs.victoires}V</span>
                <span style={{ color: 'var(--warning)' }}>{statsMatchs.nuls}N</span>
                <span style={{ color: 'var(--danger)' }}>{statsMatchs.defaites}D</span>
              </div>
            </Card>
          )}

          {/* Évolution RPE */}
          {rpeEvolution.length >= 2 && (
            <Card>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={14} color={'var(--primary)'} /> Intensité de l'effort — par semaine
              </p>
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: -6, marginBottom: 8 }}>Moyenne des intensités déclarées par les joueurs (0 à 10). La charge complète est dans Analyse → Charge hebdomadaire.</p>
              <LineChart data={rpeEvolution} color={'var(--primary)'} />
            </Card>
          )}

          {/* Évolution présences */}
          {presenceEvolution.length >= 2 && (
            <Card>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={14} color={'var(--primary)'} /> Présence aux entraînements — par semaine
              </p>
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: -6, marginBottom: 8 }}>% de l'effectif présent (ou en travail extérieur) aux séances. Un joueur sans réponse compte absent ; les blessés sont retirés de l'effectif.</p>
              <LineChart data={presenceEvolution} color={'var(--primary)'} />
            </Card>
          )}

          {/* RPE par item */}
          <Card>
            <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>Ressenti de l'équipe — 7 derniers jours</p>
            <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 10 }}>Moyenne des réponses aux questions du RPE (sur 5), sur les {rpeParItemNb} réponses de la semaine.</p>
            <BarChart data={rpeParItem} maxValue={5} />
          </Card>

          {/* RPE par joueur */}
          {(rpeParJoueur.length > 0 || sansRpe7j.length > 0) && (
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <p style={{ fontSize: 13, fontWeight: 600 }}>Intensité par joueur — 7 derniers jours</p>
                <button onClick={() => navigate('/joueurs')} style={{ fontSize: 11, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer' }}>
                  Voir tous →
                </button>
              </div>
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: -6, marginBottom: 8 }}>Intensité moyenne déclarée (0 à 10) ; entre parenthèses, le nombre de RPE remplis.</p>
              <BarChart data={rpeParJoueur} maxValue={10} />
              {sansRpe7j.length > 0 && (
                <p style={{ fontSize: 11, color: 'var(--danger)', marginTop: 8 }}>
                  Aucun RPE ces 7 jours ({sansRpe7j.length}) : {sansRpe7j.map(j => `${j.prenom} ${j.nom?.[0] || ''}.`).join(', ')}
                </p>
              )}
            </Card>
          )}

          <button onClick={() => navigate('/joueurs')} style={{
            width: '100%', padding: 14, background: 'var(--bg-card)',
            border: `0.5px solid ${'var(--border)'}`, borderRadius: THEME.radiusMd,
            fontSize: 13, color: 'var(--primary)', fontWeight: 600, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
          }}><Users size={15} /> Voir les fiches joueurs <ArrowRight size={14} /></button>
        </>
      )}
    </div>
  )
}
