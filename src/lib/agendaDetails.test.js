import { describe, it, expect, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { rangerDetails } from './agendaDetails'

const evs = [{ id: 'm', type: 'match' }, { id: 's', type: 'seance' }]
const etats = new Map([['m', { statut: 'en_cours' }]])

describe('détails de l\'Agenda', () => {
  it('staff : compte les présences de chaque événement', () => {
    const presences = [['m', 'present'], ['m', 'present'], ['m', 'absent'], ['s', 'blesse'], ['s', 'inconnu']].map(([evenement_id, statut]) => ({ evenement_id, statut }))
    const d = rangerDetails(evs, { scores: [{ evenement_id: 'm', buts_marques: 2, buts_encaisses: 0 }], etats, presences })
    expect(d.m).toMatchObject({ score: { buts_marques: 2 }, live: { statut: 'en_cours' }, presences: { present: 2, absent: 1, total: 3 } })
    expect(d.s).toMatchObject({ score: null, live: null, presences: { blesse: 1, total: 2 } })
  })
  it('score à moitié saisi : pas affiché', () => {
    expect(rangerDetails(evs, { scores: [{ evenement_id: 'm', buts_marques: 2, buts_encaisses: null }] }).m.score).toBe(null)
  })
  it('joueur : « pas encore sélectionné » reste distinct de « non retenu »', () => {
    const lire = convocations => rangerDetails(evs, { convocations, presences: [{ evenement_id: 'm', statut: 'absent', motif: 'Travail' }], formes: [{ evenement_id: 's', forme: 'bien' }] }, 'j')
    expect(lire([]).m).toMatchObject({ convoque: null, maPresence: { statut: 'absent', motif: 'Travail' }, forme: null })
    expect(lire([{ evenement_id: 'm', convoque: false }]).m.convoque).toBe(false)
    expect(lire([]).s).toMatchObject({ maPresence: { statut: null, motif: '' }, forme: 'bien' })
  })
  it('lecture impossible : cartes sans détail, sans planter', () => {
    expect(rangerDetails(evs, {}).m).toEqual({ score: null, live: null, presences: null })
    expect(rangerDetails(evs, {}, 'j').m.maPresence.statut).toBe(null)
  })
})
