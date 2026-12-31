import { describe, it, expect } from 'vitest'
import { COLONNES, GROUPES, lignesEffectif, syntheseEffectif, comparer, trierLignes, joursArret, formater, agesMoyens } from './statsEffectif'

const maintenant = new Date('2026-12-20T12:00:00Z')
const debutSaison = '2026-07-01T00:00:00Z'
const evenements = [
  { id: 'c1', type: 'match', match_type: 'championnat', date_heure: '2026-10-04T13:00:00Z' },
  { id: 'k1', type: 'match', match_type: 'coupe', date_heure: '2026-10-11T13:00:00Z' },
  { id: 'p1', type: 'match', match_type: 'preparation', date_heure: '2026-08-10T13:00:00Z' },
  { id: 's1', type: 'seance', date_heure: '2026-12-15T19:00:00Z' },
  { id: 's2', type: 'seance', date_heure: '2026-12-17T19:00:00Z' },
]
const donnees = {
  evenements,
  joueurs: [
    { id: 'a', nom: 'Alpha', taille: 180, poids: 81, fc_max: 50, date_naissance: '2000-12-25' },
    { id: 'b', nom: 'Bravo' },
    { id: 'z', nom: 'Zoulou' },
  ],
  convocations: [
    { joueur_id: 'a', evenement_id: 'c1', convoque: true }, { joueur_id: 'b', evenement_id: 'c1', convoque: true },
    { joueur_id: 'z', evenement_id: 'c1', convoque: false },
  ],
  stats: [
    { joueur_id: 'a', evenement_id: 'c1', buts: 2, passes_decisives: 1, temps_jeu: 90, titulaire: true, note: 8, penaltys_marques: 1, penaltys_rates: 1 },
    { joueur_id: 'a', evenement_id: 'k1', buts: 0, passes_decisives: 0, temps_jeu: 45, titulaire: false, note: null, carton_jaune: true },
    { joueur_id: 'a', evenement_id: 'p1', buts: 5, temps_jeu: 90, titulaire: true },
    { joueur_id: 'b', evenement_id: 'c1', buts: 0, passes_decisives: 0, temps_jeu: 90, titulaire: true, note: 6 },
  ],
  collectif: [{ evenement_id: 'k1', tab_tireurs: [{ joueur_id: 'a', reussi: true }] }],
  notesCoach: [{ joueur_id: 'a', evenement_id: 'k1', note_globale: 3 }],
  footbar: [
    { joueur_id: 'a', evenement_id: 'c1', distance_km: 10, sprint_max: 30, sprints: 0 },
    { joueur_id: 'a', evenement_id: 'k1', distance_km: 6, sprint_max: 28, sprints: 12 },
    { joueur_id: 'a', evenement_id: 's1', distance_km: 5 },
  ],
  presences: [
    { joueur_id: 'a', evenement_id: 's1', statut: 'present' }, { joueur_id: 'a', evenement_id: 's2', statut: 'absent' },
    { joueur_id: 'b', evenement_id: 's1', statut: 'present' },
  ],
  rpe: [{ joueur_id: 'a', evenement_id: 's1', intensite: 6, motivation: 4 }, { joueur_id: 'a', evenement_id: 'c1', difficulte: 4, motivation: 5 }],
  blessures: [{ joueur_id: 'b', date_debut: '2026-12-10', date_retour_effective: null }, { joueur_id: 'b', date_debut: '2026-01-01', date_retour_effective: '2026-02-01' }],
  poids: [{ joueur_id: 'a', poids: 80, date_mesure: '2026-11-01' }, { joueur_id: 'a', poids: 79, date_mesure: '2026-09-01' }],
  forme: [{ joueur_id: 'a', evenement_id: 's1', forme: 'bien' }],
}
const calcul = (filtreMatch = 'officiels') => Object.fromEntries(lignesEffectif(donnees, { filtreMatch, debutSaison, maintenant }).map(l => [l.joueur.id, l]))

describe('définition des colonnes', () => {
  it('clés uniques, groupes connus, et chaque colonne est calculée', () => {
    expect(new Set(COLONNES.map(c => c.cle)).size).toBe(COLONNES.length)
    const groupes = new Set(GROUPES.map(g => g.cle))
    const { valeurs } = calcul().a
    for (const c of COLONNES) {
      expect([c.cle, groupes.has(c.groupe)]).toEqual([c.cle, true])
      expect([c.cle, c.cle in valeurs]).toEqual([c.cle, true])
    }
    expect(Object.keys(valeurs).sort()).toEqual(COLONNES.map(c => c.cle).sort())
  })
})

