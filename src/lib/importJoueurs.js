// Import de joueurs depuis un CSV — calculs purs.
import { GROUPES_SENIORS } from './groupes'

const simplifie = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const MOTS = {
  nom: ['nom', 'name', 'lastname', 'surname'],
  prenom: ['prenom', 'firstname', 'first'],
  poste: ['poste', 'position', 'pos'],
  numero: ['numero', 'num', 'number', 'n'],
  groupe: ['groupe', 'group', 'pole', 'equipe'],
  date_naissance: ['naissance', 'birth', 'dob', 'ne', 'date'],
  licence: ['licence', 'license'],
  pied: ['pied', 'foot'],
  telephone: ['tel', 'phone', 'mobile', 'portable'],
  email: ['mail'],
  taille: ['taille', 'height', 'cm'],
  poids: ['poids', 'weight', 'kg'],
}

// Associe chaque champ à une colonne : mot exact d'abord, puis début de mot. « Prénom »
// n'est donc jamais pris pour « Nom », quel que soit l'ordre des colonnes.
export function associerColonnes(entetes) {
  const mots = entetes.map(h => simplifie(h).split(' '))
  const res = {}
  for (const [champ, cherches] of Object.entries(MOTS)) {
    let i = mots.findIndex(m => m.some(x => cherches.includes(x)))
    if (i < 0) i = mots.findIndex(m => m.some(x => cherches.some(c => c.length > 2 && (x.startsWith(c) || (c === 'mail' && x.endsWith(c))))))
    if (i >= 0) res[champ] = entetes[i]
  }
  return res
}

// « Équipe B », « b » → B ; null si ce n'est pas un groupe senior.
export function lireGroupe(texte) {
  const g = simplifie(texte).replace(/^(equipe|groupe) /, '').toUpperCase()
  return GROUPES_SENIORS.includes(g) ? g : null
}

// Même personne = mêmes nom et prénom, sans tenir compte des accents ni de la casse.
export const cleJoueur = j => `${simplifie(j.nom)}|${simplifie(j.prenom)}`
