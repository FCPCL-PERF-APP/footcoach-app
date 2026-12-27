import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { useEquipeVue } from '../hooks/useEquipeVue'
import { joueurDansEquipe, matchDeLEquipe, uneSeuleEquipe } from '../lib/groupes'
import { toutLire } from '../lib/toutLire'
import { THEME, CAT_COLORS } from '../theme'
import { computeAlertes, getAlertesTraitees, fetchNonConvoqueSet } from '../lib/alertes'
import { NAV_COACH_MAIN, NAV_COACH_MORE, NAV_STAFF_MAIN, NAV_STAFF_MORE, NAV_JOUEUR_MAIN, NAV_JOUEUR_MORE } from '../lib/menus'

export default function BottomNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, isCoach, isAdjoint, isStaff } = useAuth()
  const [showMore, setShowMore] = useState(false)
  const [nbAlertes, setNbAlertes] = useState(0)
  const [equipe] = useEquipeVue()
  const [unreadCount, setUnreadCount] = useState(0)

  const mainItems = isCoach ? NAV_COACH_MAIN : isAdjoint ? NAV_STAFF_MAIN : NAV_JOUEUR_MAIN
  const moreItems = isCoach ? NAV_COACH_MORE : isAdjoint ? NAV_STAFF_MORE : NAV_JOUEUR_MORE

  // Charge le nombre d'alertes actives pour le badge — recalculé à chaque navigation
  // (comme loadUnread) pour refléter tout de suite une alerte marquée "traitée" sur le
  // Dashboard, plutôt que de rester bloqué jusqu'au prochain rechargement complet.
  useEffect(() => {
    if (!isCoach) return
    let actif = true
    loadAlertes(equipe).then(n => { if (actif && n !== null) setNbAlertes(n) })
    return () => { actif = false }
  }, [isCoach, pathname, equipe])

  // Charge le nombre de messages privés non lus — recalculé à chaque navigation
  // pour refléter les messages marqués "lu" en ouvrant une conversation.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- vérifié : recharge uniquement quand ces valeurs changent
  useEffect(() => { loadUnread() }, [profile, pathname])

  async function loadUnread() {
    const myAuthId = profile?.auth_id || profile?.id
    if (!myAuthId) return
    // Messages privés non lus : suivi via la colonne `lu`. Messages de canal (groupe
    // général, et staff pour le staff) : pas de destinataire ni de colonne "lu" par
    // utilisateur, donc on compare à la date du dernier message vu par canal — lue
    // depuis message_lectures (serveur), pas depuis le localStorage de cet appareil :
    // sinon lire les messages sur un appareil ne faisait jamais disparaître la pastille
    // sur les autres (ex. lu sur iPhone, toujours marqué non lu sur iPad). Si ce repère
    // n'existe pas encore (jamais ouvert ce canal sur aucun appareil), tous les messages
    // existants comptent comme non lus : c'est la réalité, pas une valeur par défaut à
    // zéro qui laisserait le badge muet indéfiniment.
    async function unreadForCanal(canal) {
      const { data: lecture } = await supabase.from('message_lectures')
        .select('derniere_lecture').eq('user_id', myAuthId).eq('canal', canal).maybeSingle()
      let query = supabase.from('messages').select('expediteur_id').eq('groupe', true).eq('canal', canal)
      if (lecture?.derniere_lecture) query = query.gt('created_at', lecture.derniere_lecture)
      const { data } = await query
      return (data || []).filter(m => m.expediteur_id !== myAuthId).length
    }

    const [{ count: privCount }, generalUnread, staffUnread] = await Promise.all([
      supabase.from('messages').select('*', { count: 'exact', head: true })
        .eq('destinataire_id', myAuthId).eq('lu', false),
      unreadForCanal('general'),
      isStaff ? unreadForCanal('staff') : Promise.resolve(0),
    ])
    setUnreadCount((privCount || 0) + generalUnread + staffUnread)
  }

  // Même calcul que DashboardPage.jsx (cf. lib/alertes.js) — avant, ce badge avait sa
  // propre logique (différente !) et sa propre clé de dismiss, ce qui le faisait
  // paraître bloqué indéfiniment même après avoir traité les alertes sur le Dashboard.
  async function loadAlertes(equipe) {
    try {
      const { data: actifs } = await supabase.from('joueurs').select('id,nom,prenom,groupe').eq('archive', false).order('nom')
      const joueursData = (actifs || []).filter(j => joueurDansEquipe(j, equipe))
      const desJoueurs = q => (equipe === 'tous' ? q : q.in('joueur_id', joueursData.map(j => j.id)))
      const [{ data: rpeData }, { data: absencesData }, { data: statsDataRaw }] = await Promise.all([
        desJoueurs(supabase.from('rpe').select('*, joueurs(id,nom,prenom), evenements(date_heure,type)'))
          .order('date_heure', { foreignTable: 'evenements', ascending: false }).limit(300),
        toutLire(() => desJoueurs(supabase.from('presences').select('joueur_id, statut').in('statut', ['absent', 'blesse']))),
        supabase.from('stats_collectives').select('buts_marques, buts_encaisses, evenements(date_heure, match_type, equipe)')
          .order('created_at', { ascending: false }).limit(80),
      ])

      const statsData = (statsDataRaw || [])
        .filter(s => s.evenements?.match_type !== 'preparation' && matchDeLEquipe(s.evenements, equipe))
        .sort((a, b) => new Date(b.evenements?.date_heure || 0) - new Date(a.evenements?.date_heure || 0))
      const matchResults = !uneSeuleEquipe(statsData.map(s => s.evenements)) ? [] : statsData.map(s => s.buts_marques > s.buts_encaisses ? 'V' : s.buts_marques === s.buts_encaisses ? 'N' : 'D')

      // Exclut du calcul collectif les RPE remplis par un joueur non convoqué (cf.
      // MonSuiviPage.jsx / lib/alertes.js) — mêmes règles que DashboardPage.jsx pour que
      // ce badge reste cohérent avec le détail affiché sur le Dashboard.
      const nonConvoqueSet = await fetchNonConvoqueSet(supabase, rpeData || [])
      const { alertes, alertesCollectives } = computeAlertes({ rpeData, joueursData, matchResults, absencesData, nonConvoqueSet })
      const traitees = getAlertesTraitees()
      return Math.max(0, alertes.length + alertesCollectives.length - traitees.length)
    } catch (err) {
      console.error('Erreur alertes:', err)
      return null
    }
  }

  function handleNav(path) {
    if (path === '/plus') { setShowMore(!showMore); return }
    setShowMore(false)
    navigate(path)
  }

  // Badge Plus = alertes actives
  const showPlusBadge = isCoach && nbAlertes > 0

  return (
    <>
      {/* Menu Plus */}
      {showMore && (
        <>
          <div onClick={() => setShowMore(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 98, background: 'rgba(0,0,0,.4)' }} />
          <div style={{
            position: 'fixed', bottom: 64, left: 0, right: 0,
            background: THEME.blackSoft, zIndex: 99,
            borderTop: `1px solid ${'var(--primary)'}`,
            maxWidth: 'var(--app-max-width)', margin: '0 auto',
            boxShadow: '0 -4px 20px rgba(0,0,0,.4)'
          }}>
            {moreItems.map(({ section, items }) => (
              <div key={section || 'default'}>
                {section && (
                  <p style={{
                    fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,.4)',
                    textTransform: 'uppercase', letterSpacing: '.5px',
                    padding: '10px 20px 4px'
                  }}>{section}</p>
                )}
                {items.map(item => {
                  const cat = CAT_COLORS[item.cat] || { color: 'rgba(255,255,255,.85)', bg: 'rgba(255,255,255,.1)' }
                  return (
                    <button key={item.path} onClick={() => { navigate(item.path); setShowMore(false) }} style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 14,
                      padding: '12px 20px', border: 'none',
                      background: pathname.startsWith(item.path) ? 'rgba(255,255,255,.08)' : 'transparent',
                      cursor: 'pointer', borderBottom: '0.5px solid rgba(255,255,255,.06)'
                    }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: 9, background: item.cat ? cat.color + '33' : 'rgba(255,255,255,.1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                      }}>
                        <item.icon size={17} color={item.cat ? cat.color : 'rgba(255,255,255,.85)'} strokeWidth={2} />
                      </div>
                      <span style={{ fontSize: 14, color: '#fff', fontWeight: 500 }}>{item.label}</span>
                      {pathname.startsWith(item.path) && (
                        <span style={{ marginLeft: 'auto', color: 'var(--primary-light)', fontSize: 12 }}>●</span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </>
      )}

      <nav style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        background: THEME.black,
        borderTop: `2px solid ${'var(--primary)'}`,
        display: 'flex', zIndex: 100,
        paddingBottom: 'env(safe-area-inset-bottom)',
        boxShadow: '0 -4px 20px rgba(0,0,0,.3)',
        maxWidth: 'var(--app-max-width)', margin: '0 auto'
      }}>
        {mainItems.map(item => {
          const active = item.path !== '/plus' && [item.path, ...(item.aussi || [])].some(p => pathname.startsWith(p))
          const isMoreOpen = item.path === '/plus' && showMore
          const showMsgBadge = item.path === '/messages' && unreadCount > 0
          const showPlusBadgeItem = item.path === '/plus' && showPlusBadge && !showMore

          return (
            <button key={item.path} onClick={() => handleNav(item.path)} style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', gap: 3,
              padding: '10px 4px 8px',
              border: 'none', background: 'transparent', cursor: 'pointer',
              position: 'relative',
              borderTop: active || isMoreOpen ? `2px solid ${'var(--primary-light)'}` : '2px solid transparent',
            }}>
              <item.icon size={19} color={active || isMoreOpen ? 'var(--primary-light)' : 'rgba(255,255,255,.6)'} strokeWidth={2} />

              {/* Badge messages non lus */}
              {showMsgBadge && (
                <span style={{
                  position: 'absolute', top: 6, right: 'calc(50% - 16px)',
                  background: '#EF4444', color: '#fff',
                  fontSize: 9, fontWeight: 700,
                  minWidth: 15, height: 15, borderRadius: 8,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  padding: '0 3px'
                }}>{unreadCount}</span>
              )}

              {/* Badge alertes sur Plus */}
              {showPlusBadgeItem && (
                <span style={{
                  position: 'absolute', top: 6, right: 'calc(50% - 16px)',
                  background: 'var(--danger)', color: '#fff',
                  fontSize: 9, fontWeight: 700,
                  minWidth: 15, height: 15, borderRadius: 8,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  padding: '0 3px'
                }}>{nbAlertes}</span>
              )}

              <span style={{
                fontSize: 9,
                color: active || isMoreOpen ? 'var(--primary-light)' : 'rgba(255,255,255,.5)',
                fontWeight: active || isMoreOpen ? 700 : 400
              }}>{item.label}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
