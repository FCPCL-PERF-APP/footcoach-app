// Explique pourquoi le total de matchs dépasse le nombre de matchs détaillés dans l'appli.
export default function NoteDebutSaison({ matchs }) {
  if (!matchs) return null
  return (
    <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: '0 0 10px' }}>
      Dont {matchs} match{matchs > 1 ? 's' : ''} de début de saison repris de SportEasy, sans temps de jeu ni titularisations.
    </p>
  )
}
