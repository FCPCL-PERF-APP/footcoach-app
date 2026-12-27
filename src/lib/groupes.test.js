import { describe, it, expect } from 'vitest'
import { groupeSurEvenement, groupeHabituel, suffixeEquipe } from './groupes'

describe('groupes seniors', () => {
  it('match : équipe du match, même pour un joueur d\'un autre groupe', () => {
    expect(groupeSurEvenement({ type: 'match', equipe: 'B' }, { groupe: 'A' }, 'C')).toBe('B')
    expect(groupeSurEvenement({ type: 'match' }, { groupe: 'B' })).toBe('A')
  })
  it('séance : groupe du jour, sinon groupe habituel, sinon A', () => {
    expect(groupeSurEvenement({ type: 'seance', equipe: 'A' }, { groupe: 'B' }, 'C')).toBe('C')
    expect(groupeSurEvenement({ type: 'seance', equipe: 'A' }, { groupe: 'B' })).toBe('B')
    expect(groupeHabituel({ groupe: 'E' })).toBe('A')
    expect(groupeHabituel(undefined)).toBe('A')
  })
  it('suffixe seulement pour les matchs hors équipe A', () => {
    expect(suffixeEquipe({ type: 'match', equipe: 'B' })).toBe(' (B)')
    expect(suffixeEquipe({ type: 'match', equipe: 'A' })).toBe('')
    expect(suffixeEquipe({ type: 'seance', equipe: 'B' })).toBe('')
  })
})
