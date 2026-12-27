import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useEquipeVue } from '../hooks/useEquipeVue'
import FiltreGroupe from '../components/FiltreGroupe'
import { matchDeLEquipe, suffixeEquipe } from '../lib/groupes'
import { resumeTab } from '../lib/tirsAuBut'
import { Card, PageHeader, Spinner } from '../components/UI'
import { THEME } from '../theme'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { BarChart3, Goal, Shield, Clock } from 'lucide-react'
import { pointsChampionnat } from '../lib/resultats'

export default function DashboardStatsPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState(null)
  const [matchs, setMatchs] = useState([])
  const [equipe, setEquipe] = useEquipeVue()
  const demande = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- recharge quand l'équipe change
  useEffect(() => { loadStats() }, [equipe])

  async function loadStats() {
    const n = ++demande.current
    setLoading(true)
    const { data: tous } = await supabase
      .from('stats_collectives')
      .select('*, evenements(titre, date_heure, match_type, equipe, type)')
      .order('created_at', { ascending: false })

    if (n !== demande.current) return
    const data = (tous || []).filter(m => matchDeLEquipe(m.evenements, equipe))
    setStats(null)

    // Filtrer les matchs de préparation pour les stats globales
    const dataOfficiels = (data || []).filter(m => m.evenements?.match_type !== 'preparation')
    const dataPrepa = (data || []).filter(m => m.evenements?.match_type === 'preparation')
    setMatchs(data || [])

    if (dataOfficiels.length || data?.length) {
      const useData = dataOfficiels.length ? dataOfficiels : data
      const nbMatchs = useData.length
      const victoires = useData.filter(s => (s.buts_marques || 0) > (s.buts_encaisses || 0)).length
      const nuls = useData.filter(s => (s.buts_marques || 0) === (s.buts_encaisses || 0)).length
      const defaites = useData.filter(s => (s.buts_marques || 0) < (s.buts_encaisses || 0)).length
      const totalButs = useData.reduce((s,r) => s+(r.buts_marques||0), 0)
      const totalEnc = useData.reduce((s,r) => s+(r.buts_encaisses||0), 0)
      const nbPrepa = dataPrepa.length

      // Points : championnat uniquement (cf. lib/resultats.js, partagé avec le Bilan de saison).
      const { hasChampionnat, pts } = pointsChampionnat(useData)

      // Buts marqués par type
      const butMarqueAP = useData.reduce((s,r) => s+(r.but_marque_attaque_placee||0), 0)
      const butMarqueCA = useData.reduce((s,r) => s+(r.but_marque_contre_attaque||0), 0)
      const butMarqueCorner = useData.reduce((s,r) => s+(r.but_marque_corner||0), 0)
      const butMarquePen = useData.reduce((s,r) => s+(r.but_marque_penalty||0), 0)
      const butMarqueCF = useData.reduce((s,r) => s+(r.but_marque_coup_franc||0), 0)

      // Buts encaissés par type
      const butEncAP = useData.reduce((s,r) => s+(r.but_enc_attaque_placee||0), 0)
      const butEncCA = useData.reduce((s,r) => s+(r.but_enc_contre_attaque||0), 0)
      const butEncCorner = useData.reduce((s,r) => s+(r.but_enc_corner||0), 0)
      const butEncPen = useData.reduce((s,r) => s+(r.but_enc_penalty||0), 0)
      const butEncCF = useData.reduce((s,r) => s+(r.but_enc_coup_franc||0), 0)

      // Buts par période (marqués)
      const periodes = ['0_15','15_30','30_45','45_60','60_75','75_90']
      const butsParPeriode = periodes.map(p => useData.reduce((s,r) => s+(r[`buts_${p}`]||0), 0))
      const butsEncParPeriode = periodes.map(p => useData.reduce((s,r) => s+(r[`buts_enc_${p}`]||0), 0))

      setStats({
        nbMatchs, victoires, nuls, defaites, pts, hasChampionnat, totalButs, totalEnc, nbPrepa,
        butMarqueAP, butMarqueCA, butMarqueCorner, butMarquePen, butMarqueCF,
        butEncAP, butEncCA, butEncCorner, butEncPen, butEncCF,
        butsParPeriode, butsEncParPeriode
      })
    }
    setLoading(false)
  }

  const periodeLabels = ['0-15\'', '15-30\'', '30-45\'', '45-60\'', '60-75\'', '75-90\'']

  return (
    <div style={{ padding: 12 }}>
      <PageHeader title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><BarChart3 size={18} /> Bilan des matchs</span>} />

      <FiltreGroupe valeur={equipe} onChange={setEquipe} />

      {loading ? <Spinner /> : !stats ? (
        <Card><p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>Aucune stat de match enregistrée.</p></Card>
      ) : (
        <>
          {/* Résultats globaux */}
          <div style={{ background: 'var(--gradient)', borderRadius: 16, padding: '14px', marginBottom: 14 }}>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,.7)', textAlign: 'center', marginBottom: 10 }}>
              {stats.nbMatchs} matchs officiels{stats.nbPrepa > 0 ? ` · ${stats.nbPrepa} prépa. (non comptés)` : ''}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: stats.hasChampionnat ? 'repeat(4,1fr)' : 'repeat(3,1fr)', gap: 8 }}>
              {[
                ...(stats.hasChampionnat ? [['Pts', stats.pts, '#FFD700']] : []),
                ['V', stats.victoires, '#4ADE80'],
                ['N', stats.nuls, '#FCD34D'],
                ['D', stats.defaites, '#F87171'],
              ].map(([lbl, val, color]) => (
                <div key={lbl} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 24, fontWeight: 800, color }}>{val}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,.7)' }}>{lbl}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginTop: 10, fontSize: 12 }}>
              <span style={{ color: '#4ADE80', display: 'flex', alignItems: 'center', gap: 4 }}><Goal size={12} /> {stats.totalButs} buts marqués</span>
              <span style={{ color: '#F87171', display: 'flex', alignItems: 'center', gap: 4 }}><Shield size={12} /> {stats.totalEnc} encaissés</span>
            </div>
          </div>

          {/* Buts marqués par type */}
          <Card>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--success)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}><Goal size={14} /> Buts marqués par type</p>
            {[
              ['Attaque placée', stats.butMarqueAP],
              ['Contre-attaque', stats.butMarqueCA],
              ['Corner', stats.butMarqueCorner],
              ['Pénalty', stats.butMarquePen],
              ['Coup-franc', stats.butMarqueCF],
            ].map(([label, val]) => {
              const pct = stats.totalButs > 0 ? Math.round(val/stats.totalButs*100) : 0
              return (
                <div key={label} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                    <span>{label}</span>
                    <span style={{ fontWeight: 600, color: 'var(--success)' }}>{val} but(s) ({pct}%)</span>
                  </div>
                  <div style={{ height: 7, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 4, background: 'var(--success)', width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </Card>

          {/* Buts encaissés par type */}
          <Card>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--danger)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}><Shield size={14} /> Buts encaissés par type</p>
            {[
              ['Attaque placée', stats.butEncAP],
              ['Contre-attaque', stats.butEncCA],
              ['Corner', stats.butEncCorner],
              ['Pénalty', stats.butEncPen],
              ['Coup-franc', stats.butEncCF],
            ].map(([label, val]) => {
              const pct = stats.totalEnc > 0 ? Math.round(val/stats.totalEnc*100) : 0
              return (
                <div key={label} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                    <span>{label}</span>
                    <span style={{ fontWeight: 600, color: 'var(--danger)' }}>{val} but(s) ({pct}%)</span>
                  </div>
                  <div style={{ height: 7, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 4, background: 'var(--danger)', width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </Card>

          {/* Buts par période */}
          <Card>
            <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={14} color={'var(--primary)'} /> Buts par période</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 4 }}>
              {periodeLabels.map((label, i) => {
                const marques = stats.butsParPeriode[i]
                const enc = stats.butsEncParPeriode[i]
                const maxVal = Math.max(1, ...stats.butsParPeriode, ...stats.butsEncParPeriode)
                return (
                  <div key={label} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
                    <div style={{ display: 'flex', gap: 2, justifyContent: 'center', alignItems: 'flex-end', height: 50 }}>
                      <div style={{ width: 8, background: 'var(--success)', borderRadius: 2, height: `${marques/maxVal*100}%`, minHeight: marques > 0 ? 4 : 0 }} />
                      <div style={{ width: 8, background: 'var(--danger)', borderRadius: 2, height: `${enc/maxVal*100}%`, minHeight: enc > 0 ? 4 : 0 }} />
                    </div>
                    <div style={{ fontSize: 9, color: 'var(--success)', marginTop: 2 }}>{marques}</div>
                    <div style={{ fontSize: 9, color: 'var(--danger)' }}>{enc}</div>
                  </div>
                )
              })}
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 8, fontSize: 10 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--success)', display: 'inline-block' }} /> Marqués</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--danger)', display: 'inline-block' }} /> Encaissés</span>
            </div>
          </Card>

          {/* Liste matchs */}
          <Card>
            <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Résultats détaillés</p>
            {matchs.map(m => {
              const v = (m.buts_marques||0) > (m.buts_encaisses||0)
              const n = (m.buts_marques||0) === (m.buts_encaisses||0)
              return (
                <div key={m.id} onClick={() => navigate(`/stats/${m.evenement_id}`)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '0.5px solid var(--bg-secondary)', cursor: 'pointer' }}>
                  <div>
                    <p style={{ fontSize: 12, fontWeight: 600 }}>
                  {m.evenements?.match_type === 'preparation' && <span style={{ fontSize: 9, background: 'var(--primary-bg)', color: 'var(--primary)', borderRadius: 4, padding: '1px 4px', marginRight: 4 }}>Prépa</span>}
                  {m.evenements?.match_type === 'coupe' && <span style={{ fontSize: 9, background: 'var(--warning-bg)', color: 'var(--warning)', borderRadius: 4, padding: '1px 4px', marginRight: 4 }}>Coupe</span>}
                  {m.evenements?.titre}{suffixeEquipe(m.evenements)}
                </p>
                    <p style={{ fontSize: 10, color: 'var(--text-muted)' }}>{m.evenements?.date_heure ? format(parseISO(m.evenements.date_heure), 'd MMM yyyy', { locale: fr }) : ''}</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{m.buts_marques}-{m.buts_encaisses}</span>
                    {resumeTab(m) && (
                      <span style={{ fontSize: 10, fontWeight: 600, color: resumeTab(m).qualifie ? 'var(--success)' : 'var(--danger)' }}>
                        TAB {resumeTab(m).marques}-{resumeTab(m).encaisses}
                      </span>
                    )}
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
                      background: v ? 'var(--success-bg)' : n ? 'var(--warning-bg)' : 'var(--danger-bg)',
                      color: v ? 'var(--success)' : n ? 'var(--warning)' : 'var(--danger)' }}>
                      {v ? 'V' : n ? 'N' : 'D'}
                    </span>
                  </div>
                </div>
              )
            })}
          </Card>
        </>
      )}
    </div>
  )
}
