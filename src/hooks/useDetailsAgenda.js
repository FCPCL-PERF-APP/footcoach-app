import { useState, useEffect, useRef, useCallback } from 'react'
import { chargerDetails, rangerDetails } from '../lib/agendaDetails'

// Détails des événements affichés : [{ id: détails }, maj]. Seuls les événements pas encore
// lus sont demandés ; maj(id, champs) reflète une saisie sans relire la base.
export function useDetailsAgenda(evs, joueurId, actif) {
  const [details, setDetails] = useState({})
  const demandes = useRef(new Set())
  const cle = evs.map(e => e.id).join()

  useEffect(() => {
    if (!actif) return
    const nouveaux = evs.filter(e => !demandes.current.has(e.id))
    if (!nouveaux.length) return
    nouveaux.forEach(e => demandes.current.add(e.id))
    chargerDetails(nouveaux, joueurId)
      .catch(() => rangerDetails(nouveaux, {}, joueurId)) // réseau coupé : cartes utilisables quand même
      .then(lus => setDetails(p => {
        const suite = { ...p }
        for (const id in lus) suite[id] = { ...lus[id], ...p[id] }
        return suite
      }))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `cle` résume la liste affichée
  }, [cle, joueurId, actif])

  const maj = useCallback((id, champs) => setDetails(p => ({ ...p, [id]: { ...p[id], ...champs } })), [])
  return [details, maj]
}
