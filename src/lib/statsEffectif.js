// Tableau de l'effectif : toutes les stats de chaque joueur sur la saison, avec la
// moyenne et le total de l'équipe (calculs purs).
//
// Règle commune : une donnée absente vaut null (affichée « — ») et n'entre dans aucune
// moyenne. Les 0 des compteurs (buts, cartons...) comptent, eux, dès que le joueur a joué.
import { chargesDepuisRpe, indicateursJoueur, intensiteRpe } from './charge'
import { computePresenceBreakdown } from './presenceStats'
import { noteSur10 } from './feuilleMatch'
import { attendus } from './suiviRetours'
import { titularisations, totauxDebut } from './saison'
import { GROUPES_SENIORS, groupeHabituel, groupeSurEvenement } from './groupes'

const JOUR = 24 * 60 * 60 * 1000

export const GROUPES = [
  { cle: 'match',    label: 'Matchs',                cat: 'blue',   parMatch: true },
  { cle: 'tirs',     label: 'Pénaltys et tirs au but', cat: 'amber', parMatch: true },
  { cle: 'coach',    label: 'Notes du coach',        cat: 'violet', parMatch: true },
  { cle: 'footM',    label: 'Footbar en match',      cat: 'orange', parMatch: true },
  { cle: 'footE',    label: 'Footbar à l\'entraînement', cat: 'gold' },
  { cle: 'presence', label: 'Présence aux séances',  cat: 'teal' },
  { cle: 'rpe',      label: 'RPE du joueur',         cat: 'rose' },
  { cle: 'charge',   label: 'Charge',                cat: 'purple' },
  { cle: 'forme',    label: 'Forme déclarée',        cat: 'cyan' },
  { cle: 'blessure', label: 'Blessures',             cat: 'pink' },
  { cle: 'physique', label: 'Physique',              cat: 'slate' },
]

const footbar = (g, p) => [
  { cle: `${p}Nb`,       groupe: g, label: 'Sessions', total: true },
  { cle: `${p}Dist`,     groupe: g, label: 'Distance moy. (km)', dec: 1, sens: 1 },
  { cle: `${p}DistTot`,  groupe: g, label: 'Distance totale (km)', dec: 1, total: true },
  { cle: `${p}SprintMax`, groupe: g, label: 'Vitesse max (km/h)', dec: 1, sens: 1 },
  { cle: `${p}Sprints`,  groupe: g, label: 'Sprints moy.', dec: 1, sens: 1 },
  { cle: `${p}Hi`,       groupe: g, label: 'Haute intensité moy. (m)', sens: 1 },
  { cle: `${p}Ballons`,  groupe: g, label: 'Ballons moy.', dec: 1, sens: 1 },
  { cle: `${p}Passes`,   groupe: g, label: 'Passes moy.', dec: 1, sens: 1 },
  { cle: `${p}Tirs`,     groupe: g, label: 'Tirs moy.', dec: 1, sens: 1 },
]