describe('lignesEffectif', () => {
  it('matchs officiels : préparation exclue', () => {
    expect(calcul().a.valeurs).toMatchObject({ convocs: 1, matchs: 2, titu: 1, rempl: 1, tpsTotal: 135, tpsMoy: 67.5, buts: 2, passes: 1, butsPasses: 3, decisif90: 2, jaunes: 1, rouges: 0 })
  })
  it('filtre par type de match', () => {
    expect(calcul('tous').a.valeurs.buts).toBe(7)
    expect(calcul('preparation').a.valeurs.buts).toBe(5)
    expect(calcul('coupe').a.valeurs).toMatchObject({ matchs: 1, buts: 0, tabTires: 1, penTires: null })
  })
  it('note : match non noté ignoré, repli sur la note du coach', () => {
    expect(calcul().a.valeurs.note).toBe(7) // 8 en championnat, 3/5 → 6 en coupe
    expect(calcul('championnat').a.valeurs.note).toBe(8)
  })
  it('pénaltys et tirs au but', () => {
    expect(calcul().a.valeurs).toMatchObject({ penMarques: 1, penTires: 2, tabMarques: 1, tabTires: 1 })
    expect(calcul().a.valeurs.tirsPct).toBeCloseTo(66.67, 1)
    expect(calcul().b.valeurs.tirsPct).toBeNull()
  })
  it('Footbar : matchs et séances séparés, zéros non renseignés ignorés', () => {
    expect(calcul().a.valeurs).toMatchObject({ fmNb: 2, fmDist: 8, fmDistTot: 16, fmSprintMax: 30, fmSprints: 12, feNb: 1, feDist: 5 })
    expect(calcul().b.valeurs.fmDist).toBeNull()
  })
  it('présences, réponses manquantes et RPE attendus', () => {
    expect(calcul().a.valeurs).toMatchObject({ present: 1, absent: 1, sansReponse: 0, engagement: 50, rpeNb: 2, rpeTaux: 100, intensite: 7, motivation: 4.5 })
    expect(calcul().b.valeurs).toMatchObject({ present: 1, sansReponse: 1, rpeNb: 0, rpeTaux: 0 })
  })
  it('blessures de la saison et physique', () => {
    expect(calcul().b.valeurs).toMatchObject({ blessNb: 1, blessJours: 11 })
    expect(calcul().b.blesse).toBe(true)
    expect(calcul().a.valeurs).toMatchObject({ poids: 80, age: 25, fcMax: 200, formeBien: 1, blessNb: 0 })
  })
  it('joueur sans match : pas de faux zéro dans les moyennes', () => {
    expect(calcul().z.valeurs).toMatchObject({ matchs: 0, convocs: 0, buts: null, note: null, charge7: null })
  })
})

describe('synthèse, comparaison et tri', () => {
  const lignes = Object.values(calcul())
  const col = cle => COLONNES.find(c => c.cle === cle)
  it('moyenne sur les seuls joueurs ayant la donnée, total si pertinent', () => {
    const { moyennes, totaux } = syntheseEffectif(lignes)
    expect(moyennes.buts).toBe(1) // a: 2, b: 0, z ignoré
    expect(totaux.buts).toBe(2)
    expect(moyennes.note).toBe(6.5)
    expect(totaux.note).toBeNull()
  })
  it('sens de la comparaison', () => {
    expect(comparer(col('buts'), 2, 1)).toBe('mieux')
    expect(comparer(col('jaunes'), 2, 1)).toBe('moins')
    expect(comparer(col('note'), 6.6, 6.5)).toBeNull()
    expect(comparer(col('taille'), 190, 180)).toBeNull()
  })
  it('sans donnée toujours en bas', () => {
    expect(trierLignes(lignes, 'buts', true).map(l => l.joueur.id)).toEqual(['a', 'b', 'z'])
    expect(trierLignes(lignes, 'buts', false).map(l => l.joueur.id)).toEqual(['b', 'a', 'z'])
    expect(trierLignes(lignes, 'nom', false).map(l => l.joueur.id)).toEqual(['a', 'b', 'z'])
  })
  it('format et jours d\'arrêt', () => {
    expect(formater(col('note'), 6.54)).toBe('6,5')
    expect(formater(col('buts'), null)).toBe('—')
    expect(joursArret({ date_debut: '2026-06-01', date_retour_effective: '2026-07-11' }, debutSaison, maintenant)).toBe(10)
  })
})

describe('agesMoyens', () => {
  const J = [['A', '2000-12-25'], ['A', '2006-12-31'], ['B', '1986-01-01'], ['B', null], ['C', null]].map(([groupe, date_naissance]) => ({ groupe, date_naissance }))
  const r = agesMoyens(J, new Date('2026-12-27T12:00:00'))
  it('moyenne globale et par groupe, sans les dates inconnues', () => {
    expect(r.A).toEqual({ moyenne: 22.5, connus: 2, total: 2 }) // 26 et 19 ans
    expect(r.B).toEqual({ moyenne: 40, connus: 1, total: 2 })
    expect(r.tous).toMatchObject({ connus: 3, total: 5 })
    expect(r.tous.moyenne).toBeCloseTo(85 / 3)
  })
  it('groupe sans aucune date : pas de moyenne', () => {
    expect(r.C.moyenne).toBe(null)
    expect(r.D).toEqual({ moyenne: null, connus: 0, total: 0 })
  })
})

