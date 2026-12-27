// Suivi des invitations des joueurs — calculs purs.
import { cleJoueur } from './importJoueurs'

export const normEmail = e => (e || '').trim().toLowerCase()
export const emailValide = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normEmail(e))

// 'a_inviter' (pas de compte), 'invite' (jamais connecté) ou 'connecte'.
export const etatInvitation = j => (!j.auth_id ? 'a_inviter' : !j.last_seen ? 'invite' : 'connecte')

// Raison de refuser une adresse pour ce joueur, ou null. Une adresse ne donne accès qu'à
// un seul profil : partagée, elle ouvrirait le compte de quelqu'un d'autre.
export function problemeEmail(email, joueur, joueurs = [], staff = []) {
  const e = normEmail(email)
  if (!emailValide(e)) return 'Adresse incomplète.'
  const autre = joueurs.find(j => j.id !== joueur.id && normEmail(j.email) === e)
  if (autre) return `Déjà utilisée par ${autre.prenom} ${autre.nom}.`
  const s = staff.find(x => normEmail(x.email) === e)
  if (s) return `Déjà utilisée par ${s.prenom} ${s.nom} (staff).`
  return null
}

export const aussiStaff = (joueur, staff = []) => staff.some(s => cleJoueur(s) === cleJoueur(joueur))

export function messageErreur(brut) {
  if (/rate limit|too many|429/i.test(brut || '')) return 'Limite d\'envoi d\'e-mails atteinte. Attends une heure avant de continuer.'
  return brut || 'Envoi impossible.'
}
