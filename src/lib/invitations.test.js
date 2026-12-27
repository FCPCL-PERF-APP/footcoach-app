import { describe, it, expect } from 'vitest'
import { etatInvitation, problemeEmail, aussiStaff, messageErreur } from './invitations'

const J = [{ id: 1, nom: 'LEON', prenom: 'Axel', email: 'axel@x.fr' }, { id: 2, nom: 'HERPE', prenom: 'Tangi' }]
const S = [{ nom: 'Herpe', prenom: 'Tangi', email: 'Tangi@x.fr' }]

describe('invitations', () => {
  it('distingue à inviter, invité et connecté', () => {
    expect([{}, { auth_id: 'a' }, { auth_id: 'a', last_seen: 'd' }].map(etatInvitation)).toEqual(['a_inviter', 'invite', 'connecte'])
  })
  it('refuse une adresse incomplète ou déjà prise', () => {
    expect(problemeEmail('axel@', J[0], J, S)).toMatch('incomplète')
    expect(problemeEmail(' AXEL@x.fr ', J[1], J, S)).toMatch('Axel LEON')
    expect(problemeEmail('tangi@x.fr', J[1], J, S)).toMatch('staff')
    expect(problemeEmail('axel@x.fr', J[0], J, S)).toBe(null)
  })
  it('repère un joueur aussi membre du staff', () => {
    expect(J.map(j => aussiStaff(j, S))).toEqual([false, true])
  })
  it('explique la limite d\'envoi', () => {
    expect(messageErreur('email rate limit exceeded')).toMatch('Limite')
    expect(messageErreur('')).toBe('Envoi impossible.')
  })
})
