// Détails des cartes de l'Agenda (score, direct, présences, convocation...), lus en une
// fois pour tous les événements affichés au lieu d'une série de requêtes par carte.
import { supabase } from './supabase'
import { toutLire } from './toutLire'
import { etatsMatchs } from './matchJoueur'

export function compterPresences(lignes) {
  const nb = s => lignes.filter(p => p.statut === s).length
  return { present: nb('present'), absent: nb('absent'), blesse: nb('blesse'), exterieur: nb('exterieur'), total: lignes.length }
}

// { id: { score, live, presences, convoque, maPresence, forme } }, une entrée par événement.
export function rangerDetails(evs, { scores, etats, presences, convocations, formes }, joueurId) {
  const par = (lignes, id) => (lignes || []).filter(l => l.evenement_id === id)
  return Object.fromEntries(evs.map(({ id }) => {
    const score = par(scores, id)[0]
    const lignes = par(presences, id)
    const base = {
      score: score && score.buts_marques !== null && score.buts_encaisses !== null ? score : null,
      live: etats?.get(id) || null,
    }
    if (!joueurId) return [id, { ...base, presences: presences ? compterPresences(lignes) : null }]
    return [id, {
      ...base,
      // null = le coach n'a pas encore fait sa sélection (à distinguer de « non retenu »)
      convoque: par(convocations, id)[0]?.convoque ?? null,
      maPresence: { statut: lignes[0]?.statut || null, motif: lignes[0]?.motif || '' },
      forme: par(formes, id)[0]?.forme || null,
    }]
  }))
}

export async function chargerDetails(evs, joueurId = null) {
  const ids = evs.map(e => e.id)
  const matchs = evs.filter(e => e.type === 'match').map(e => e.id)
  const rien = { data: [] }
  const lire = (table, colonnes, liste) => (liste.length ? supabase.from(table).select(colonnes).in('evenement_id', liste) : rien)
  const [scores, etats, presences, convocations, formes] = await Promise.all([
    lire('stats_collectives', 'evenement_id, buts_marques, buts_encaisses, tab_marques, tab_encaisses', matchs),
    matchs.length ? etatsMatchs(joueurId, matchs) : null,
    joueurId
      ? lire('presences', 'evenement_id, statut, motif', ids).eq('joueur_id', joueurId)
      : toutLire(() => lire('presences', 'evenement_id, joueur_id, statut', ids)),
    joueurId && matchs.length ? lire('convocations', 'evenement_id, convoque', matchs).eq('joueur_id', joueurId) : rien,
    joueurId ? lire('forme_joueur', 'evenement_id, forme', ids).eq('joueur_id', joueurId) : rien,
  ])
  return rangerDetails(evs, { scores: scores.data, etats, presences: presences.data, convocations: convocations.data, formes: formes.data }, joueurId)
}
