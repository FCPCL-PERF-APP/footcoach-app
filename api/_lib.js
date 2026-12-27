import { createClient } from '@supabase/supabase-js'
import * as Sentry from '@sentry/node'
import { destinataires } from '../src/lib/groupes.js'

let sentryInitialized = false
function initSentryServer() {
  if (sentryInitialized || !process.env.SENTRY_DSN) return
  Sentry.init({ dsn: process.env.SENTRY_DSN, environment: process.env.VERCEL_ENV || 'development', tracesSampleRate: 0 })
  sentryInitialized = true
}

// Init paresseuse (seulement au premier appel réel) : chaque fichier api/*.js est son
// propre bundle serverless isolé, pas besoin d'initialiser Sentry sur les requêtes qui
// n'échouent jamais.
export function captureError(err, tags) {
  initSentryServer()
  if (process.env.SENTRY_DSN) Sentry.captureException(err, tags ? { tags } : undefined)
}

export function adminClient() {
  return createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
}

export async function requireUser(req, supabase) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  if (!token) return null
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) return null
  return data.user
}

export async function requireCoach(req, supabase) {
  const user = await requireUser(req, supabase)
  if (!user) return null
  const { data: staffRow } = await supabase
    .from('staff').select('role').eq('auth_id', user.id).maybeSingle()
  // 'admin' a un accès complet équivalent à 'coach' (voir StaffPage.jsx ROLES / src/hooks/useAuth.jsx)
  return (staffRow?.role === 'coach' || staffRow?.role === 'admin') ? user : null
}

// Joueurs dont on attend le RPE sur un événement passé : les convoqués d'un match, les
// présents d'une séance (saisis par le responsable ou déclarés). Sans présence saisie,
// personne n'est relancé.
export async function idsAttendusRpe(supabase, ev) {
  const { data: pres } = await supabase.from('presences').select('joueur_id, statut').eq('evenement_id', ev.id)
  if (ev.type !== 'match') return new Set((pres || []).filter(p => p.statut === 'present' || p.statut === 'exterieur').map(p => p.joueur_id))
  const indispo = new Set((pres || []).filter(p => p.statut === 'absent' || p.statut === 'blesse').map(p => p.joueur_id))
  const { data: convocs } = await supabase.from('convocations').select('joueur_id').eq('evenement_id', ev.id).eq('convoque', true)
  return new Set((convocs || []).map(c => c.joueur_id).filter(id => !indispo.has(id)))
}

// Comptes à prévenir pour un événement ({ id?, type, equipe }), cf. destinataires().
export async function comptesConcernes(supabase, ev) {
  const [{ data: joueurs }, { data: staff }, { data: convocs }] = await Promise.all([
    supabase.from('joueurs').select('id, auth_id, groupe').eq('archive', false).not('auth_id', 'is', null),
    supabase.from('staff').select('auth_id, equipe').not('auth_id', 'is', null),
    ev.id && ev.type === 'match'
      ? supabase.from('convocations').select('joueur_id').eq('evenement_id', ev.id).eq('convoque', true) : { data: [] },
  ])
  const d = destinataires(ev, { joueurs: joueurs || [], staff: staff || [], convoques: new Set((convocs || []).map(c => c.joueur_id)) })
  return { joueurs: d.joueurs.map(j => j.auth_id), staff: d.staff.map(s => s.auth_id) }
}

export async function sendPushToSubscriptions(webpush, supabase, authIds, payload) {
  if (!authIds?.length) return { sent: 0 }
  const { data: subs } = await supabase
    .from('push_subscriptions').select('*').in('user_id', authIds)

  let sent = 0
  for (const sub of (subs || [])) {
    // L'abonnement complet est stocké tel quel dans la colonne jsonb "subscription"
    // (endpoint + clés), pas dans des colonnes séparées endpoint/p256dh/auth — cette
    // table n'a jamais eu ces colonnes, d'où l'échec systématique côté écriture
    // (usePush.js) découvert et corrigé au même moment côté client.
    if (!sub.subscription?.endpoint) continue
    try {
      await webpush.sendNotification(sub.subscription, JSON.stringify(payload))
      sent++
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        await supabase.from('push_subscriptions').delete().eq('id', sub.id)
      } else {
        // Erreur autre qu'un abonnement expiré (ex: mauvaise config VAPID, timeout) —
        // sans ce log, `sent` reste à 0 pour tout le monde sans aucune trace exploitable
        // dans les logs Vercel.
        console.error('sendPushToSubscriptions error:', err.statusCode, err.message)
        captureError(err, { endpoint: 'sendPushToSubscriptions' })
      }
    }
  }
  return { sent, total: subs?.length || 0 }
}