// dec : décimales ; sens : 1 = plus haut est mieux, -1 = plus bas est mieux, absent =
// neutre (pas de comparaison) ; total : la somme de l'équipe a un sens.
export const COLONNES = [
  { cle: 'convocs',   groupe: 'match', label: 'Convocations', total: true },
  { cle: 'matchs',    groupe: 'match', label: 'Matchs', sens: 1, total: true },
  { cle: 'titu',      groupe: 'match', label: 'Titularisations', sens: 1, total: true },
  { cle: 'rempl',     groupe: 'match', label: 'Remplaçant', total: true },
  { cle: 'tpsTotal',  groupe: 'match', label: 'Temps de jeu total (min)', sens: 1, total: true },
  { cle: 'tpsMoy',    groupe: 'match', label: 'Temps de jeu moy. (min)', sens: 1 },
  { cle: 'buts',      groupe: 'match', label: 'Buts', sens: 1, total: true },
  { cle: 'passes',    groupe: 'match', label: 'Passes déc.', sens: 1, total: true },
  { cle: 'butsPasses', groupe: 'match', label: 'Buts + passes', sens: 1, total: true },
  { cle: 'decisif90', groupe: 'match', label: 'Buts + passes / 90 min', dec: 2, sens: 1 },
  { cle: 'jaunes',    groupe: 'match', label: 'Cartons jaunes', sens: -1, total: true },
  { cle: 'rouges',    groupe: 'match', label: 'Cartons rouges', sens: -1, total: true },

  { cle: 'penMarques', groupe: 'tirs', label: 'Pénaltys marqués', total: true },
  { cle: 'penTires',   groupe: 'tirs', label: 'Pénaltys tirés', total: true },
  { cle: 'tabMarques', groupe: 'tirs', label: 'TAB réussis', total: true },
  { cle: 'tabTires',   groupe: 'tirs', label: 'TAB tirés', total: true },
  { cle: 'tirsPct',    groupe: 'tirs', label: 'Réussite totale (%)', sens: 1 },

  { cle: 'note',      groupe: 'coach', label: 'Note moy. (/10)', dec: 1, sens: 1 },
  { cle: 'cPerf',     groupe: 'coach', label: 'Performance (/5)', dec: 1, sens: 1 },
  { cle: 'cInvest',   groupe: 'coach', label: 'Investissement (/5)', dec: 1, sens: 1 },
  { cle: 'cConsignes', groupe: 'coach', label: 'Consignes (/5)', dec: 1, sens: 1 },
  { cle: 'cTechnique', groupe: 'coach', label: 'Technique (/5)', dec: 1, sens: 1 },

  ...footbar('footM', 'fm'),
  ...footbar('footE', 'fe'),

  { cle: 'present',   groupe: 'presence', label: 'Présent', sens: 1, total: true },
  { cle: 'exterieur', groupe: 'presence', label: 'Extérieur', total: true },
  { cle: 'absent',    groupe: 'presence', label: 'Absent', sens: -1, total: true },
  { cle: 'blesse',    groupe: 'presence', label: 'Blessé', total: true },
  { cle: 'sansReponse', groupe: 'presence', label: 'Sans réponse', sens: -1, total: true },
  { cle: 'engagement', groupe: 'presence', label: 'Engagement (%)', sens: 1 },

  { cle: 'rpeNb',       groupe: 'rpe', label: 'RPE remplis', sens: 1, total: true },
  { cle: 'rpeTaux',     groupe: 'rpe', label: 'Taux de remplissage (%)', sens: 1 },
  { cle: 'intensite',   groupe: 'rpe', label: 'Intensité (/10)', dec: 1 },
  { cle: 'difficulte',  groupe: 'rpe', label: 'Difficulté (/5)', dec: 1 },
  { cle: 'fatigue',     groupe: 'rpe', label: 'Fatigue (/5)', dec: 1, sens: -1 },
  { cle: 'implication', groupe: 'rpe', label: 'Implication (/5)', dec: 1, sens: 1 },
  { cle: 'motivation',  groupe: 'rpe', label: 'Motivation (/5)', dec: 1, sens: 1 },
  { cle: 'perfIndiv',   groupe: 'rpe', label: 'Perf. individuelle (/5)', dec: 1, sens: 1 },
  { cle: 'perfColl',    groupe: 'rpe', label: 'Perf. collective (/5)', dec: 1, sens: 1 },

  { cle: 'chargeMoy', groupe: 'charge', label: 'Charge moy. / événement (UA)' },
  { cle: 'charge7',   groupe: 'charge', label: 'Charge 7 jours (UA)' },
  { cle: 'ratio',     groupe: 'charge', label: 'Ratio 7 j / 4 sem.', dec: 2 },
  { cle: 'monotonie', groupe: 'charge', label: 'Monotonie', dec: 2 },

  { cle: 'formeBien',    groupe: 'forme', label: 'Bien', total: true },
  { cle: 'formeMoyen',   groupe: 'forme', label: 'Moyen', total: true },
  { cle: 'formeFatigue', groupe: 'forme', label: 'Fatigué', total: true },

  { cle: 'blessNb',    groupe: 'blessure', label: 'Blessures', sens: -1, total: true },
  { cle: 'blessJours', groupe: 'blessure', label: 'Jours d\'arrêt', sens: -1, total: true },

  { cle: 'age',     groupe: 'physique', label: 'Âge' },
  { cle: 'taille',  groupe: 'physique', label: 'Taille (cm)' },
  { cle: 'poids',   groupe: 'physique', label: 'Poids (kg)', dec: 1 },
  { cle: 'imc',     groupe: 'physique', label: 'IMC', dec: 1 },
  { cle: 'vma',     groupe: 'physique', label: 'VMA (km/h)', dec: 1, sens: 1 },
  { cle: 'fcMax',   groupe: 'physique', label: 'FC max (bpm)' },
  { cle: 'fcRepos', groupe: 'physique', label: 'FC repos (bpm)' },
]

