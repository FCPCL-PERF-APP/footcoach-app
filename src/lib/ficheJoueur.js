// Ce qu'il reste à compléter dans la fiche d'un joueur (calcul pur). La VMA n'est jamais
// réclamée : elle vient du test de début de saison, que tout le monde n'a pas passé.

const INFOS = [
  ['date_naissance', 'date de naissance'], ['pied', 'pied fort'], ['telephone', 'téléphone'], ['email', 'e-mail'],
  ['adresse', 'adresse'], ['contact_urgence_nom', 'contact d\'urgence'], ['contact_urgence_tel', 'téléphone du contact d\'urgence'],
  ['taille', 'taille'], ['poids', 'poids'],
]
const PHYSIO = [['fc_max', 'FC max'], ['fc_repos', 'FC de repos']]
const DOMAINES = ['athletique', 'tactique', 'technique', 'mental']

const vide = v => v == null || String(v).trim() === ''

// `objectifs` : ligne objectifs_joueur (ou null) ; `aPesee` : au moins une pesée dans le suivi.
// Renvoie { total, sections: [{ cle, label, nb, detail }] }, sections complètes exclues.
export function ficheACompleter(joueur, objectifs, aPesee = false) {
  if (!joueur) return { total: 0, sections: [] }
  const manque = liste => liste.filter(([k]) => vide(joueur[k]) && !(k === 'poids' && aPesee)).map(([, l]) => l)
  const infos = manque(INFOS), physio = manque(PHYSIO)
  const blocs = [
    ['points forts', DOMAINES.filter(d => vide(objectifs?.points_forts?.[d])).length],
    ['axes d\'amélioration', DOMAINES.filter(d => vide(objectifs?.axes_amelioration?.[d])).length],
    ['objectifs personnels', [1, 2, 3].filter(i => vide(objectifs?.[`obj_perso_${i}`])).length],
    ['objectifs collectifs', [1, 2, 3].filter(i => vide(objectifs?.[`obj_collectif_${i}`])).length],
  ].filter(([, n]) => n > 0)
  const sections = [
    { cle: 'infos', label: 'Mes infos', nb: infos.length, detail: infos.join(', ') },
    { cle: 'physio', label: 'Fréquence cardiaque', nb: physio.length, detail: physio.join(', ') },
    { cle: 'objectifs', label: 'Mes objectifs', nb: blocs.reduce((a, [, n]) => a + n, 0), detail: blocs.map(([l]) => l).join(', ') },
  ].filter(s => s.nb > 0)
  return { total: sections.reduce((a, s) => a + s.nb, 0), sections }
}
