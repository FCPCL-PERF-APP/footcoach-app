import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useEquipeVue } from '../hooks/useEquipeVue'
import FiltreGroupe from '../components/FiltreGroupe'
import { matchDeLEquipe } from '../lib/groupes'
import { lireDebutSaison } from '../lib/debutSaison'
import { toutLire } from '../lib/toutLire'
import { bornesSaison } from '../lib/saison'
import { Card, PageHeader, Spinner } from '../components/UI'
import { THEME } from '../theme'
import { Trophy, Goal, Target, BarChart3, ClipboardList, Clock, Footprints, Gamepad2 } from 'lucide-react'

const MEDALS = ['🥇', '🥈', '🥉']

function Top5({ title, icon: Icon, data, valueKey, valueSuffix = '' }) {
  const top5 = data.slice(0, 5)
  const max = top5[0]?.[valueKey] || 1
  return (
    <Card>
      <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}><Icon size={14} color={'var(--primary)'} /> {title}</p>
      {top5.length === 0 ? (
        <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>Pas encore de données.</p>
      ) : (
        top5.map((item, i) => (
          <div key={item.joueur_id} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: i < 3 ? 18 : 14, width: 24, textAlign: 'center' }}>
                  {i < 3 ? MEDALS[i] : `${i+1}.`}
                </span>
                <div>
                  <p style={{ fontSize: 12, fontWeight: 600 }}>{item.nom} {item.prenom}</p>
                  <p style={{ fontSize: 10, color: 'var(--text-muted)' }}>{item.poste || '—'}</p>
                </div>
              </div>
              <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--primary)' }}>
                {typeof item[valueKey] === 'number' ? item[valueKey].toFixed(item[valueKey] % 1 !== 0 ? 1 : 0) : item[valueKey]}{valueSuffix}
              </span>
            </div>
            <div style={{ height: 6, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 4, background: i === 0 ? '#FFD700' : i === 1 ? '#C0C0C0' : i === 2 ? '#CD7F32' : 'var(--primary)', width: `${item[valueKey]/max*100}%` }} />
            </div>
          </div>
        ))
      )}
    </Card>
  )
}