const nombres = v => v.filter(x => x != null && x !== '').map(Number).filter(Number.isFinite)
const somme = v => nombres(v).reduce((a, b) => a + b, 0)
const moyenne = v => { const n = nombres(v); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null }
const positifs = v => nombres(v).filter(x => x > 0)
const pct = (n, d) => (d > 0 ? n / d * 100 : null)

function parJoueur(lignes) {
  const m = new Map()
  for (const l of lignes || []) {
    if (!m.has(l.joueur_id)) m.set(l.joueur_id, [])
    m.get(l.joueur_id).push(l)
  }
  return id => m.get(id) || []
}

function parEvenement(lignes) {
  const m = new Map()
  for (const l of lignes || []) {
    if (!m.has(l.evenement_id)) m.set(l.evenement_id, new Set())
    m.get(l.evenement_id).add(l.joueur_id)
  }
  return m
}

// Types de match retenus. « officiels » = tout sauf préparation, comme les classements.
export function matchRetenu(ev, filtre) {
  if (ev?.type !== 'match') return false
  if (filtre === 'tous') return true
  if (filtre === 'officiels') return ev.match_type !== 'preparation'
  return ev.match_type === filtre
}

// Jours d'arrêt d'une blessure compris dans la saison (jusqu'au retour, sinon aujourd'hui).
export function joursArret(b, debutSaison, maintenant) {
  if (!b.date_debut) return 0
  const debut = Math.max(new Date(b.date_debut).getTime(), new Date(debutSaison).getTime())
  const fin = Math.min(b.date_retour_effective ? new Date(b.date_retour_effective).getTime() : maintenant.getTime(), maintenant.getTime())
  return Math.max(0, Math.round((fin - debut) / JOUR))
}

function ageA(dateNaissance, maintenant) {
  if (!dateNaissance) return null
  const n = new Date(dateNaissance)
  let a = maintenant.getFullYear() - n.getFullYear()
  if (maintenant.getMonth() < n.getMonth() || (maintenant.getMonth() === n.getMonth() && maintenant.getDate() < n.getDate())) a--
  return a >= 0 && a < 100 ? a : null
}

// Âge moyen de l'effectif ('tous') et de chaque groupe habituel : { moyenne, connus, total }.
export function agesMoyens(joueurs, maintenant = new Date()) {
  const calcul = liste => {
    const ages = nombres(liste.map(j => ageA(j.date_naissance, maintenant)))
    return { moyenne: moyenne(ages), connus: ages.length, total: liste.length }
  }
  return {
    tous: calcul(joueurs),
    ...Object.fromEntries(GROUPES_SENIORS.map(g => [g, calcul(joueurs.filter(j => groupeHabituel(j) === g))])),
  }
}

function statsFootbar(lignes, p) {
  const moy = k => moyenne(positifs(lignes.map(f => f[k])))
  const dist = positifs(lignes.map(f => f.distance_km))
  const vit = positifs(lignes.map(f => f.sprint_max))
  return {
    [`${p}Nb`]: lignes.length || null,
    [`${p}Dist`]: moyenne(dist), [`${p}DistTot`]: dist.length ? somme(dist) : null,
    [`${p}SprintMax`]: vit.length ? Math.max(...vit) : null,
    [`${p}Sprints`]: moy('sprints'), [`${p}Hi`]: moy('distance_hi'),
    [`${p}Ballons`]: moy('ballons_touches'), [`${p}Passes`]: moy('nb_passes'), [`${p}Tirs`]: moy('nb_tirs'),
  }
}