describe('filtre par équipe', () => {
  const d = {
    evenements: [
      { id: 'mA', type: 'match', match_type: 'championnat', equipe: 'A', date_heure: '2026-10-04T13:00:00Z' },
      { id: 'mB', type: 'match', match_type: 'championnat', equipe: 'B', date_heure: '2026-10-04T13:00:00Z' },
      { id: 's', type: 'seance', equipe: 'A', date_heure: '2026-12-15T19:00:00Z' },
    ],
    joueurs: [{ id: 'a', nom: 'Alpha', groupe: 'A' }, { id: 'b', nom: 'Bravo', groupe: 'B' }, { id: 'c', nom: 'Charlie', groupe: 'C' }],
    stats: [
      { joueur_id: 'b', evenement_id: 'mA', buts: 1, temps_jeu: 30 }, { joueur_id: 'b', evenement_id: 'mB', buts: 2, temps_jeu: 90 },
      { joueur_id: 'a', evenement_id: 'mA', buts: 0, temps_jeu: 90 },
    ],
    presences: [{ joueur_id: 'a', evenement_id: 's', statut: 'present', groupe: 'A' }, { joueur_id: 'b', evenement_id: 's', statut: 'present', groupe: 'A' }],
    rpe: [{ joueur_id: 'a', evenement_id: 's', intensite: 6 }, { joueur_id: 'b', evenement_id: 's', intensite: 8 }],
  }
  const pour = equipe => Object.fromEntries(lignesEffectif(d, { debutSaison, maintenant, equipe }).map(l => [l.joueur.id, l.valeurs]))
  it('équipe A : ses joueurs et ceux des autres groupes venus jouer ou s\'entraîner', () => {
    const A = pour('A')
    expect(Object.keys(A)).toEqual(['a', 'b'])
    expect(A.b).toMatchObject({ matchs: 1, buts: 1, intensite: 8, rpeTaux: 100, present: 1 })
  })
  it('équipe B : ses matchs en B, et toutes ses séances quel que soit le groupe du jour', () => {
    const B = pour('B')
    expect(Object.keys(B)).toEqual(['b'])
    expect(B.b).toMatchObject({ matchs: 1, buts: 2, intensite: 8, present: 1 })
  })
  it('sans filtre : total des équipes', () => {
    expect(pour('tous').b).toMatchObject({ matchs: 2, buts: 3 })
    expect(Object.keys(pour('tous'))).toEqual(['a', 'b', 'c'])
  })
})

describe('bilan de début de saison (totaux SportEasy)', () => {
  const debuts = [
    { joueur_id: 'a', equipe: 'C', matchs: 4, buts: 3, passes: 2, jaunes: 1, rouges: 0 },
    { joueur_id: 'a', equipe: 'D', matchs: 1, buts: 1, passes: 0, jaunes: 0, rouges: 0 },
    { joueur_id: 'z', equipe: 'D', matchs: 6, buts: 0, passes: 1, jaunes: 0, rouges: 1 },
  ]
  const lignes = opts => Object.fromEntries(lignesEffectif({ ...donnees, debuts }, { debutSaison, maintenant, ...opts }).map(l => [l.joueur.id, l.valeurs]))

  it("s'ajoute aux totaux sans toucher aux moyennes ni aux titularisations", () => {
    const { a } = lignes(), sans = calcul().a.valeurs
    expect(a).toMatchObject({ matchs: 7, buts: 6, passes: 3, butsPasses: 9, jaunes: 2, titu: 1, rempl: 1 })
    expect([a.tpsMoy, a.note, a.decisif90]).toEqual([sans.tpsMoy, sans.note, sans.decisif90])
  })
  it('joueur connu seulement par le bilan : titularisations et temps de jeu inconnus, pas zéro', () => {
    expect(lignes().z).toMatchObject({ matchs: 6, buts: 0, passes: 1, rouges: 1, titu: null, rempl: null, tpsTotal: null })
  })
  it('matchs importés sans composition : ni titulaire ni remplaçant, buts du bilan comptés par 90 min', () => {
    const d = {
      joueurs: [{ id: 'm', groupe: 'B' }],
      evenements: [1, 2].map(n => ({ id: `b${n}`, type: 'match', match_type: 'championnat', equipe: 'B', date_heure: `2026-10-0${n}T15:00:00Z` })),
      stats: [1, 2].map(n => ({ joueur_id: 'm', evenement_id: `b${n}`, temps_jeu: 90, buts: null, passes_decisives: 0, titulaire: null })),
      debuts: [{ joueur_id: 'm', equipe: 'B', matchs: 0, buts: 4, passes: 0, jaunes: 1, rouges: 0 }],
    }
    expect(lignesEffectif(d, { debutSaison, maintenant })[0].valeurs)
      .toMatchObject({ matchs: 2, buts: 4, jaunes: 1, titu: null, rempl: null, tpsMoy: 90, decisif90: 2 })
  })
  it('ne compte que pour son équipe, et jamais en coupe ou en préparation', () => {
    const d = lignes({ equipe: 'D' })
    expect(d.a).toMatchObject({ matchs: 1, buts: 1 })
    expect(d.z.matchs).toBe(6)
    expect(lignes({ filtreMatch: 'coupe' }).z.matchs).toBe(0)
    expect(lignes({ filtreMatch: 'championnat' }).z.matchs).toBe(6)
  })
})
