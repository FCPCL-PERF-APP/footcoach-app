// Groupes seniors. Un match appartient à une équipe (evenements.equipe) ; une séance est
// collective et chaque présent y a son groupe (presences.groupe). À défaut : le groupe
// habituel du joueur (joueurs.groupe), sinon A.
export const GROUPES_SENIORS = ['A', 'B', 'C', 'D']

export const groupeHabituel = joueur => (GROUPES_SENIORS.includes(joueur?.groupe) ? joueur.groupe : 'A')

export function groupeSurEvenement(ev, joueur, groupePresence) {
  if (ev?.type === 'match') return ev.equipe || 'A'
  return groupePresence || groupeHabituel(joueur)
}

// Suffixe des titres de match : rien pour l'équipe A, « (B) » pour les autres.
export const suffixeEquipe = ev => (ev?.type === 'match' && ev.equipe && ev.equipe !== 'A' ? ` (${ev.equipe})` : '')
