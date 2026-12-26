// Suivi live partagé entre le staff et les joueurs désignés, et contenu publié aux
// joueurs (calculs purs).

// Identifiant d'un fait de jeu : évite les doublons si un envoi est répété.
export function nouvelId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// Même fait = même contenu, quel que soit l'ordre des champs (Postgres les réordonne).
const empreinte = e => JSON.stringify(Object.keys(e).sort().map(k => [k, e[k]]))

// Différence entre deux chronologies : ce qu'il faut ajouter et retirer à `base` pour
// obtenir `local`. Compte les exemplaires identiques (anciens faits sans identifiant).
export function diffChrono(base = [], local = []) {
  const reste = new Map()
  for (const e of base || []) reste.set(empreinte(e), [...(reste.get(empreinte(e)) || []), e])
  const ajouts = []
  for (const e of local || []) {
    const pareils = reste.get(empreinte(e))
    if (pareils?.length) pareils.pop()
    else ajouts.push(e)
  }
  return { ajouts, retraits: [...reste.values()].flat() }
}

// Rejoue une différence sur une autre version de la chronologie (ex. celle du serveur).
export function appliquerDiff(chrono = [], { ajouts, retraits }) {
  const res = [...(chrono || [])]
  for (const e of retraits) {
    const i = res.findIndex(x => empreinte(x) === empreinte(e))
    if (i >= 0) res.splice(i, 1)
  }
  for (const e of ajouts) if (!e.id || !res.some(x => x.id === e.id)) res.push(e)
  return res.sort((a, b) => (a.minute || 0) - (b.minute || 0))
}

// Seuls champs du rapport publiables aux joueurs : tout le reste (débriefs, adversaire,
// notes de mi-temps, note de l'adjoint) ne sort jamais du staff.
export const TEXTES_CAUSERIE = [
  ['causerie', 'Causerie'],
  ['animation_offensive', 'Animation offensive', 'schema_animation_offensive'],
  ['animation_defensive', 'Animation défensive', 'schema_animation_defensive'],
]
export const SCHEMAS_CPA = [
  ['schema_cpa_corner_pour', 'Corner pour'],
  ['schema_cpa_corner_contre', 'Corner contre'],
  ['schema_cpa_interieur', 'CPA à l\'intérieur'],
]

const vide = v => typeof v !== 'string' || v.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === ''

// Copie publiable de la causerie ; null s'il n'y a rien à publier.
export function contenuCauserie(rapport) {
  const res = {}
  for (const [texte, , schema] of TEXTES_CAUSERIE) {
    if (!vide(rapport?.[texte])) res[texte] = rapport[texte]
    if (schema && !vide(rapport?.[schema])) res[schema] = rapport[schema]
  }
  for (const [schema] of SCHEMAS_CPA) if (!vide(rapport?.[schema])) res[schema] = rapport[schema]
  return Object.keys(res).length ? res : null
}

// Un joueur désigné peut saisir de 12 h avant à 24 h après le coup d'envoi (même règle
// que fc_live_autorise en base).
export function saisieOuverte(dateHeure, maintenant = new Date()) {
  const t = new Date(dateHeure).getTime(), h = 60 * 60 * 1000
  return maintenant.getTime() >= t - 12 * h && maintenant.getTime() <= t + 24 * h
}
