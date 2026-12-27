-- Équipe A : rendez-vous 1 h 30 avant les matchs à domicile à venir qui n'en ont pas.
-- Ne touche ni aux déplacements, ni aux heures déjà saisies. Relançable.
UPDATE evenements SET rdv_heure = to_char(date_heure - interval '1 hour 30 minutes', 'HH24:MI')
WHERE type = 'match' AND coalesce(equipe, 'A') = 'A' AND domicile IS TRUE
  AND date_heure >= current_date AND coalesce(trim(rdv_heure), '') = '';

SELECT to_char(date_heure, 'DD/MM/YYYY') AS date, titre, CASE WHEN domicile THEN 'domicile' ELSE 'extérieur' END AS lieu,
  to_char(date_heure, 'HH24:MI') AS match, coalesce(nullif(trim(rdv_heure), ''), 'à remplir') AS rdv
FROM evenements WHERE type = 'match' AND coalesce(equipe, 'A') = 'A' AND date_heure >= current_date ORDER BY date_heure;
