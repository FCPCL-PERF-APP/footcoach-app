import { describe, it, expect } from 'vitest'
import { ficheACompleter } from './ficheJoueur'

const joueur = { date_naissance: '2000-01-01', pied: 'Droit', telephone: '06', email: 'a@b.fr', adresse: 'x', contact_urgence_nom: 'M', contact_urgence_tel: '06', taille: 180, poids: 75, fc_max: 48, fc_repos: 15, vma: null }
const d = { athletique: 'a', tactique: 'b', technique: 'c', mental: 'd' }
const objectifs = { points_forts: d, axes_amelioration: d, obj_perso_1: 'a', obj_perso_2: 'b', obj_perso_3: 'c', obj_collectif_1: 'a', obj_collectif_2: 'b', obj_collectif_3: 'c' }

describe('ficheACompleter', () => {
  it('fiche complète, même sans VMA', () => expect(ficheACompleter(joueur, objectifs)).toEqual({ total: 0, sections: [] }))
  it('liste ce qui manque par section', () => {
    const r = ficheACompleter({ ...joueur, telephone: ' ', fc_repos: null }, { ...objectifs, points_forts: { ...d, mental: '' }, obj_perso_3: null })
    expect(r.total).toBe(4)
    expect(r.sections.map(s => [s.cle, s.nb, s.detail])).toEqual([['infos', 1, 'téléphone'], ['physio', 1, 'FC de repos'], ['objectifs', 2, 'points forts, objectifs personnels']])
  })
  it('objectifs jamais ouverts : tout est à remplir', () => expect(ficheACompleter(joueur, null).total).toBe(14))
  it('une pesée du suivi remplace le poids de la fiche', () => {
    expect(ficheACompleter({ ...joueur, poids: null }, objectifs, true).total).toBe(0)
    expect(ficheACompleter({ ...joueur, poids: null }, objectifs).total).toBe(1)
  })
  it('joueur pas encore chargé', () => expect(ficheACompleter(null, null).total).toBe(0))
})
