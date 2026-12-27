import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import { GROUPES_SENIORS, equipeParDefaut } from '../lib/groupes'

const EVT = 'fc-equipe-vue'
const cle = profile => `fcpcl-equipe-vue-${profile?.id || ''}`
const memorisee = profile => {
  try {
    const v = localStorage.getItem(cle(profile))
    return v === 'tous' || GROUPES_SENIORS.includes(v) ? v : null
  } catch { return null }
}

// Équipe regardée : [valeur, changer], valeur = 'tous' ou A-D. Côté staff, le choix est
// mémorisé et commun à toutes les pages ; un joueur repart toujours de son équipe.
export function useEquipeVue() {
  const { profile, isJoueur } = useAuth()
  const defaut = equipeParDefaut(profile, isJoueur)
  const lire = () => (isJoueur ? null : memorisee(profile))
  const [choix, setChoix] = useState(lire)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- relu quand le compte change
  useEffect(() => { setChoix(lire()) }, [profile?.id, isJoueur])
  useEffect(() => {
    if (isJoueur) return
    const maj = e => setChoix(e.detail)
    window.addEventListener(EVT, maj)
    return () => window.removeEventListener(EVT, maj)
  }, [isJoueur])

  const changer = useCallback(v => {
    if (isJoueur) { setChoix(v); return }
    try { localStorage.setItem(cle(profile), v) } catch { /* stockage indisponible : choix gardé pour la page */ }
    window.dispatchEvent(new CustomEvent(EVT, { detail: v }))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- la clé ne dépend que du compte
  }, [profile?.id, isJoueur])

  return [choix || defaut, changer]
}
