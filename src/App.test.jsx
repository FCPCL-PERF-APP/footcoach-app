// @vitest-environment jsdom
// Ouvre l'appli entière sur ses pages principales, pour chaque rôle, avec des données
// factices : une page qui plante à l'affichage fait échouer les tests avant la mise en ligne.
import { describe, it, expect, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
window.scrollTo = () => {}
const iso = j => new Date(Date.now() + j * 864e5).toISOString()
const evs = [-30, -8, -1, 0.1, 2, 5].map((d, i) => ({ id: 'e' + i, type: i % 2 ? 'match' : 'seance', titre: 'Ev' + i, date_heure: iso(d), domicile: true, match_type: 'championnat', equipe: i === 5 ? 'B' : 'A' }))
const J = [{ id: 'j1', nom: 'A', prenom: 'L', archive: false }, { id: 'j2', nom: 'B', prenom: 'M', archive: false }]
const D = { evenements: evs, joueurs: J, joueurs_equipe: J, staff: [{ id: 's', nom: 'C', prenom: 'D', auth_id: 'u' }],
  stats_debut_saison: [{ joueur_id: 'j1', equipe: 'C', matchs: 5, buts: 2, passes: 1, jaunes: 1, rouges: 0 }],
  match_live: [{ evenement_id: 'e3', statut: 'en_cours', faits: [], score_pour: 0, score_contre: 0 }], match_publications: [{ evenement_id: 'e5', compo: null, causerie: { causerie: 'x' } }], live_operateurs: [{ evenement_id: 'e3', joueur_id: 'j1' }],
  championnat_matchs: [{ id: 'c1', saison: 2026, equipe: 'A', journee: 1, equipe_dom: 'X', equipe_ext: 'Y', score_dom: 2, score_ext: 1 }, { id: 'c2', saison: 2026, equipe: 'A', journee: 2, equipe_dom: 'Y', equipe_ext: 'X' }],
  stats_collectives: [{ evenement_id: 'e1', buts_marques: 1, buts_encaisses: 0, evenements: evs[1] }], convocations: [{ evenement_id: 'e3', joueur_id: 'j1', convoque: true }], presences: [], rpe: [{ joueur_id: 'j1', evenement_id: 'e2', difficulte: 3, evenements: evs[2], joueurs: J[0] }] }
const q = t => { let one = false; const p = new Proxy({}, { get: (_, k) => k === 'then' ? (a, b) => Promise.resolve({ data: one ? (D[t] || [])[0] ?? null : D[t] || [], error: null, count: 0 }).then(a, b) : () => { if (/ingle$/.test(k)) one = true; return p } }); return p }
vi.mock('./lib/supabase', () => ({ authHeaders: async () => ({}), supabase: { from: t => q(t), rpc: () => q('x'), removeChannel() {}, storage: { from: () => ({}) },
  channel: () => { const c = { on: () => c, subscribe: () => c }; return c }, auth: { getUser: async () => ({ data: { user: { id: 'u' } } }) } } }))
const R = { coach: { profile: { id: 's', auth_id: 'u', role: 'coach', type: 'staff' }, isCoach: true, isStaff: true, canEdit: true }, adjoint: { profile: { id: 's', auth_id: 'u', role: 'adjoint', type: 'staff' }, isAdjoint: true, isStaff: true, canEdit: true }, joueur: { profile: { id: 'j1', auth_id: 'u', role: 'joueur', type: 'joueur' }, isJoueur: true } }
for (const k in R) R[k] = { user: { id: 'u' }, loading: false, isCoach: false, isAdjoint: false, isStaff: false, isJoueur: false, ...R[k] }
vi.mock('./hooks/useAuth', () => ({ AuthProvider: ({ children }) => children, useAuth: () => R[globalThis.ROLE] }))
vi.mock('./hooks/usePush', () => ({ usePush: () => ({}) }))

const PAGES = {
  staff: ['/', '/calendrier', '/dashboard', '/calendrier-visuel', '/match-live/e3', '/stats/e3', '/match/e3', '/analyse', '/tableau-effectif', '/joueurs', '/joueurs/j1', '/joueurs/import', '/joueurs/invitations', '/messages', '/rpe', '/footbar', '/charge-hebdo', '/staff', '/bilan-saison', '/classement', '/stats-matchs', '/presences-recap', '/correlation', '/calendrier-general', '/fun', '/search', '/championnat'],
  joueur: ['/', '/calendrier', '/calendrier-visuel', '/match-live/e3', '/match-live/e5', '/mon-suivi', '/mon-bilan', '/ma-fiche', '/mes-objectifs', '/mes-badges', '/joueurs', '/messages', '/calendrier-general', '/fun', '/championnat'],
}
describe.each(['coach', 'adjoint', 'joueur'])('%s : les pages s\'affichent sans planter', role => {
  it.each(PAGES[role === 'joueur' ? 'joueur' : 'staff'])('%s', async chemin => {
    globalThis.ROLE = role
    window.history.pushState({}, '', chemin)
    const { default: App } = await import('./App.jsx')
    const el = document.body.appendChild(document.createElement('div'))
    const erreurs = []
    const root = createRoot(el, { onUncaughtError: e => erreurs.push(e.message) })
    await act(async () => root.render(<App />))
    // Attend le chargement de la page (React.lazy) puis de ses données.
    await act(async () => { await new Promise(r => setTimeout(r, 250)) })
    expect(erreurs).toEqual([])
    expect(el.textContent.length).toBeGreaterThan(20)
    await act(async () => root.unmount())
    el.remove()
  })
})
