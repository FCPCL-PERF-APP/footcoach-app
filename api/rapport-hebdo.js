// Rapport hebdomadaire automatique — envoyé chaque lundi matin
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'
import { captureError, sendPushToSubscriptions } from './_lib.js'

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

webpush.setVapidDetails(
  'mailto:contact@fcpcl.fr',
  process.env.VITE_VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
)

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  try {
    const since = new Date()
    since.setDate(since.getDate() - 7)

    // RPE semaine écoulée
    const { data: rpeData } = await supabase
      .from('rpe')
      .select('difficulte, fatigue, implication, motivation, perf_individuelle, perf_collective, joueur_id')
      .gte('created_at', since.toISOString())

    const rpeVals = (rpeData || []).map(r => {
      const items = [r.difficulte, r.fatigue, r.implication, r.motivation, r.perf_individuelle, r.perf_collective].filter(v => v != null)
      return items.length ? items.reduce((a,b) => a+b, 0) / items.length : null
    }).filter(v => v !== null)
    const rpeMoy = rpeVals.length ? (rpeVals.reduce((a,b) => a+b, 0) / rpeVals.length).toFixed(1) : null

    // Présences semaine — filtrées sur la date réelle de l'événement (evenements.
    // date_heure), pas sur created_at : un joueur peut déclarer sa disponibilité pour
    // un match à venir avant qu'il ait lieu, ce qui gonflait/faussait le taux de
    // présence de la semaine écoulée avec des réponses concernant de futurs matchs.
    const now = new Date()
    const { data: presDataRaw } = await supabase
      .from('presences')
      .select('statut, joueur_id, evenements!inner(date_heure)')
      .gte('evenements.date_heure', since.toISOString())
    // Filtre JS en plus du filtre serveur : la relation embarquée n'est pas garantie
    // d'exclure le futur, seul le côté client sait comparer à "maintenant" avec certitude.
    const presData = (presDataRaw || []).filter(p => p.evenements?.date_heure && new Date(p.evenements.date_heure) <= now)
    const presents = presData.filter(p => p.statut === 'present').length
    const total = presData.length
    const tauxPresence = total ? Math.round(presents / total * 100) : null

    // Alertes actives
    const { data: blessures } = await supabase
      .from('blessures')
      .select('joueur_id, zone')
      .is('date_retour_effective', null)

    // Joueurs sans RPE cette semaine — parmi les joueurs invités à l'appli et présents à au
    // moins une séance ou un match : les autres n'avaient rien à remplir.
    const { data: joueurs } = await supabase.from('joueurs').select('id').eq('archive', false).not('auth_id', 'is', null)
    const venus = new Set(presData.filter(p => p.statut === 'present' || p.statut === 'exterieur').map(p => p.joueur_id))
    const joueursAvecRpe = new Set((rpeData || []).map(r => r.joueur_id))
    const sansRpe = (joueurs || []).filter(j => venus.has(j.id) && !joueursAvecRpe.has(j.id)).length

    // Construit le message
    let body = `📊 Semaine écoulée :\n`
    if (rpeMoy) body += `❤️ RPE moyen : ${rpeMoy}/5\n`
    if (tauxPresence) body += `✅ Présence : ${tauxPresence}%\n`
    if (blessures?.length) body += `🤕 ${blessures.length} blessé(s)\n`
    if (sansRpe > 0) body += `⚠️ ${sansRpe} joueur(s) sans RPE\n`

    const rpeNum = parseFloat(rpeMoy)
    const alerte = rpeNum >= 4.2 ? '🔴 Surcharge détectée' :
                   rpeNum >= 3.5 ? '🟠 Charge élevée' :
                   rpeNum < 2.5 ? '🟡 Charge faible' : '🟢 Charge normale'
    body += alerte

    // Récupère les coachs/admins du club (le schéma push_subscriptions n'a pas de
    // colonne user_role/subscription — mêmes colonnes que partout ailleurs : user_id/
    // endpoint/p256dh/auth, cf. notif-presence-resume.js)
    const { data: coachs } = await supabase.from('staff').select('auth_id')
      .in('role', ['coach', 'admin']).not('auth_id', 'is', null)
    const coachIds = (coachs || []).map(c => c.auth_id)

    const { sent } = coachIds.length
      ? await sendPushToSubscriptions(webpush, supabase, coachIds, {
          title: '📋 Rapport hebdomadaire FC PCL',
          body,
          url: '/dashboard',
          tag: 'rapport-hebdo'
        })
      : { sent: 0 }

    // Bilan individuel « Ma semaine » envoyé à chaque joueur invité : séances, RPE
    // remplis et mot du coach éventuel. Le détail (charge, conseils) est sur son accueil.
    let sentJoueurs = 0
    try {
      sentJoueurs = await envoyerBilansJoueurs(since, now)
    } catch (err) {
      captureError(err, { endpoint: 'rapport-hebdo', etape: 'bilans-joueurs' })
    }

    res.status(200).json({ success: true, sent, sentJoueurs, rpeMoy, tauxPresence })
  } catch (err) {
    console.error('Erreur rapport hebdo:', err)
    captureError(err, { endpoint: 'rapport-hebdo' })
    res.status(500).json({ error: err.message })
  }
}

async function envoyerBilansJoueurs(since, now) {
  const { data: evs } = await supabase.from('evenements').select('id, type')
    .gte('date_heure', since.toISOString()).lte('date_heure', now.toISOString())
  const ids = (evs || []).map(e => e.id)
  const seanceIds = new Set((evs || []).filter(e => e.type === 'seance').map(e => e.id))
  const [{ data: joueurs }, { data: pres }, { data: rpes }, { data: mots }] = await Promise.all([
    supabase.from('joueurs').select('id, auth_id, prenom').eq('archive', false).not('auth_id', 'is', null),
    ids.length ? supabase.from('presences').select('joueur_id, evenement_id, statut').in('evenement_id', ids) : { data: [] },
    ids.length ? supabase.from('rpe').select('joueur_id, evenement_id').in('evenement_id', ids) : { data: [] },
    // Table créée par supabase-mots-coach.sql : en son absence, pas de mention du mot.
    supabase.from('mots_coach').select('joueur_id').gte('created_at', since.toISOString()),
  ])
  const avecMot = new Set((mots || []).map(m => m.joueur_id))
  const rpeFaits = new Set((rpes || []).map(r => `${r.joueur_id}|${r.evenement_id}`))
  let envoyes = 0
  for (const j of (joueurs || [])) {
    const presents = (pres || []).filter(p => p.joueur_id === j.id && (p.statut === 'present' || p.statut === 'exterieur'))
    const seancesPresent = presents.filter(p => seanceIds.has(p.evenement_id)).length
    const rpeOk = presents.filter(p => rpeFaits.has(`${j.id}|${p.evenement_id}`)).length
    if (!presents.length && !avecMot.has(j.id)) continue
    const lignes = []
    if (seanceIds.size) lignes.push(`Séances : ${seancesPresent}/${seanceIds.size}`)
    if (presents.length) lignes.push(`RPE remplis : ${rpeOk}/${presents.length}`)
    if (avecMot.has(j.id)) lignes.push('💬 Le coach t\'a laissé un mot')
    const { sent } = await sendPushToSubscriptions(webpush, supabase, [j.auth_id], {
      title: `📅 Ta semaine${j.prenom ? `, ${j.prenom}` : ''}`,
      body: lignes.join(' · '),
      url: '/mon-dashboard',
      tag: 'ma-semaine',
    })
    envoyes += sent
  }
  return envoyes
}
