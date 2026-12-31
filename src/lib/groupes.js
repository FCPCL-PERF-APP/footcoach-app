// Groupes seniors. Un match appartient à une équipe (evenements.equipe) ; une séance est
// collective et chaque présent y a son groupe du jour (presences.groupe). Le groupe habituel
// d'un joueur est joueurs.groupe, A par défaut.
export const GROUPES_SENIORS = ['A', 'B', 'C', 'D']

export const groupeHabituel = joueur => (GROUPES_SENIORS.includes(joueur?.groupe) ? joueur.groupe : 'A')

// À l'entraînement : 2 groupes d'habitude (A et B), 3 au plus. Les joueurs C et D
// travaillent avec le B, sauf si le staff les note en C.
export const GROUPES_SEANCE = ['A', 'B', 'C']
export const groupeSeanceParDefaut = joueur => (groupeHabituel(joueur) === 'A' ? 'A' : 'B')

export function groupeSurEvenement(ev, joueur, groupePresence) {
  if (ev?.type === 'match') return ev.equipe || 'A'
  return GROUPES_SEANCE.includes(groupePresence) ? groupePresence : groupeSeanceParDefaut(joueur)
}

// Suffixe des titres de match : rien pour l'équipe A, « (B) » pour les autres.
export const suffixeEquipe = ev => (ev?.type === 'match' && ev.equipe && ev.equipe !== 'A' ? ` (${ev.equipe})` : '')

// ── Filtre par équipe (écrans et notifications). `equipe` vaut 'tous' ou A-D. ──
export const equipeDuMatch = ev => ev?.equipe || 'A'

// Une séance est collective : elle concerne toujours toutes les équipes.
export const dansEquipe = (ev, equipe) => equipe === 'tous' || ev?.type !== 'match' || equipeDuMatch(ev) === equipe
export const matchDeLEquipe = (match, equipe) => equipe === 'tous' || equipeDuMatch(match) === equipe
export const joueurDansEquipe = (joueur, equipe) => equipe === 'tous' || groupeHabituel(joueur) === equipe

// Équipe affichée par défaut : la sienne pour un joueur ; pour le staff, celle qui lui
// est attribuée (staff.equipe), sinon toutes.
export function equipeParDefaut(profile, isJoueur) {
  if (isJoueur) return groupeHabituel(profile)
  return GROUPES_SENIORS.includes(profile?.equipe) ? profile.equipe : 'tous'
}

// Une série de résultats n'a de sens que pour une seule équipe.
export const uneSeuleEquipe = matchs => new Set(matchs.map(equipeDuMatch)).size <= 1

// Qui prévenir pour un événement : tout le monde pour une séance ; pour un match, les
// joueurs de l'équipe et les convoqués, et le staff de l'équipe (ou de toutes).
export function destinataires(ev, { joueurs = [], staff = [], convoques = new Set() }) {
  const equipe = equipeDuMatch(ev), match = ev?.type === 'match'
  return {
    joueurs: joueurs.filter(j => !match || groupeHabituel(j) === equipe || convoques.has(j.id)),
    staff: staff.filter(s => !match || !s.equipe || s.equipe === equipe),
  }
}

// Joueurs d'un match pour les listes de choix : convoqués, puis équipe, puis les autres.
export function rangerPourMatch(joueurs, ev, convoques = new Set()) {
  const rang = j => (convoques.has(j.id) ? 0 : groupeHabituel(j) === equipeDuMatch(ev) ? 1 : 2)
  return joueurs.map(j => ({ ...j, rangMatch: rang(j) })).sort((a, b) => a.rangMatch - b.rangMatch)
}
