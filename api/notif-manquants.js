import webpush from 'web-push'
import { adminClient, requireCoach, sendPushToSubscriptions, captureError } from './_lib.js'

const supabase = adminClient()

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'mailto:contact@fcpcl.fr',
  process.env.VITE_VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
)

// Le tag "rpe-rappel" correspond à un vrai rappel automatique (cron-rpe-footbar-
// relance.js) : une relance manuelle du coach le remplace donc dans le centre de
// notifications au lieu de s'empiler à côté. Le Footbar est facultatif (capteur pas
// toujours disponible, club amateur) et n'a volontairement aucun équivalent
// automatique — "footbar-rappel" n'existe donc que pour cette relance manuelle.
const MESSAGES = {
  rpe: (eventTitre) => ({
    title: '❤️ RPE à compléter',
    body: `N'oublie pas de remplir ton RPE pour ${eventTitre} !`,
    url: '/mon-suivi',
    tag: 'rpe-rappel'
  }),
  footbar: (eventTitre) => ({
    title: '📡 Footbar à compléter',
    body: `N'oublie pas de renseigner ton Footbar pour ${eventTitre} !`,
    url: '/mon-suivi',
    tag: 'footbar-rappel'
  }),
  // Séance : les joueurs répondent dans l'appli (utile s'ils s'entraînent à l'extérieur).
  presenceSeance: (eventTitre) => ({
    title: '❓ Seras-tu présent ?',
    body: `Indique ta présence pour ${eventTitre}. Si tu t'entraînes ailleurs, choisis « Extérieur ».`,
    url: '/calendrier',
    tag: 'presence-rappel'
  }),
  presence: (eventTitre) => ({
    title: '❓ Seras-tu présent ?',
    body: `Le coach attend ta réponse sur SportEasy pour ${eventTitre}.`,
    url: '/calendrier',
    tag: 'presence-rappel'
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const user = await requireCoach(req, supabase)
  if (!user) return res.status(403).json({ error: 'Réservé au coach' })

  const { type, eventTitre, joueurIds } = req.body
  if (!MESSAGES[type] || !joueurIds?.length) {
    return res.status(400).json({ error: 'type et joueurIds requis' })
  }

  try {
    const { data: joueurs } = await supabase
      .from('joueurs').select('auth_id').in('id', joueurIds).not('auth_id', 'is', null)

    const authIds = (joueurs || []).map(j => j.auth_id)
    const result = await sendPushToSubscriptions(webpush, supabase, authIds, MESSAGES[type](eventTitre || ''))

    res.status(200).json({ success: true, ...result })
  } catch (err) {
    console.error('Erreur notif manquants:', err)
    captureError(err, { endpoint: 'notif-manquants' })
    res.status(500).json({ error: err.message })
  }
}
