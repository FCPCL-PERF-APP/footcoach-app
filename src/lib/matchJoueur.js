// Ce qu'un joueur peut ouvrir pour chaque match : direct, publication du staff, suivi à tenir.
import { supabase } from './supabase'

// Libellé du bouton vers la page match ; null s'il n'y a rien à voir.
export function libelleMatch(etat) {
  const { statut, publie, operateur } = etat || {} // null tant que rien n'est ouvert
  if (operateur && statut !== 'termine') return 'Tenir le suivi live'
  if (statut && statut !== 'termine') return 'Suivre en direct'
  if (publie) return 'Compo et causerie'
  return statut === 'termine' ? 'Revoir le déroulé du match' : null
}

// Map evenement_id → { statut, publie, operateur }. `evenementId` : limite à un match.
export async function etatsMatchs(joueurId, evenementId = null) {
  const pour = q => (evenementId ? q.eq('evenement_id', evenementId) : q)
  const [{ data: lives }, { data: pubs }, { data: ops }] = await Promise.all([
    pour(supabase.from('match_live').select('evenement_id, statut')),
    pour(supabase.from('match_publications').select('evenement_id').or('compo.not.is.null,causerie.not.is.null')),
    joueurId ? pour(supabase.from('live_operateurs').select('evenement_id').eq('joueur_id', joueurId)) : { data: [] },
  ])
  const m = new Map()
  const maj = (id, v) => m.set(id, { ...m.get(id), ...v })
  for (const l of lives || []) maj(l.evenement_id, { statut: l.statut })
  for (const p of pubs || []) maj(p.evenement_id, { publie: true })
  for (const o of ops || []) maj(o.evenement_id, { operateur: true })
  return m
}
