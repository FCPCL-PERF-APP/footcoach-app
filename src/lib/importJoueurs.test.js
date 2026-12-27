import { describe, it, expect } from 'vitest'
import { associerColonnes, lireGroupe, cleJoueur } from './importJoueurs'

describe('import de joueurs', () => {
  it('ne confond pas Prénom et NOM, dans les deux ordres', () => {
    expect(associerColonnes(['Prénom', 'NOM', 'mail', 'tél ', 'Équipe'])).toEqual({ prenom: 'Prénom', nom: 'NOM', email: 'mail', telephone: 'tél ', groupe: 'Équipe' })
    expect(associerColonnes(['nom', 'prenom', 'email', 'poste', 'groupe'])).toEqual({ nom: 'nom', prenom: 'prenom', email: 'email', poste: 'poste', groupe: 'groupe' })
    expect(associerColonnes(['Prénom', 'Nom de famille', 'E-mail', 'Date de naissance', 'N° Licence'])).toMatchObject({ nom: 'Nom de famille', prenom: 'Prénom', email: 'E-mail', date_naissance: 'Date de naissance', licence: 'N° Licence' })
  })
  it('lit le groupe', () => {
    expect(['b', 'Équipe C', 'Groupe D', ' A ', 'U18', ''].map(lireGroupe)).toEqual(['B', 'C', 'D', 'A', null, null])
  })
  it('reconnaît un joueur déjà inscrit malgré accents et casse', () => {
    expect(cleJoueur({ nom: 'LE GALL', prenom: 'Jérôme' })).toBe(cleJoueur({ nom: 'Le Gall ', prenom: 'jerome' }))
  })
})
