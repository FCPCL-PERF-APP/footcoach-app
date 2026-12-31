import { describe, it, expect } from 'vitest'
import { groupeSurEvenement, groupeHabituel, suffixeEquipe, dansEquipe, equipeParDefaut, destinataires, rangerPourMatch, uneSeuleEquipe } from './groupes'

describe('groupes seniors', () => {
  it('match : équipe du match, même pour un joueur d\'un autre groupe', () => {
    expect(groupeSurEvenement({ type: 'match', equipe: 'B' }, { groupe: 'A' }, 'C')).toBe('B')
    expect(groupeSurEvenement({ type: 'match' }, { groupe: 'B' })).toBe('A')
  })
  it('séance : groupe du jour (A, B ou C), sinon A pour la A et B pour les autres', () => {
    expect(groupeSurEvenement({ type: 'seance', equipe: 'A' }, { groupe: 'B' }, 'C')).toBe('C')
    expect(groupeSurEvenement({ type: 'seance', equipe: 'A' }, { groupe: 'B' })).toBe('B')
    expect(['A', 'C', 'D', null].map(groupe => groupeSurEvenement({ type: 'seance' }, { groupe }))).toEqual(['A', 'B', 'B', 'A'])
    expect(groupeSurEvenement({ type: 'seance' }, { groupe: 'D' }, 'D')).toBe('B')
    expect(groupeHabituel({ groupe: 'E' })).toBe('A')
    expect(groupeHabituel(undefined)).toBe('A')
  })
  it('suffixe seulement pour les matchs hors équipe A', () => {
    expect(suffixeEquipe({ type: 'match', equipe: 'B' })).toBe(' (B)')
    expect(suffixeEquipe({ type: 'match', equipe: 'A' })).toBe('')
    expect(suffixeEquipe({ type: 'seance', equipe: 'B' })).toBe('')
  })
})

describe('filtre par équipe', () => {
  const matchA = { type: 'match', equipe: 'A' }, matchB = { type: 'match', equipe: 'B' }, seance = { type: 'seance', equipe: 'A' }
  const joueurs = [{ id: 'a', groupe: 'A' }, { id: 'b', groupe: 'B' }, { id: 'c', groupe: 'C' }, { id: 'x', groupe: null }]

  it('une séance concerne toutes les équipes, un match la sienne', () => {
    expect([matchA, matchB, seance].map(e => dansEquipe(e, 'B'))).toEqual([false, true, true])
    expect([matchA, matchB, seance].every(e => dansEquipe(e, 'tous'))).toBe(true)
  })

  it('équipe par défaut : groupe du joueur, équipe attribuée au staff sinon toutes', () => {
    expect(equipeParDefaut({ groupe: 'C' }, true)).toBe('C')
    expect(equipeParDefaut({ equipe: 'B' }, false)).toBe('B')
    expect(equipeParDefaut({ equipe: null }, false)).toBe('tous')
    expect(equipeParDefaut(null, false)).toBe('tous')
  })

  it('prévient l\'équipe, les convoqués et le staff concerné pour un match', () => {
    const staff = [{ id: 'chef', equipe: null }, { id: 'sB', equipe: 'B' }, { id: 'sC', equipe: 'C' }]
    const d = destinataires(matchB, { joueurs, staff, convoques: new Set(['c']) })
    expect(d.joueurs.map(j => j.id)).toEqual(['b', 'c'])
    expect(d.staff.map(s => s.id)).toEqual(['chef', 'sB'])
    const s = destinataires(seance, { joueurs, staff })
    expect([s.joueurs.length, s.staff.length]).toEqual([4, 3])
    // Joueur sans groupe : compté en A.
    expect(destinataires(matchA, { joueurs }).joueurs.map(j => j.id)).toEqual(['a', 'x'])
  })

  it('range les joueurs : convoqués, équipe du match, autres', () => {
    expect(rangerPourMatch(joueurs, matchB, new Set(['c'])).map(j => `${j.id}${j.rangMatch}`)).toEqual(['c0', 'b1', 'a2', 'x2'])
  })

  it('une série de résultats n\'est lue que pour une seule équipe', () => {
    expect(uneSeuleEquipe([matchA, { type: 'match' }])).toBe(true)
    expect(uneSeuleEquipe([matchA, matchB])).toBe(false)
  })
})