// Une ligne par joueur : { joueur, valeurs: { cleColonne: nombre | null } }.
// `evenements` : événements passés de la saison ; les autres listes sont les lignes brutes
// des tables, les lignes hors de ces événements sont ignorées.
//
// `equipe` (A-D) : ne garde que ce qui a été fait avec ce groupe (matchs de l'équipe, RPE,
// Footbar et forme des séances) et les joueurs de ce groupe ou y ayant joué ou travaillé. Pour
// une séance, un joueur compte dans son groupe habituel et dans son groupe du jour. Présences, charge, blessures et physique restent ceux du joueur entier.
export function lignesEffectif(d, { filtreMatch = 'officiels', debutSaison, maintenant = new Date(), equipe = 'tous' }) {
  const ev = new Map((d.evenements || []).map(e => [e.id, e]))
  const parId = new Map((d.joueurs || []).map(j => [j.id, j]))
  const groupeSeance = new Map((d.presences || []).filter(p => p.groupe).map(p => [`${p.evenement_id}:${p.joueur_id}`, p.groupe]))
  const duGroupe = (e, joueurId) => equipe === 'tous'
    || (e.type === 'seance' && groupeHabituel(parId.get(joueurId)) === equipe)
    || groupeSurEvenement(e, parId.get(joueurId), groupeSeance.get(`${e.id}:${joueurId}`)) === equipe
  const garder = (lignes, test) => (lignes || []).filter(l => ev.has(l.evenement_id) && test(ev.get(l.evenement_id)) && duGroupe(ev.get(l.evenement_id), l.joueur_id))
  const match = e => matchRetenu(e, filtreMatch)
  const seance = e => e.type === 'seance'

  const stats = parJoueur(garder(d.stats, match))
  // Bilan de début de saison : des matchs de championnat, connus seulement en total.
  const debuts = parJoueur(['tous', 'officiels', 'championnat'].includes(filtreMatch)
    ? (d.debuts || []).filter(l => equipe === 'tous' || l.equipe === equipe) : [])
  const convocs = parJoueur(garder(d.convocations, match).filter(c => c.convoque !== false))
  const notes = parJoueur(garder(d.notesCoach, match))
  const footM = parJoueur(garder(d.footbar, match))
  const footE = parJoueur(garder(d.footbar, seance))
  const presences = parJoueur((d.presences || []).filter(p => ev.get(p.evenement_id)?.type === 'seance'))
  const rpe = parJoueur(garder(d.rpe, () => true))
  const forme = parJoueur(garder(d.forme, () => true))
  const blessures = parJoueur(d.blessures)
  const pesees = parJoueur(d.poids)
  const charges = parJoueur(chargesDepuisRpe({ rpe: d.rpe || [], evenements: d.evenements || [], stats: d.stats || [] }))
  const tab = garder(d.collectif, match).flatMap(sc => sc.tab_tireurs || [])
  const nbSeances = (d.evenements || []).filter(seance).length

  // RPE attendus : même règle que « Suivi des retours » du dashboard.
  const ctx = {
    joueurs: d.joueurs || [],
    convoques: parEvenement((d.convocations || []).filter(c => c.convoque !== false)),
    absents: parEvenement((d.presences || []).filter(p => p.statut === 'absent' || p.statut === 'blesse')),
    presents: parEvenement((d.presences || []).filter(p => p.statut === 'present' || p.statut === 'exterieur')),
  }
  const nbAttendus = new Map(), nbRendus = new Map()
  const rpeParEv = parEvenement(d.rpe)
  for (const e of d.evenements || []) {
    if (e.type !== 'match' && e.type !== 'seance') continue
    for (const j of attendus(e, ctx)) {
      if (!duGroupe(e, j.id)) continue
      nbAttendus.set(j.id, (nbAttendus.get(j.id) || 0) + 1)
      if (rpeParEv.get(e.id)?.has(j.id)) nbRendus.set(j.id, (nbRendus.get(j.id) || 0) + 1)
    }
  }

  const joueurs = (d.joueurs || []).filter(j => equipe === 'tous' || groupeHabituel(j) === equipe
    || stats(j.id).length || debuts(j.id).length || convocs(j.id).length || rpe(j.id).length || footM(j.id).length || footE(j.id).length
    || (d.presences || []).some(p => p.joueur_id === j.id && p.groupe === equipe && ev.get(p.evenement_id)?.type === 'seance'))

  return joueurs.map(j => {
    const s = stats(j.id), n = notes(j.id), r = rpe(j.id), b = blessures(j.id), fo = forme(j.id)
    const deb = totauxDebut(debuts(j.id))
    // Bilan sans match compté : buts et passes de matchs détaillés par ailleurs (temps de jeu connu).
    const complement = totauxDebut(debuts(j.id).filter(l => !l.matchs))
    const titu = titularisations(s)
    const compte = v => (titu.connus ? v : null) // connu seulement match par match
    const total = v => (s.length + deb.matchs ? v : null)
    const temps = positifs(s.map(x => x.temps_jeu))
    const buts = somme(s.map(x => x.buts)) + deb.buts, passes = somme(s.map(x => x.passes_decisives)) + deb.passes
    // Ratio par 90 min : seulement les matchs dont le temps de jeu est connu.
    const avecTemps = s.filter(x => Number(x.temps_jeu) > 0)
    const penM = somme(s.map(x => x.penaltys_marques)), penT = penM + somme(s.map(x => x.penaltys_rates))
    const tabJ = tab.filter(t => t?.joueur_id === j.id), tabM = tabJ.filter(t => t.reussi === true).length
    const tire = penT + tabJ.length > 0
    const p = presences(j.id), pb = computePresenceBreakdown(p)
    const repondu = pb.present + pb.exterieur + pb.absent + pb.blesse
    const c = charges(j.id), ind = c.length ? indicateursJoueur(c, maintenant) : null
    const bSaison = b.filter(x => !x.date_retour_effective || new Date(x.date_retour_effective) >= new Date(debutSaison))
    const derniere = [...pesees(j.id)].sort((x, y) => String(y.date_mesure).localeCompare(String(x.date_mesure)))[0]
    const poids = Number(derniere?.poids ?? j.poids) || null
    const taille = Number(j.taille) || null
    const moyRpe = k => moyenne(r.map(x => x[k]))
    const moyCoach = k => moyenne(n.map(x => x[k]))
    const nbForme = v => (fo.length ? fo.filter(x => x.forme === v).length : null)

    return {
      joueur: j,
      blesse: b.some(x => !x.date_retour_effective),
      valeurs: {
        convocs: convocs(j.id).length,
        matchs: s.length + deb.matchs,
        titu: compte(titu.titulaire),
        rempl: compte(titu.remplacant),
        tpsTotal: temps.length ? somme(temps) : null,
        tpsMoy: moyenne(temps),
        buts: total(buts), passes: total(passes), butsPasses: total(buts + passes),
        decisif90: avecTemps.length ? (somme(avecTemps.map(x => x.buts)) + somme(avecTemps.map(x => x.passes_decisives)) + complement.buts + complement.passes) / somme(temps) * 90 : null,
        jaunes: total(s.filter(x => x.carton_jaune).length + deb.jaunes),
        rouges: total(s.filter(x => x.carton_rouge).length + deb.rouges),
        penMarques: penT ? penM : null, penTires: penT || null,
        tabMarques: tabJ.length ? tabM : null, tabTires: tabJ.length || null,
        tirsPct: tire ? pct(penM + tabM, penT + tabJ.length) : null,
        // Note de Stats match ; à défaut, celle calculée depuis les notes du coach.
        note: moyenne([
          ...s.map(x => x.note),
          ...n.filter(x => !s.some(y => y.evenement_id === x.evenement_id && y.note != null)).map(noteSur10),
        ]),
        cPerf: moyCoach('perf_individuelle'), cInvest: moyCoach('investissement'),
        cConsignes: moyCoach('consignes'), cTechnique: moyCoach('qualite_technique'),
        ...statsFootbar(footM(j.id), 'fm'),
        ...statsFootbar(footE(j.id), 'fe'),
        present: nbSeances ? pb.present : null, exterieur: nbSeances ? pb.exterieur : null,
        absent: nbSeances ? pb.absent : null, blesse: nbSeances ? pb.blesse : null,
        sansReponse: nbSeances ? Math.max(0, nbSeances - repondu) : null,
        engagement: pb.tauxEngagement,
        rpeNb: r.length,
        rpeTaux: pct(nbRendus.get(j.id) || 0, nbAttendus.get(j.id) || 0),
        intensite: moyenne(r.map(x => intensiteRpe(x)?.valeur)),
        difficulte: moyRpe('difficulte'), fatigue: moyRpe('fatigue'), implication: moyRpe('implication'),
        motivation: moyRpe('motivation'), perfIndiv: moyRpe('perf_individuelle'), perfColl: moyRpe('perf_collective'),
        chargeMoy: moyenne(c.map(x => x.charge)),
        charge7: ind ? ind.aigue : null, ratio: ind?.acwr ?? null, monotonie: ind?.monotonie ?? null,
        formeBien: nbForme('bien'), formeMoyen: nbForme('moyen'), formeFatigue: nbForme('fatigue'),
        blessNb: bSaison.length,
        blessJours: bSaison.reduce((a, x) => a + joursArret(x, debutSaison, maintenant), 0),
        age: ageA(j.date_naissance, maintenant), taille, poids,
        imc: taille && poids ? poids / (taille / 100) ** 2 : null,
        vma: Number(j.vma) || null,
        // Saisies en comptage sur 15 secondes : ×4 pour des battements par minute.
        fcMax: j.fc_max ? j.fc_max * 4 : null, fcRepos: j.fc_repos ? j.fc_repos * 4 : null,
      },
    }
  })
}

