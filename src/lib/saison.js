// Une saison va du 1er juillet au 30 juin. Renvoie les bornes de la saison en cours
// (ou de la saison contenant `now` si fournie), pour filtrer les stats/agrégats.
export function bornesSaison(now = new Date()) {
  const year = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
  return { year, debut: new Date(year, 6, 1).toISOString(), fin: now.toISOString() }
}

// Libellé "2026/2027" de la saison en cours — à utiliser partout où ce libellé est
// affiché, plutôt qu'une chaîne écrite en dur qui se désynchronise dès le changement
// de saison suivant (1er juillet).
export function labelSaison(now = new Date()) {
  const { year } = bornesSaison(now)
  return `${year}/${year + 1}`
}

// Additionne les lignes du bilan de début de saison (voir debutSaison.js) ; zéros sans bilan.
// Titulaire inconnu (null) = match importé sans la composition : ni titulaire, ni remplaçant.
export function titularisations(stats) {
  const connus = (stats || []).filter(s => s.titulaire != null)
  const titulaire = connus.filter(s => s.titulaire).length
  return { connus: connus.length, titulaire, remplacant: connus.length - titulaire }
}
export const libelleTitulaire = s => (s.titulaire == null ? '' : s.titulaire ? '· Titu.' : '· Rempl.')

export function totauxDebut(lignes) {
  const t = { matchs: 0, buts: 0, passes: 0, jaunes: 0, rouges: 0 }
  for (const l of lignes || []) for (const k in t) t[k] += l[k] || 0
  return t
}