export default function ClassementButeursPage() {
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('buts')
  const [equipe, setEquipe] = useEquipeVue()
  const demande = useRef(0)
  const [classements, setClassements] = useState({
    buteurs: [], passeurs: [], titularisations: [],
    tempsJeu: [], matchsJoues: [], distanceMoyMatch: []
  })

  // eslint-disable-next-line react-hooks/exhaustive-deps -- recharge quand l'équipe change
  useEffect(() => { loadData() }, [equipe])

  async function loadData() {
    const n = ++demande.current
    setLoading(true)
    const { debut, fin } = bornesSaison()
    const { data: eventsSaisonIds } = await supabase.from('evenements').select('id')
      .gte('date_heure', debut).lte('date_heure', fin)
    const idsSaison = (eventsSaisonIds || []).map(e => e.id)

    const [{ data: stats }, { data: footbar }, { data: joueurs }, { data: debuts }] = await Promise.all([
      toutLire(() => supabase.from('stats_match')
        .select('*, joueurs(id,nom,prenom,poste), evenements(match_type, equipe)').in('evenement_id', idsSaison)),
      toutLire(() => supabase.from('footbar')
        .select('joueur_id, distance_km, evenements(type, equipe)').in('evenement_id', idsSaison)),
      supabase.from('joueurs').select('id,nom,prenom,poste'),
      lireDebutSaison(),
    ])

    if (n !== demande.current) return
    const jMap = {}
    ;(joueurs || []).forEach(j => { jMap[j.id] = j })

    // Filtrer matchs officiels (pas prépa)
    const statsOfficiels = (stats || []).filter(s => s.evenements?.match_type !== 'preparation' && matchDeLEquipe(s.evenements, equipe))

    // Agrégation par joueur
    const agg = {}
    const ligne = id => (agg[id] ||= { joueur_id: id, ...jMap[id], buts: 0, pd: 0, titularisations: 0, tempsTotal: 0, nbMatchs: 0, tempsJeuVals: [] })
    ;(debuts || []).filter(d => equipe === 'tous' || d.equipe === equipe).forEach(d => {
      const l = ligne(d.joueur_id)
      l.buts += d.buts; l.pd += d.passes; l.nbMatchs += d.matchs
    })
    statsOfficiels.forEach(s => {
      const id = s.joueur_id
      ligne(id)
      agg[id].buts += s.buts || 0
      agg[id].pd += s.passes_decisives || 0
      if (s.titulaire) agg[id].titularisations++
      if (s.temps_jeu > 0) { agg[id].tempsTotal += s.temps_jeu; agg[id].tempsJeuVals.push(s.temps_jeu) }
      agg[id].nbMatchs++
    })

    // Distance moyenne en match (footbar)
    const distAgg = {}
    ;(footbar || []).filter(f => f.evenements?.type === 'match' && matchDeLEquipe(f.evenements, equipe)).forEach(f => {
      const id = f.joueur_id
      if (!distAgg[id]) distAgg[id] = { joueur_id: id, ...jMap[id], distances: [] }
      if (f.distance_km > 0) distAgg[id].distances.push(f.distance_km)
    })

    const sort = (arr, key) => [...arr].sort((a, b) => b[key] - a[key])
    const aggArr = Object.values(agg)

    setClassements({
      buteurs: sort(aggArr.filter(a => a.buts > 0), 'buts').map(a => ({...a, buts: a.buts})),
      passeurs: sort(aggArr.filter(a => a.pd > 0), 'pd').map(a => ({...a, pd: a.pd})),
      titularisations: sort(aggArr.filter(a => a.titularisations > 0), 'titularisations'),
      tempsJeu: sort(
        aggArr.filter(a => a.tempsJeuVals.length > 0).map(a => ({
          ...a, tempsMoy: Math.round(a.tempsTotal / a.tempsJeuVals.length)
        })),
        'tempsMoy'
      ),
      matchsJoues: sort(aggArr.filter(a => a.nbMatchs > 0), 'nbMatchs'),
      distanceMoyMatch: sort(
        Object.values(distAgg).filter(d => d.distances.length > 0).map(d => ({
          ...d, distMoy: parseFloat((d.distances.reduce((a,b) => a+b,0)/d.distances.length).toFixed(1))
        })),
        'distMoy'
      )
    })

    setLoading(false)
  }

  const tabs = [
    { key: 'buts',     icon: Goal, label: 'Buteurs' },
    { key: 'pd',       icon: Target, label: 'Passeurs' },
    { key: 'stats',    icon: BarChart3, label: 'Stats' },
  ]

  return (
    <div style={{ padding: 12 }}>
      <PageHeader title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Trophy size={18} /> Classements</span>} />

      <FiltreGroupe valeur={equipe} onChange={setEquipe} />

      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        {tabs.map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
            flex: 1, padding: '6px 4px', borderRadius: 8, fontSize: 11, cursor: 'pointer',
            border: '0.5px solid var(--border)',
            background: activeTab === t.key ? 'var(--primary-bg)' : 'transparent',
            color: activeTab === t.key ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === t.key ? 600 : 400,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5
          }}><t.icon size={12} /> {t.label}</button>
        ))}
      </div>

      <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 10 }}>
        * Saison en cours · matchs de championnat et de coupe uniquement (préparation exclus)
      </p>

      {loading ? <Spinner /> : (
        <>
          {activeTab === 'buts' && (
            <>
              <Top5 title="Top buteurs" icon={Goal} data={classements.buteurs} valueKey="buts" valueSuffix=" but(s)" />
              <Top5 title="Top passeurs" icon={Target} data={classements.passeurs} valueKey="pd" valueSuffix=" PD" />
            </>
          )}
          {activeTab === 'pd' && (
            <Top5 title="Top passeurs décisifs" icon={Target} data={classements.passeurs} valueKey="pd" valueSuffix=" PD" />
          )}
          {activeTab === 'stats' && (
            <>
              <Top5 title="Titularisations" icon={ClipboardList} data={classements.titularisations} valueKey="titularisations" valueSuffix=" tit." />
              <Top5 title="Temps de jeu moyen" icon={Clock} data={classements.tempsJeu} valueKey="tempsMoy" valueSuffix="'" />
              <Top5 title="Distance moy. en match" icon={Footprints} data={classements.distanceMoyMatch} valueKey="distMoy" valueSuffix=" km" />
              <Top5 title="Matchs joués" icon={Gamepad2} data={classements.matchsJoues} valueKey="nbMatchs" valueSuffix=" match(s)" />
            </>
          )}
        </>
      )}
    </div>
  )
}
