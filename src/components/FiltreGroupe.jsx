import { GROUPES_SENIORS } from '../lib/groupes'

// Boutons Tous / A / B / C / D. `compte` (facultatif) : { tous: 40, A: 12, ... } ;
// `sansTous` : une équipe est toujours choisie ; `groupes` : liste à proposer.
export default function FiltreGroupe({ valeur, onChange, compte, sansTous = false, groupes = GROUPES_SENIORS, style }) {
  return (
    <div role="group" aria-label="Filtrer par groupe" style={{ display: 'flex', gap: 6, marginBottom: 12, ...style }}>
      {[...(sansTous ? [] : ['tous']), ...groupes].map(g => {
        const actif = valeur === g
        return (
          <button key={g} onClick={() => onChange(g)} aria-pressed={actif} style={{
            flex: 1, padding: '7px 4px', borderRadius: 10, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
            border: `1px solid ${actif ? 'var(--primary)' : 'var(--border)'}`,
            background: actif ? 'var(--primary-bg)' : 'var(--bg-card)',
            color: actif ? 'var(--primary)' : 'var(--text-secondary)', fontWeight: actif ? 700 : 500,
          }}>
            {g === 'tous' ? 'Tous' : g}
            {compte && <span style={{ fontSize: 10, fontWeight: 500, marginLeft: 4, opacity: .75 }}>{compte[g] || 0}</span>}
          </button>
        )
      })}
    </div>
  )
}