// Moyenne par joueur et total de chaque colonne, sur les lignes fournies.
export function syntheseEffectif(lignes) {
  const moyennes = {}, totaux = {}
  for (const c of COLONNES) {
    const v = lignes.map(l => l.valeurs[c.cle])
    moyennes[c.cle] = moyenne(v)
    totaux[c.cle] = c.total && nombres(v).length ? somme(v) : null
  }
  return { moyennes, totaux }
}

// Position par rapport à la moyenne : 'mieux', 'moins' ou null (neutre, sans donnée, ou
// écart de moins de 10 % de la moyenne).
export function comparer(col, valeur, moy) {
  if (!col.sens || valeur == null || moy == null) return null
  const ecart = valeur - moy
  if (Math.abs(ecart) < Math.max(Math.abs(moy) * 0.1, 0.005)) return null
  return ecart * col.sens > 0 ? 'mieux' : 'moins'
}

// Tri par colonne ; les joueurs sans donnée restent toujours en bas.
export function trierLignes(lignes, cle, desc = true) {
  const nom = l => `${l.joueur.nom || ''} ${l.joueur.prenom || ''}`
  if (cle === 'nom') return [...lignes].sort((a, b) => nom(a).localeCompare(nom(b), 'fr') * (desc ? -1 : 1))
  return [...lignes].sort((a, b) => {
    const x = a.valeurs[cle], y = b.valeurs[cle]
    if (x == null || y == null) return x == null && y == null ? nom(a).localeCompare(nom(b), 'fr') : x == null ? 1 : -1
    return (desc ? y - x : x - y) || nom(a).localeCompare(nom(b), 'fr')
  })
}

export function formater(col, v, dec = col.dec || 0) {
  if (v == null) return '—'
  return v.toLocaleString('fr-FR', { maximumFractionDigits: dec, useGrouping: false })
}
