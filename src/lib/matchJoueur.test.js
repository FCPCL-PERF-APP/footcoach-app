import { describe, it, expect, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { libelleMatch } from './matchJoueur'

describe('libelleMatch', () => {
  it('priorité : suivi à tenir, direct, publication, match terminé', () => {
    expect(libelleMatch({ operateur: true, statut: 'en_cours', publie: true })).toBe('Tenir le suivi live')
    expect(libelleMatch({ statut: 'mi_temps', publie: true })).toBe('Suivre en direct')
    expect(libelleMatch({ operateur: true, statut: 'termine', publie: true })).toBe('Compo et causerie')
    expect(libelleMatch({ statut: 'termine' })).toBe('Revoir le déroulé du match')
    expect(libelleMatch(undefined)).toBeNull()
    expect(libelleMatch(null)).toBeNull()
  })
})
