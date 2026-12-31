import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { Table2, Download, ArrowUp, ArrowDown, Bandage } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lireDebutSaison } from '../lib/debutSaison'
import { toutLire } from '../lib/toutLire'
import { bornesSaison, labelSaison } from '../lib/saison'
import { toCSV, downloadCSV } from '../lib/csv'
import { COLONNES, GROUPES, lignesEffectif, syntheseEffectif, comparer, trierLignes, formater, agesMoyens } from '../lib/statsEffectif'
import { useAuth } from '../hooks/useAuth'
import { Card, PageHeader, Spinner } from '../components/UI'
import FiltreGroupe from '../components/FiltreGroupe'
import { CAT_COLORS } from '../theme'

const FILTRES_MATCH = [
  ['officiels', 'Matchs officiels'],
  ['championnat', 'Championnat'],
  ['coupe', 'Coupe'],
  ['preparation', 'Préparation'],
  ['tous', 'Tous les matchs'],
]

const BORD = '0.5px solid var(--border)'
const select = {
  padding: '8px 10px', borderRadius: 10, border: BORD, background: 'var(--bg-card)',
  color: 'var(--text-primary)', fontSize: 12, flex: '1 1 150px', minWidth: 0,
}
const cellule = { padding: '7px 8px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }
// Première colonne figée au défilement horizontal.
const figee = fond => ({ position: 'sticky', left: 0, zIndex: 1, background: fond, textAlign: 'left', borderRight: BORD })

export default function TableauEffectifPage() {
  const navigate = useNavigate()
  const { isCoach } = useAuth()
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [filtreMatch, setFiltreMatch] = useState('officiels')
  const [poste, setPoste] = useState('tous')
  const [equipeChoisie, setEquipeChoisie] = useState('tous')
  const [groupe, setGroupe] = useState('tout')
  const [tri, setTri] = useState({ cle: 'nom', desc: false })

  useEffect(() => {
    let actif = true
    async function charger() {
      const { debut, fin } = bornesSaison()
      // Tables lues en entier : lignesEffectif ne garde que les événements de la saison.
      const lire = (table, champs) => toutLire(() => supabase.from(table).select(champs))
      const requetes = {
        joueurs: supabase.from('joueurs').select('id, nom, prenom, poste, numero, groupe, date_naissance, taille, poids, vma, fc_max, fc_repos').eq('archive', false).order('nom'),
        evenements: supabase.from('evenements').select('id, type, match_type, equipe, date_heure, duree_min').gte('date_heure', debut).lte('date_heure', fin),
        convocations: lire('convocations', 'joueur_id, evenement_id, convoque'),
        stats: lire('stats_match', 'joueur_id, evenement_id, note, temps_jeu, buts, passes_decisives, titulaire, carton_jaune, carton_rouge, penaltys_marques, penaltys_rates'),
        debuts: lireDebutSaison(),
        collectif: supabase.from('stats_collectives').select('evenement_id, tab_tireurs').not('tab_tireurs', 'is', null),
        notesCoach: lire('rpe_coach', 'joueur_id, evenement_id, note_globale, perf_individuelle, investissement, consignes, qualite_technique'),
        footbar: lire('footbar', 'joueur_id, evenement_id, distance_km, sprint_max, sprints, distance_hi, ballons_touches, nb_passes, nb_tirs'),
        presences: lire('presences', 'joueur_id, evenement_id, statut, groupe'),
        rpe: lire('rpe', 'joueur_id, evenement_id, intensite, difficulte, fatigue, implication, motivation, perf_individuelle, perf_collective'),
        forme: lire('forme_joueur', 'joueur_id, evenement_id, forme'),
        blessures: supabase.from('blessures').select('joueur_id, date_debut, date_retour_effective'),
        poids: toutLire(() => supabase.from('suivi_poids').select('joueur_id, poids, date_mesure'), { cles: ['joueur_id', 'date_mesure'] }),
      }
      const cles = Object.keys(requetes)
      const res = await Promise.all(Object.values(requetes))
      if (!actif) return
      // Une seule lecture en échec fausserait le tableau : on l'annonce au lieu d'afficher des « — ».
      const ko = res.findIndex(r => r.error)
      if (ko >= 0) { setErreur(`${cles[ko]} : ${res[ko].error.message}`); return }
      setDonnees({ ...Object.fromEntries(cles.map((k, i) => [k, res[i].data || []])), debutSaison: debut })
    }
    charger().catch(e => actif && setErreur(e.message))
    return () => { actif = false }
  }, [])

  const lignes = useMemo(() => (donnees ? lignesEffectif(donnees, { filtreMatch, debutSaison: donnees.debutSaison, equipe: equipeChoisie }) : []), [donnees, filtreMatch, equipeChoisie])
  const equipe = useMemo(() => syntheseEffectif(lignes), [lignes])
  const ages = useMemo(() => agesMoyens(donnees?.joueurs || []), [donnees])
  const postes = useMemo(() => [...new Set(lignes.map(l => l.joueur.poste).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')), [lignes])

  const visibles = trierLignes(poste === 'tous' ? lignes : lignes.filter(l => l.joueur.poste === poste), tri.cle, tri.desc)
  const equipesDebut = [...new Set((donnees?.debuts || []).map(d => d.equipe))].filter(e => equipeChoisie === 'tous' || e === equipeChoisie).sort()
  const utilises = visibles.filter(l => l.valeurs.matchs > 0).length
  const synthesePoste = poste === 'tous' ? null : syntheseEffectif(visibles)
  const groupes = groupe === 'tout' ? GROUPES : GROUPES.filter(g => g.cle === groupe)
  const colonnes = groupes.flatMap(g => COLONNES.filter(c => c.groupe === g.cle))
  const debutGroupe = new Set(groupes.map(g => COLONNES.find(c => c.groupe === g.cle).cle))
  const bordure = c => (debutGroupe.has(c.cle) ? { borderLeft: '1.5px solid var(--border)' } : {})

  // Premier clic : du plus grand au plus petit (A→Z pour le nom), second clic : l'inverse.
  const trier = cle => setTri(t => (t.cle === cle ? { cle, desc: !t.desc } : { cle, desc: cle !== 'nom' }))
  const fleche = cle => tri.cle === cle && (tri.desc ? <ArrowDown size={10} /> : <ArrowUp size={10} />)
  const triAria = cle => (tri.cle !== cle ? 'none' : tri.desc ? 'descending' : 'ascending')

  function exporter() {
    const nb = (c, v, dec) => (v == null ? '' : formater(c, v, dec))
    const ligneMoy = (titre, s) => ['', titre, '', ...COLONNES.map(c => nb(c, s.moyennes[c.cle], Math.max(1, c.dec || 0)))]
    downloadCSV(toCSV(
      ['N°', 'Joueur', 'Poste', ...COLONNES.map(c => `${GROUPES.find(g => g.cle === c.groupe).label} - ${c.label}`)],
      [
        ...visibles.map((l, i) => [i + 1, `${l.joueur.nom} ${l.joueur.prenom || ''}`.trim(), l.joueur.poste, ...COLONNES.map(c => nb(c, l.valeurs[c.cle]))]),
        ...(synthesePoste ? [ligneMoy(`Moyenne ${poste}`, synthesePoste)] : []),
        ligneMoy('Moyenne équipe', equipe),
        ['', 'Total équipe', '', ...COLONNES.map(c => nb(c, equipe.totaux[c.cle]))],
      ],
    ), `FCPCL_effectif_${equipeChoisie === 'tous' ? '' : `${equipeChoisie}_`}${filtreMatch}_${format(new Date(), 'dd-MM-yyyy')}.csv`)
  }

  const ligneSynthese = (titre, valeurs, { fond, dec1 = false, gras = 700 }) => (
    <tr>
      <th scope="row" style={{ ...cellule, ...figee(fond), fontWeight: gras, borderBottom: BORD }}>{titre}</th>
      {colonnes.map(c => (
        <td key={c.cle} style={{ ...cellule, ...bordure(c), background: fond, fontWeight: gras, borderBottom: BORD }}>
          {formater(c, valeurs[c.cle], dec1 ? Math.max(1, c.dec || 0) : c.dec)}
        </td>
      ))}
    </tr>
  )

  return (
    <div style={{ padding: 12 }}>
      <PageHeader title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Table2 size={18} /> Tableau de l'effectif</span>}
        action={isCoach && donnees && (
          <button onClick={exporter} style={{ padding: '7px 12px', borderRadius: 10, border: BORD, background: 'var(--bg-card)', color: 'var(--primary)', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Download size={13} /> Excel (CSV)
          </button>
        )} />

      {erreur ? (
        <Card><p style={{ fontSize: 13, color: 'var(--danger)' }}>Erreur de chargement — {erreur}</p></Card>
      ) : !donnees ? <Spinner /> : donnees.joueurs.length === 0 ? (
        <Card><p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aucun joueur dans l'effectif.</p></Card>
      ) : (
        <>
          <FiltreGroupe valeur={equipeChoisie} onChange={setEquipeChoisie} style={{ marginBottom: 8 }} />
          {/* Une case par bouton du filtre, juste au-dessus. */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 10, textAlign: 'center' }}>
            {Object.entries(ages).map(([g, a]) => (
              <div key={g} title={`Date de naissance connue pour ${a.connus} joueur(s) sur ${a.total}`} style={{ flex: 1, minWidth: 0, padding: '6px 2px', borderRadius: 10, background: 'var(--bg-secondary)' }}>
                <p style={{ fontSize: 10, color: 'var(--text-muted)' }}>{g === 'tous' ? 'Âge moyen' : `Âge ${g}`}</p>
                <p style={{ fontSize: 15, fontWeight: 700 }}>{a.moyenne == null ? '—' : a.moyenne.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</p>
                <p style={{ fontSize: 9, color: 'var(--text-muted)' }}>{a.connus}/{a.total} dates</p>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <select aria-label="Matchs pris en compte" value={filtreMatch} onChange={e => setFiltreMatch(e.target.value)} style={select}>
              {FILTRES_MATCH.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select aria-label="Poste" value={poste} onChange={e => setPoste(e.target.value)} style={select}>
              <option value="tous">Tous les postes</option>
              {postes.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 10 }}>
            {[{ cle: 'tout', label: 'Tout' }, ...GROUPES].map(g => {
              const actif = groupe === g.cle
              return (
                <button key={g.cle} onClick={() => setGroupe(g.cle)} aria-pressed={actif} style={{
                  padding: '6px 11px', borderRadius: 20, fontSize: 11, whiteSpace: 'nowrap', cursor: 'pointer', flexShrink: 0,
                  border: `1px solid ${actif ? 'var(--primary)' : 'var(--border)'}`,
                  background: actif ? 'var(--primary-bg)' : 'transparent',
                  color: actif ? 'var(--primary)' : 'var(--text-secondary)', fontWeight: actif ? 700 : 500,
                }}>{g.label}</button>
              )
            })}
          </div>

          <p style={{ fontSize: 12, marginBottom: 8 }}>
            <b>{visibles.length}</b> joueur{visibles.length > 1 ? 's' : ''} dans la liste, dont <b>{utilises}</b> utilisé{utilises > 1 ? 's' : ''} en match{equipeChoisie === 'tous' ? '' : ` avec la ${equipeChoisie}`}
          </p>

          {equipesDebut.length > 0 && !['coupe', 'preparation'].includes(filtreMatch) && (
            <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 8 }}>
              Équipe {equipesDebut.join(', ')} : matchs, buts, passes et cartons du début de saison repris de SportEasy, sans temps de jeu ni titularisations.
            </p>
          )}

          {/* Sur grand écran, le tableau déborde du cadre de l'appli pour montrer plus de colonnes. */}
          <div style={{ width: 'min(100vw - 24px, 1700px)', marginLeft: '50%', transform: 'translateX(-50%)' }}>
            <div style={{ overflow: 'auto', maxHeight: '72vh', border: BORD, borderRadius: 12, background: 'var(--bg-card)' }}>
              <table style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: 12, color: 'var(--text-primary)' }}>
                <thead style={{ position: 'sticky', top: 0, zIndex: 3 }}>
                  <tr>
                    <th style={{ ...figee('var(--bg-card)'), zIndex: 4 }} />
                    {groupes.map(g => (
                      <th key={g.cle} scope="colgroup" colSpan={COLONNES.filter(c => c.groupe === g.cle).length} style={{
                        background: CAT_COLORS[g.cat].bg, color: CAT_COLORS[g.cat].color, fontSize: 11, fontWeight: 700,
                        padding: '6px 8px', textAlign: 'left', borderLeft: '1.5px solid var(--border)', whiteSpace: 'nowrap',
                      }}><span style={{ position: 'sticky', left: 174 }}>{g.label}</span></th>
                    ))}
                  </tr>
                  <tr>
                    <th aria-sort={triAria('nom')} style={{ ...figee('var(--bg-card)'), zIndex: 4, borderBottom: BORD, verticalAlign: 'bottom', padding: 0 }}>
                      <button onClick={() => trier('nom')} style={{ border: 'none', background: 'none', padding: '6px 8px', fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, width: 158, paddingLeft: 32 }}>
                        Joueur {fleche('nom')}
                      </button>
                    </th>
                    {colonnes.map(c => (
                      <th key={c.cle} aria-sort={triAria(c.cle)} style={{ background: 'var(--bg-card)', borderBottom: BORD, verticalAlign: 'bottom', padding: 0, ...bordure(c) }}>
                        <button onClick={() => trier(c.cle)} style={{ border: 'none', background: 'none', padding: '6px 8px', minWidth: 78, width: '100%', fontSize: 10, lineHeight: 1.25, textAlign: 'right', fontWeight: tri.cle === c.cle ? 700 : 500, color: tri.cle === c.cle ? 'var(--primary)' : 'var(--text-secondary)', cursor: 'pointer' }}>
                          {c.label} {fleche(c.cle)}
                        </button>
                      </th>
                    ))}
                  </tr>
                  {ligneSynthese('Moyenne équipe', equipe.moyennes, { fond: 'var(--primary-bg)', dec1: true })}
                  {synthesePoste && ligneSynthese(`Moyenne ${poste}`, synthesePoste.moyennes, { fond: 'var(--bg-secondary)', dec1: true, gras: 600 })}
                </thead>
                <tbody>
                  {visibles.map((l, i) => (
                    <tr key={l.joueur.id}>
                      <th scope="row" style={{ ...cellule, ...figee('var(--bg-card)'), padding: 0, borderBottom: BORD }}>
                        <button onClick={() => navigate(`/joueurs/${l.joueur.id}`)} style={{ border: 'none', background: 'none', padding: '6px 8px', cursor: 'pointer', textAlign: 'left', width: 158, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 18, flexShrink: 0, textAlign: 'right', fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>{i + 1}</span>
                          <span style={{ minWidth: 0 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.joueur.nom} {l.joueur.prenom?.[0] ? `${l.joueur.prenom[0]}.` : ''}</span>
                            {l.blesse && <Bandage size={11} color="var(--warning)" aria-label="Blessé" style={{ flexShrink: 0 }} />}
                          </span>
                          <span style={{ display: 'block', fontSize: 10, fontWeight: 400, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.joueur.poste || '—'}</span>
                          </span>
                        </button>
                      </th>
                      {colonnes.map(c => {
                        const v = l.valeurs[c.cle]
                        const pos = comparer(c, v, equipe.moyennes[c.cle])
                        return (
                          <td key={c.cle} style={{
                            ...cellule, ...bordure(c), borderBottom: BORD,
                            color: v == null ? 'var(--text-muted)' : pos === 'mieux' ? 'var(--success)' : pos === 'moins' ? 'var(--danger)' : 'inherit',
                            fontWeight: pos ? 600 : 400,
                          }}>
                            {pos && <span aria-label={pos === 'mieux' ? 'mieux que la moyenne' : 'moins bien que la moyenne'} style={{ fontSize: 8, marginRight: 3 }}>{pos === 'mieux' ? '▲' : '▼'}</span>}
                            {formater(c, v)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>{ligneSynthese('Total équipe', equipe.totaux, { fond: 'var(--bg-secondary)' })}</tfoot>
              </table>
            </div>
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5, marginTop: 10 }}>
            <p><b style={{ color: 'var(--success)' }}>▲</b> mieux et <b style={{ color: 'var(--danger)' }}>▼</b> moins bien que la moyenne de l'équipe, à partir de 10 % d'écart. Touche un titre de colonne pour trier, un nom pour ouvrir la fiche. Le numéro suit l'ordre affiché.</p>
            <p>Âge moyen : selon le groupe habituel de chaque joueur, sans ceux dont la date de naissance manque.</p>
            {equipeChoisie !== 'tous' && <p><b>Groupe {equipeChoisie} :</b> matchs, notes, RPE et Footbar réalisés avec ce groupe, y compris par un joueur d'un autre groupe. Présences, charge et blessures restent celles de toute la saison du joueur.</p>}
            <p>Saison {labelSaison()}, joueurs non archivés. Matchs officiels = tous sauf la préparation. « — » : aucune donnée, le joueur n'entre pas dans la moyenne de la colonne. Le choix des matchs s'applique aux matchs, tirs, notes du coach et Footbar en match.</p>
          </div>
        </>
      )}
    </div>
  )
}
