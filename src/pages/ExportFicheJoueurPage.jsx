import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/UI'
import { THEME } from '../theme'
import { ArrowLeft, Printer } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computePresenceBreakdown } from '../lib/presenceStats'
import { labelSaison, bornesSaison, titularisations as compterTitularisations } from '../lib/saison'
import { debutSaisonJoueur } from '../lib/debutSaison'

export default function ExportFicheJoueurPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const printRef = useRef(null)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  useEffect(() => { loadData() }, [id])

  async function loadData() {
    setLoading(true)
    // Bornées à la saison en cours (comme le laisse entendre l'en-tête "Saison
    // 2026/2027" du document exporté) — sans ça, stats/RPE/présences remontaient sur
    // tout l'historique du joueur, y compris des saisons précédentes, en contradiction
    // avec le libellé affiché en haut du PDF.
    const { debut, fin } = bornesSaison()
    const [
      { data: joueur },
      { data: stats },
      { data: rpe },
      { data: blessures },
      { data: objJoueur },
      { data: presences },
      deb,
    ] = await Promise.all([
      supabase.from('joueurs').select('*').eq('id', id).single(),
      supabase.from('stats_match').select('*, evenements!inner(match_type, date_heure)').eq('joueur_id', id)
        .gte('evenements.date_heure', debut).lte('evenements.date_heure', fin),
      supabase.from('rpe').select('*').eq('joueur_id', id).gte('created_at', debut).lte('created_at', fin).order('created_at', { ascending: false }).limit(20),
      supabase.from('blessures').select('*').eq('joueur_id', id).order('date_debut', { ascending: false }),
      supabase.from('objectifs_joueur').select('*').eq('joueur_id', id).maybeSingle(),
      supabase.from('presences').select('statut, evenements!inner(type, date_heure)').eq('joueur_id', id)
        .gte('evenements.date_heure', debut).lte('evenements.date_heure', fin),
      debutSaisonJoueur(id),
    ])

    // Calculs stats
    const officiels = (stats || []).filter(s => s.evenements?.match_type !== 'preparation')
    const totalButs = officiels.reduce((s,r) => s+(r.buts||0), deb.buts)
    const totalPD = officiels.reduce((s,r) => s+(r.passes_decisives||0), deb.passes)
    const titu = compterTitularisations(officiels)
    const titularisations = titu.connus ? titu.titulaire : '—'
    const tempsVals = officiels.map(s => s.temps_jeu).filter(v => v > 0)
    const tempsMoy = tempsVals.length ? Math.round(tempsVals.reduce((a,b) => a+b,0)/tempsVals.length) : 0
    const notes = officiels.map(s => s.note).filter(v => v > 0)
    const noteMoy = notes.length ? (notes.reduce((a,b) => a+b,0)/notes.length).toFixed(1) : '—'

    // RPE moyen
    const rpeVals = (rpe || []).map(r => {
      const items = [r.difficulte, r.fatigue, r.implication, r.motivation, r.perf_individuelle, r.perf_collective].filter(v => v != null)
      return items.length ? items.reduce((a,b) => a+b,0)/items.length : null
    }).filter(v => v !== null)
    const rpeMoy = rpeVals.length ? (rpeVals.reduce((a,b) => a+b,0)/rpeVals.length).toFixed(1) : '—'

    // Présences entraînements — taux d'engagement (présent + extérieur, blessures exclues)
    const presSeances = (presences || []).filter(p => p.evenements?.type === 'seance')
    const tauxPres = computePresenceBreakdown(presSeances).tauxEngagement ?? 0

    setData({ joueur, nbMatchs: officiels.length + deb.matchs, totalButs, totalPD, titularisations, tempsMoy, noteMoy, rpeMoy, tauxPres, blessures: blessures||[], objJoueur, nbRpe: (rpe||[]).length })
    setLoading(false)
  }

  function handlePrint() {
    window.print()
  }

  if (loading) return <div style={{ padding: 12 }}><Spinner /></div>
  if (!data) return null

  const { joueur, nbMatchs, totalButs, totalPD, titularisations, tempsMoy, noteMoy, rpeMoy, tauxPres, blessures, objJoueur } = data

  return (
    <>
      {/* Boutons non imprimés */}
      <div style={{ padding: '10px 12px', display: 'flex', gap: 8, background: 'var(--bg-secondary)', borderBottom: '0.5px solid var(--border)' }} className="no-print">
        <button onClick={() => navigate(-1)} style={{ padding: '7px 14px', borderRadius: 8, border: '0.5px solid var(--border)', background: 'var(--bg-card)', cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 5 }}><ArrowLeft size={13} /> Retour</button>
        <button onClick={handlePrint} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--gradient)', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}><Printer size={13} /> Imprimer / PDF</button>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center' }}>Sur iPhone : Partager → "Enregistrer en PDF"</p>
      </div>

      {/* Fiche imprimable */}
      <div ref={printRef} style={{ padding: '20px 24px', maxWidth: 680, margin: '0 auto', fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif' }}>

        {/* En-tête */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, paddingBottom: 16, borderBottom: '2px solid #1A3A6B' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {joueur.photo_url
              ? <img src={joueur.photo_url} style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '2px solid #1A3A6B' }} />
              : <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#1A3A6B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 700, color: '#fff' }}>
                  {joueur.nom?.[0]}{joueur.prenom?.[0]}
                </div>
            }
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: '#1A3A6B', margin: 0 }}>{joueur.nom} {joueur.prenom}</h1>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '4px 0' }}>{joueur.poste}{joueur.numero ? ` · N°${joueur.numero}` : ''}{joueur.groupe ? ` · Pôle ${joueur.groupe}` : ''}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>{joueur.date_naissance ? `Né le ${format(parseISO(joueur.date_naissance), 'd MMMM yyyy', { locale: fr })}` : ''}</p>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#1A3A6B' }}>FC PCL</p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Saison {labelSaison()}</p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{format(new Date(), 'd MMMM yyyy', { locale: fr })}</p>
          </div>
        </div>

        {/* Stats saison */}
        <section style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: '#1A3A6B', marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>⚽ Statistiques saison</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
            {[
              ['Matchs joués', nbMatchs],
              ['Titularisations', titularisations],
              ['Buts', totalButs],
              ['Passes déc.', totalPD],
              ['Tps jeu moy.', tempsMoy ? `${tempsMoy}'` : '—'],
              ['Note moyenne', noteMoy],
              ['RPE moyen', `${rpeMoy}/5`],
              ['Engagement entr.', `${tauxPres}%`],
            ].map(([label, val]) => (
              <div key={label} style={{ background: 'var(--bg-secondary)', borderRadius: 10, padding: '10px 8px', textAlign: 'center', border: '0.5px solid var(--border)' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#1A3A6B' }}>{val}</div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 3 }}>{label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Objectifs */}
        {objJoueur && (
          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#1A3A6B', marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>🎯 Objectifs & développement</h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              {/* Points forts */}
              {objJoueur.points_forts && Object.values(objJoueur.points_forts).some(v => v) && (
                <div>
                  <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--success)', marginBottom: 8 }}>✅ Points forts</p>
                  {[['💪', 'athletique', 'Athlétique'], ['🧠', 'tactique', 'Tactique'], ['⚽', 'technique', 'Technique'], ['🎯', 'mental', 'Mental']].map(([icon, key, label]) =>
                    objJoueur.points_forts[key] ? (
                      <div key={key} style={{ marginBottom: 6 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{icon} {label} : </span>
                        <span style={{ fontSize: 11, fontWeight: 500 }}>{objJoueur.points_forts[key]}</span>
                      </div>
                    ) : null
                  )}
                </div>
              )}

              {/* Axes amélioration */}
              {objJoueur.axes_amelioration && Object.values(objJoueur.axes_amelioration).some(v => v) && (
                <div>
                  <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--warning)', marginBottom: 8 }}>⚠️ Axes d'amélioration</p>
                  {[['💪', 'athletique', 'Athlétique'], ['🧠', 'tactique', 'Tactique'], ['⚽', 'technique', 'Technique'], ['🎯', 'mental', 'Mental']].map(([icon, key, label]) =>
                    objJoueur.axes_amelioration[key] ? (
                      <div key={key} style={{ marginBottom: 6 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{icon} {label} : </span>
                        <span style={{ fontSize: 11, fontWeight: 500 }}>{objJoueur.axes_amelioration[key]}</span>
                      </div>
                    ) : null
                  )}
                </div>
              )}
            </div>

            {/* Objectifs perso */}
            {(objJoueur.obj_perso_1 || objJoueur.obj_perso_2 || objJoueur.obj_perso_3) && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>🏆 Objectifs personnels saison</p>
                {[objJoueur.obj_perso_1, objJoueur.obj_perso_2, objJoueur.obj_perso_3].filter(Boolean).map((obj, i) => (
                  <p key={i} style={{ fontSize: 11, margin: '3px 0', paddingLeft: 12 }}>• {obj}</p>
                ))}
              </div>
            )}

            {/* Bilan */}
            {(objJoueur.bilan_obj_perso_atteints !== null || objJoueur.bilan_commentaire) && (
              <div style={{ background: 'var(--bg-secondary)', borderRadius: 10, padding: 12, border: '0.5px solid var(--border)' }}>
                <p style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>📋 Bilan de saison</p>
                {objJoueur.bilan_obj_perso_atteints !== null && (
                  <p style={{ fontSize: 11, marginBottom: 4 }}>
                    Objectifs personnels atteints : <strong>{objJoueur.bilan_obj_perso_atteints ? '✅ Oui' : '❌ Non'}</strong>
                  </p>
                )}
                {objJoueur.bilan_obj_collectifs_atteints !== null && (
                  <p style={{ fontSize: 11, marginBottom: 4 }}>
                    Objectifs collectifs atteints : <strong>{objJoueur.bilan_obj_collectifs_atteints ? '✅ Oui' : '❌ Non'}</strong>
                  </p>
                )}
                {objJoueur.bilan_axes_saison_prochaine && (
                  <p style={{ fontSize: 11, marginBottom: 4 }}>Axes saison prochaine : {objJoueur.bilan_axes_saison_prochaine}</p>
                )}
                {objJoueur.bilan_commentaire && (
                  <p style={{ fontSize: 11, fontStyle: 'italic', color: 'var(--text-secondary)', marginTop: 6 }}>"{objJoueur.bilan_commentaire}"</p>
                )}
              </div>
            )}
          </section>
        )}

        {/* Blessures */}
        {blessures.length > 0 && (
          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#1A3A6B', marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>🤕 Historique blessures</h2>
            {blessures.map(b => (
              <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '0.5px solid var(--bg-secondary)', fontSize: 12 }}>
                <div>
                  <span style={{ fontWeight: 600 }}>{b.zone || b.type}</span>
                  <span style={{ color: 'var(--text-secondary)', marginLeft: 8 }}>{b.gravite}</span>
                </div>
                <div style={{ color: 'var(--text-muted)' }}>
                  {b.date_debut ? format(parseISO(b.date_debut), 'd MMM yyyy', { locale: fr }) : '—'}
                  {b.date_retour_effective ? ` → ${format(parseISO(b.date_retour_effective), 'd MMM yyyy', { locale: fr })}` : ' → En cours'}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Signature */}
        <div style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
          <div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 24 }}>Signature du joueur</p>
            <div style={{ width: 180, borderBottom: '1px solid #000' }} />
          </div>
          <div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 24 }}>Signature du coach</p>
            <div style={{ width: 180, borderBottom: '1px solid #000' }} />
          </div>
        </div>
        <p style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'center', marginTop: 16 }}>FC PCL · Plouagat Châtelaudren Lanrodec · Saison {labelSaison()}</p>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { margin: 0; }
        }
      `}</style>
    </>
  )
}
