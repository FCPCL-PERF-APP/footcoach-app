-- Tous les matchs à venir (équipes A à D) : rendez-vous 1 h 30 avant le coup d'envoi.
-- Remplace aussi les heures déjà saisies. À ne pas relancer après avoir adapté les déplacements.
UPDATE evenements SET rdv_heure = to_char(date_heure - interval '1 hour 30 minutes', 'HH24:MI')
WHERE type = 'match' AND date_heure >= current_date
  AND date_heure::time >= time '08:00'; -- un match à 00:00 n'a pas encore d'horaire

SELECT coalesce(equipe, 'A') AS equipe, to_char(date_heure, 'DD/MM/YYYY') AS date, titre,
  CASE WHEN domicile THEN 'domicile' ELSE 'extérieur' END AS lieu,
  to_char(date_heure, 'HH24:MI') AS match, coalesce(rdv_heure, 'à remplir') AS rdv
FROM evenements WHERE type = 'match' AND date_heure >= current_date ORDER BY equipe, date_heure;
