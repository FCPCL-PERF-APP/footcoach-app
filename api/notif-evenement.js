import webpush from 'web-push'
import { adminClient, requireCoach, requireUser, sendPushToSubscriptions, captureError } from './_lib.js'

const supabase = adminClient()

webpush.setVapidDetails(
  'mailto:contact@fcpcl.fr',
  process.env.VITE_VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
)

// Notifie tout le monde (joueurs + staff, sauf l'auteur) qu'un événement vient d'être
// créé ou déplacé — jusqu'ici, créer/modifier un match ou une séance dans l'Agenda
// n'envoyait strictement aucune notification (seuls les rappels automatiques J-1/J-2
// existaient), donc un événement ajouté ou reprogrammé pouvait passer totalement
// inaperçu jusqu'à la veille.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { titre, dateStr, reschedule, matchLiveId } = req.body || {}
  const user = await requireCoach(req, supabase) || (matchLiveId ? await requireOperateur(req, matchLiveId) : null)
  if (!user) return res.status(403).json({ error: 'Réservé au coach' })

  // Mode "match en direct" (fonction réutilisée plutôt qu'un nouveau fichier : le plan
  // Vercel limite le nombre de fonctions serverless) — prévient les JOUEURS que la
  // diffusion du match commence, pour qu'absents/blessés/non convoqués puissent le suivre.
  if (matchLiveId) {
    try {
      const [{ data: ev }, { data: joueurs }] = await Promise.all([
        supabase.from('evenements').select('titre').eq('id', matchLiveId).maybeSingle(),
        supabase.from('joueurs').select('auth_id').not('auth_id', 'is', null),
      ])
      const result = await sendPushToSubscriptions(webpush, supabase,
        (joueurs || []).map(j => j.auth_id).filter(id => id && id !== user.id), {
          title: '🔴 Le match commence !',
          body: `${ev?.titre ? `FC PCL ${ev.titre}` : 'FC PCL'} — suis le match en direct dans l'appli.`,
          url: `/match-live/${matchLiveId}`,
          tag: `match-live-${matchLiveId}`
        })
      return res.status(200).json({ success: true, ...result })
    } catch (err) {
      console.error('Erreur notif match live:', err)
      captureError(err, { endpoint: 'notif-evenement/match-live' })
      return res.status(500).json({ error: err.message })
    }
  }

  if (!titre || !dateStr) return res.status(400).json({ error: 'titre et dateStr requis' })

  try {
    const [{ data: joueurs }, { data: staff }] = await Promise.all([
      supabase.from('joueurs').select('auth_id').not('auth_id', 'is', null),
      supabase.from('staff').select('auth_id').not('auth_id', 'is', null),
    ])
    const destinataireIds = [...(joueurs || []), ...(staff || [])]
      .map(r => r.auth_id).filter(id => id && id !== user.id)

    const result = await sendPushToSubscriptions(webpush, supabase, destinataireIds, {
      title: reschedule ? `🔄 Événement déplacé — ${titre}` : `📅 Nouvel événement — ${titre}`,
      body: reschedule ? `Nouvelle date : ${dateStr}` : dateStr,
      url: '/calendrier',
      tag: 'evenement-cree'
    })

    res.status(200).json({ success: true, ...result })
  } catch (err) {
    console.error('Erreur notif événement:', err)
    captureError(err, { endpoint: 'notif-evenement' })
    res.status(500).json({ error: err.message })
  }
}

// Joueur désigné par le staff pour ce match, direct tout juste démarré (la base a déjà
// vérifié le jour du match au démarrage) : il ne peut rien notifier d'autre.
async function requireOperateur(req, evenementId) {
  const user = await requireUser(req, supabase)
  if (!user) return null
  const [{ data: joueur }, { data: live }] = await Promise.all([
    supabase.from('joueurs').select('id').eq('auth_id', user.id).maybeSingle(),
    supabase.from('match_live').select('statut').eq('evenement_id', evenementId).maybeSingle(),
  ])
  if (!joueur || live?.statut !== 'en_cours') return null
  const { data: op } = await supabase.from('live_operateurs').select('joueur_id')
    .eq('evenement_id', evenementId).eq('joueur_id', joueur.id).maybeSingle()
  return op ? user : null
}
