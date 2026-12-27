const TITRES = ['Convoqués', 'Équipe', 'Autres joueurs']
const nomComplet = j => `${j.nom} ${j.prenom}`

// <option> d'une liste de joueurs, regroupées selon leur lien avec le match
// (cf. rangerPourMatch) dès que plusieurs groupes existent.
export default function OptionsJoueurs({ joueurs, libelle = nomComplet }) {
  const options = l => l.map(j => <option key={j.id} value={j.id}>{libelle(j)}</option>)
  const groupes = TITRES.map((titre, r) => [titre, joueurs.filter(j => (j.rangMatch ?? 0) === r)]).filter(([, l]) => l.length)
  if (groupes.length < 2) return options(joueurs)
  return groupes.map(([titre, l]) => <optgroup key={titre} label={titre}>{options(l)}</optgroup>)
}
