import { describe, it, expect } from 'vitest'
import { diffChrono, appliquerDiff, contenuCauserie, saisieOuverte, nouvelId } from './suiviLive'

describe('chronologie partagée', () => {
  const but = { id: '1', minute: 10, type: 'but_pour' }
  const carton = { id: '2', minute: 5, type: 'carton_jaune' }
  it('le staff et un joueur saisissent en même temps : rien n\'est perdu', () => {
    const base = [but]
    const local = [but, carton] // ajout du staff
    const serveur = [but, { id: '3', minute: 7, type: 'but_contre', saisi_par: 'j1' }] // ajout du joueur
    expect(appliquerDiff(serveur, diffChrono(base, local)).map(e => e.id)).toEqual(['2', '3', '1'])
  })
  it('un retrait local ne retire que ce fait', () => {
    expect(appliquerDiff([but, carton], diffChrono([but], [])).map(e => e.id)).toEqual(['2'])
  })
  it('ordre des champs indifférent, exemplaires identiques comptés', () => {
    expect(diffChrono([{ minute: 1, type: 'x' }], [{ type: 'x', minute: 1 }])).toEqual({ ajouts: [], retraits: [] })
    const d = { minute: 1, type: 'but_contre' }
    expect(diffChrono([d, d], [d])).toEqual({ ajouts: [], retraits: [d] })
  })
  it('un envoi répété ne crée pas de doublon', () => {
    expect(appliquerDiff([but], diffChrono([], [but]))).toHaveLength(1)
    expect(nouvelId()).toMatch(/^[0-9a-f-]{36}$/)
  })
})

describe('contenu publié aux joueurs', () => {
  it('uniquement causerie, animations et CPA', () => {
    const prive = { id: 'r', problemes_def: 'x', points_faibles_globaux: 'x', mt_note_adjoint: 'x', notes_libres: 'x', joueurs_a_surveiller: 'x', compo_adversaire: 'x', schema_compo_adverse: 'x', chronologie: [1], arbitre: 'x' }
    expect(contenuCauserie(prive)).toBeNull()
    expect(contenuCauserie({ ...prive, causerie: '<b>Allez</b>', animation_offensive: '<p>&nbsp;</p>', schema_animation_offensive: 'http://img', schema_cpa_corner_pour: 'http://c' }))
      .toEqual({ causerie: '<b>Allez</b>', schema_animation_offensive: 'http://img', schema_cpa_corner_pour: 'http://c' })
  })
})

describe('saisieOuverte', () => {
  it('12 h avant à 24 h après', () => {
    const m = '2026-12-20T15:00:00Z'
    expect(saisieOuverte(m, new Date('2026-12-20T02:00:00Z'))).toBe(false)
    expect(saisieOuverte(m, new Date('2026-12-20T14:30:00Z'))).toBe(true)
    expect(saisieOuverte(m, new Date('2026-12-21T16:00:00Z'))).toBe(false)
  })
})
