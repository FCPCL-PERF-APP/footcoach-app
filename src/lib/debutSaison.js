// Bilan de début de saison (table stats_debut_saison) : totaux par joueur et par équipe pour
// les matchs de championnat joués avant l'appli, sans détail match par match (ni temps de
// jeu, ni titularisations, ni notes). À ajouter aux totaux, jamais aux moyennes par match.
import { supabase } from './supabase'
import { bornesSaison, totauxDebut } from './saison'

export const lireDebutSaison = () => supabase.from('stats_debut_saison')
  .select('joueur_id, equipe, matchs, buts, passes, jaunes, rouges').eq('saison', bornesSaison().year)

// Totaux d'un joueur ({ matchs, buts, passes, jaunes, rouges }), à zéro s'il n'a pas de bilan.
export async function debutSaisonJoueur(joueurId) {
  const { data } = await lireDebutSaison().eq('joueur_id', joueurId)
  return totauxDebut(data)
}
