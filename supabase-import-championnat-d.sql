-- Équipe D (District 4) 2026-2027 : 132 matchs relevés sur SportEasy le 31/12/2026,
-- avec les 54 résultats connus des journées 1 à 10 et les dates des matchs reportés.
-- 1) page Championnat ; 2) Agenda : nos matchs à venir, rendez-vous 1 h 30 avant.
-- Aucune notification. Un score déjà saisi n'est jamais remplacé. Relançable.
BEGIN;

CREATE TEMP TABLE cal (journee int, jour date, heure time, dom text, ext text, sd int, se int) ON COMMIT DROP;
INSERT INTO cal VALUES
  (1, '2026-11-15', '12:30', 'Pommerit Merzer Es 3', 'Lanvollon Js 4', 2, 4),
  (1, '2026-11-15', '13:00', 'Goudelin Us 2', 'Plehedel Sports 2', 3, 3),
  (1, '2026-11-15', '13:00', 'St Agathon Es 3', 'Fc Plouvara', 1, 2),
  (1, '2026-11-15', '13:00', 'Plouagat Chat Lan Fc 4', 'Fc Yvias 90 2', 3, 1),
  (1, '2026-11-15', '15:00', 'Guingamp SCB', 'Guingamp Mayotte', 2, 6),
  (1, '2027-01-10', '13:00', 'Tremuson As 3', 'Plelo As 3', NULL, NULL),
  (2, '2026-09-20', '13:00', 'Fc Yvias 90 2', 'St Agathon Es 3', 1, 2),
  (2, '2026-09-20', '13:30', 'Lanvollon Js 4', 'Tremuson As 3', 1, 2),
  (2, '2026-09-20', '13:30', 'Plelo As 3', 'Guingamp SCB', 3, 0),
  (2, '2026-09-20', '13:30', 'Pommerit Merzer Es 3', 'Goudelin Us 2', 3, 3),
  (2, '2026-09-20', '13:30', 'Plouagat Chat Lan Fc 4', 'Guingamp Mayotte', 2, 1),
  (2, '2026-09-20', '15:30', 'Fc Plouvara', 'Plehedel Sports 2', 9, 0),
  (3, '2026-10-04', '13:30', 'Goudelin Us 2', 'Fc Plouvara', 1, 5),
  (3, '2026-10-04', '13:30', 'Plehedel Sports 2', 'Fc Yvias 90 2', 6, 0),
  (3, '2026-10-04', '13:30', 'St Agathon Es 3', 'Guingamp Mayotte', 3, 1),
  (3, '2026-10-04', '13:30', 'Plouagat Chat Lan Fc 4', 'Plelo As 3', 4, 4),
  (3, '2026-10-04', '13:30', 'Tremuson As 3', 'Pommerit Merzer Es 3', 0, 2),
  (3, '2026-10-11', '13:00', 'Lanvollon Js 4', 'Guingamp SCB', 4, 1),
  (4, '2026-10-18', '13:00', 'Lanvollon Js 4', 'Plouagat Chat Lan Fc 4', 2, 5),
  (4, '2026-10-18', '13:30', 'Tremuson As 3', 'Goudelin Us 2', 2, 1),
  (4, '2026-10-18', '15:00', 'Fc Yvias 90 2', 'Fc Plouvara', 1, 9),
  (4, '2026-11-01', '13:30', 'Pommerit Merzer Es 3', 'Guingamp SCB', 3, 2),
  (4, '2026-11-01', '15:30', 'Plehedel Sports 2', 'Guingamp Mayotte', 1, 1),
  (4, '2026-11-01', '15:30', 'Plelo As 3', 'St Agathon Es 3', 1, 1),
  (5, '2026-10-25', '13:30', 'Goudelin Us 2', 'Fc Yvias 90 2', 3, 1),
  (5, '2026-10-25', '13:30', 'Plehedel Sports 2', 'Plelo As 3', 2, 1),
  (5, '2026-10-25', '13:30', 'Plouagat Chat Lan Fc 4', 'Pommerit Merzer Es 3', 4, 2),
  (5, '2026-10-25', '15:30', 'Fc Plouvara', 'Guingamp Mayotte', 9, 1),
  (5, '2026-12-18', '20:00', 'Lanvollon Js 4', 'St Agathon Es 3', 1, 2),
  (5, '2027-01-17', '15:30', 'Guingamp SCB', 'Tremuson As 3', NULL, NULL),
  (6, '2026-11-08', '12:30', 'Lanvollon Js 4', 'Plehedel Sports 2', 0, 3),
  (6, '2026-11-08', '13:00', 'Guingamp Mayotte', 'Fc Yvias 90 2', 3, 1),
  (6, '2026-11-08', '13:00', 'Tremuson As 3', 'Plouagat Chat Lan Fc 4', 2, 0),
  (6, '2026-11-08', '15:00', 'Guingamp SCB', 'Goudelin Us 2', 5, 4),
  (6, '2026-11-08', '15:00', 'Plelo As 3', 'Fc Plouvara', 0, 5),
  (6, '2026-11-08', '15:00', 'St Agathon Es 3', 'Pommerit Merzer Es 3', 7, 0),
  (7, '2026-11-22', '13:00', 'Guingamp Mayotte', 'Goudelin Us 2', 3, 2),
  (7, '2026-11-22', '13:00', 'Plehedel Sports 2', 'Pommerit Merzer Es 3', 2, 0),
  (7, '2026-11-22', '13:00', 'St Agathon Es 3', 'Tremuson As 3', 4, 1),
  (7, '2026-11-22', '13:00', 'Plouagat Chat Lan Fc 4', 'Guingamp SCB', 3, 0),
  (7, '2026-11-22', '15:00', 'Fc Plouvara', 'Lanvollon Js 4', 9, 0),
  (7, '2027-01-24', '15:00', 'Fc Yvias 90 2', 'Plelo As 3', NULL, NULL),
  (8, '2026-11-29', '13:00', 'Lanvollon Js 4', 'Fc Yvias 90 2', 3, 1),
  (8, '2026-11-29', '13:00', 'Plelo As 3', 'Guingamp Mayotte', 3, 3),
  (8, '2026-11-29', '13:00', 'Pommerit Merzer Es 3', 'Fc Plouvara', 1, 9),
  (8, '2026-11-29', '13:00', 'Plouagat Chat Lan Fc 4', 'Goudelin Us 2', 0, 3),
  (8, '2026-11-29', '15:00', 'Guingamp SCB', 'St Agathon Es 3', 1, 7),
  (8, '2027-01-24', '13:00', 'Tremuson As 3', 'Plehedel Sports 2', NULL, NULL),
  (9, '2026-12-06', '13:00', 'Goudelin Us 2', 'Plelo As 3', 2, 3),
  (9, '2026-12-06', '13:00', 'Plehedel Sports 2', 'Guingamp SCB', 3, 2),
  (9, '2026-12-06', '13:00', 'St Agathon Es 3', 'Plouagat Chat Lan Fc 4', 5, 2),
  (9, '2026-12-06', '15:00', 'Fc Plouvara', 'Tremuson As 3', 4, 0),
  (9, '2026-12-06', '15:00', 'Guingamp Mayotte', 'Lanvollon Js 4', 6, 1),
  (9, '2027-02-07', '13:00', 'Fc Yvias 90 2', 'Pommerit Merzer Es 3', NULL, NULL),
  (10, '2026-12-13', '12:15', 'Lanvollon Js 4', 'Plelo As 3', 3, 0),
  (10, '2026-12-13', '13:00', 'Pommerit Merzer Es 3', 'Guingamp Mayotte', 4, 3),
  (10, '2026-12-13', '13:00', 'Plouagat Chat Lan Fc 4', 'Plehedel Sports 2', 5, 1),
  (10, '2026-12-13', '13:00', 'Tremuson As 3', 'Fc Yvias 90 2', 2, 0),
  (10, '2026-12-13', '15:00', 'Guingamp SCB', 'Fc Plouvara', 3, 6),
  (10, '2027-01-24', '13:00', 'St Agathon Es 3', 'Goudelin Us 2', NULL, NULL),
  (11, '2027-01-31', '13:00', 'Fc Yvias 90 2', 'Guingamp SCB', NULL, NULL),
  (11, '2027-01-31', '13:00', 'Lanvollon Js 4', 'Goudelin Us 2', NULL, NULL),
  (11, '2027-01-31', '13:00', 'Plehedel Sports 2', 'St Agathon Es 3', NULL, NULL),
  (11, '2027-01-31', '15:00', 'Fc Plouvara', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (11, '2027-01-31', '15:00', 'Guingamp Mayotte', 'Tremuson As 3', NULL, NULL),
  (11, '2027-01-31', '15:00', 'Plelo As 3', 'Pommerit Merzer Es 3', NULL, NULL),
  (12, '2027-02-14', '13:00', 'Goudelin Us 2', 'Pommerit Merzer Es 3', NULL, NULL),
  (12, '2027-02-14', '13:00', 'Guingamp Mayotte', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (12, '2027-02-14', '13:00', 'Plehedel Sports 2', 'Fc Plouvara', NULL, NULL),
  (12, '2027-02-14', '13:00', 'St Agathon Es 3', 'Fc Yvias 90 2', NULL, NULL),
  (12, '2027-02-14', '13:00', 'Tremuson As 3', 'Lanvollon Js 4', NULL, NULL),
  (12, '2027-02-14', '15:00', 'Guingamp SCB', 'Plelo As 3', NULL, NULL),
  (13, '2027-02-21', '13:00', 'Fc Yvias 90 2', 'Plehedel Sports 2', NULL, NULL),
  (13, '2027-02-21', '13:30', 'Guingamp SCB', 'Lanvollon Js 4', NULL, NULL),
  (13, '2027-02-21', '13:30', 'Pommerit Merzer Es 3', 'Tremuson As 3', NULL, NULL),
  (13, '2027-02-21', '15:30', 'Fc Plouvara', 'Goudelin Us 2', NULL, NULL),
  (13, '2027-02-21', '15:30', 'Guingamp Mayotte', 'St Agathon Es 3', NULL, NULL),
  (13, '2027-02-21', '15:30', 'Plelo As 3', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (14, '2027-03-14', '13:30', 'Goudelin Us 2', 'Tremuson As 3', NULL, NULL),
  (14, '2027-03-14', '13:30', 'Guingamp Mayotte', 'Plehedel Sports 2', NULL, NULL),
  (14, '2027-03-14', '13:30', 'St Agathon Es 3', 'Plelo As 3', NULL, NULL),
  (14, '2027-03-14', '13:30', 'Plouagat Chat Lan Fc 4', 'Lanvollon Js 4', NULL, NULL),
  (14, '2027-03-14', '15:30', 'Fc Plouvara', 'Fc Yvias 90 2', NULL, NULL),
  (14, '2027-03-14', '15:30', 'Guingamp SCB', 'Pommerit Merzer Es 3', NULL, NULL),
  (15, '2027-03-21', '13:00', 'Fc Yvias 90 2', 'Goudelin Us 2', NULL, NULL),
  (15, '2027-03-21', '13:30', 'Pommerit Merzer Es 3', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (15, '2027-03-21', '13:30', 'St Agathon Es 3', 'Lanvollon Js 4', NULL, NULL),
  (15, '2027-03-21', '13:30', 'Tremuson As 3', 'Guingamp SCB', NULL, NULL),
  (15, '2027-03-21', '15:30', 'Guingamp Mayotte', 'Fc Plouvara', NULL, NULL),
  (15, '2027-03-21', '15:30', 'Plelo As 3', 'Plehedel Sports 2', NULL, NULL),
  (16, '2027-04-04', '13:00', 'Fc Yvias 90 2', 'Guingamp Mayotte', NULL, NULL),
  (16, '2027-04-04', '13:30', 'Goudelin Us 2', 'Guingamp SCB', NULL, NULL),
  (16, '2027-04-04', '13:30', 'Plehedel Sports 2', 'Lanvollon Js 4', NULL, NULL),
  (16, '2027-04-04', '13:30', 'Pommerit Merzer Es 3', 'St Agathon Es 3', NULL, NULL),
  (16, '2027-04-04', '13:30', 'Plouagat Chat Lan Fc 4', 'Tremuson As 3', NULL, NULL),
  (16, '2027-04-04', '15:30', 'Fc Plouvara', 'Plelo As 3', NULL, NULL),
  (17, '2027-04-11', '12:45', 'Lanvollon Js 4', 'Fc Plouvara', NULL, NULL),
  (17, '2027-04-11', '13:30', 'Pommerit Merzer Es 3', 'Plehedel Sports 2', NULL, NULL),
  (17, '2027-04-11', '13:30', 'Tremuson As 3', 'St Agathon Es 3', NULL, NULL),
  (17, '2027-04-11', '15:30', 'Goudelin Us 2', 'Guingamp Mayotte', NULL, NULL),
  (17, '2027-04-11', '15:30', 'Guingamp SCB', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (17, '2027-04-11', '15:30', 'Plelo As 3', 'Fc Yvias 90 2', NULL, NULL),
  (18, '2027-04-18', '13:00', 'Fc Yvias 90 2', 'Lanvollon Js 4', NULL, NULL),
  (18, '2027-04-18', '13:30', 'Goudelin Us 2', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (18, '2027-04-18', '13:30', 'Plehedel Sports 2', 'Tremuson As 3', NULL, NULL),
  (18, '2027-04-18', '13:30', 'St Agathon Es 3', 'Guingamp SCB', NULL, NULL),
  (18, '2027-04-18', '15:30', 'Fc Plouvara', 'Pommerit Merzer Es 3', NULL, NULL),
  (18, '2027-04-18', '15:30', 'Guingamp Mayotte', 'Plelo As 3', NULL, NULL),
  (19, '2027-04-25', '13:30', 'Lanvollon Js 4', 'Guingamp Mayotte', NULL, NULL),
  (19, '2027-04-25', '13:30', 'Pommerit Merzer Es 3', 'Fc Yvias 90 2', NULL, NULL),
  (19, '2027-04-25', '13:30', 'Plouagat Chat Lan Fc 4', 'St Agathon Es 3', NULL, NULL),
  (19, '2027-04-25', '13:30', 'Tremuson As 3', 'Fc Plouvara', NULL, NULL),
  (19, '2027-04-25', '15:30', 'Guingamp SCB', 'Plehedel Sports 2', NULL, NULL),
  (19, '2027-04-25', '15:30', 'Plelo As 3', 'Goudelin Us 2', NULL, NULL),
  (20, '2027-05-02', '13:00', 'Fc Yvias 90 2', 'Tremuson As 3', NULL, NULL),
  (20, '2027-05-02', '13:30', 'Goudelin Us 2', 'St Agathon Es 3', NULL, NULL),
  (20, '2027-05-02', '13:30', 'Plehedel Sports 2', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (20, '2027-05-02', '15:30', 'Fc Plouvara', 'Guingamp SCB', NULL, NULL),
  (20, '2027-05-02', '15:30', 'Guingamp Mayotte', 'Pommerit Merzer Es 3', NULL, NULL),
  (20, '2027-05-02', '15:30', 'Plelo As 3', 'Lanvollon Js 4', NULL, NULL),
  (21, '2027-05-23', '13:30', 'Goudelin Us 2', 'Lanvollon Js 4', NULL, NULL),
  (21, '2027-05-23', '13:30', 'Pommerit Merzer Es 3', 'Plelo As 3', NULL, NULL),
  (21, '2027-05-23', '13:30', 'St Agathon Es 3', 'Plehedel Sports 2', NULL, NULL),
  (21, '2027-05-23', '13:30', 'Plouagat Chat Lan Fc 4', 'Fc Plouvara', NULL, NULL),
  (21, '2027-05-23', '13:30', 'Tremuson As 3', 'Guingamp Mayotte', NULL, NULL),
  (21, '2027-05-23', '15:30', 'Guingamp SCB', 'Fc Yvias 90 2', NULL, NULL),
  (22, '2027-05-30', '13:00', 'Fc Yvias 90 2', 'Plouagat Chat Lan Fc 4', NULL, NULL),
  (22, '2027-05-30', '13:30', 'Lanvollon Js 4', 'Pommerit Merzer Es 3', NULL, NULL),
  (22, '2027-05-30', '13:30', 'Plehedel Sports 2', 'Goudelin Us 2', NULL, NULL),
  (22, '2027-05-30', '15:30', 'Fc Plouvara', 'St Agathon Es 3', NULL, NULL),
  (22, '2027-05-30', '15:30', 'Guingamp Mayotte', 'Guingamp SCB', NULL, NULL),
  (22, '2027-05-30', '15:30', 'Plelo As 3', 'Tremuson As 3', NULL, NULL);

INSERT INTO championnat_config (saison, equipe, notre_equipe) VALUES (2026, 'D', 'Plouagat Chat Lan Fc 4')
ON CONFLICT (saison, equipe) DO UPDATE SET notre_equipe = EXCLUDED.notre_equipe;

UPDATE championnat_matchs m SET score_dom = c.sd, score_ext = c.se FROM cal c
WHERE m.saison = 2026 AND m.equipe = 'D' AND lower(m.equipe_dom) = lower(c.dom) AND lower(m.equipe_ext) = lower(c.ext)
  AND m.score_dom IS NULL AND m.score_ext IS NULL AND c.sd IS NOT NULL;

INSERT INTO championnat_matchs (saison, equipe, journee, date_match, equipe_dom, equipe_ext, score_dom, score_ext)
SELECT 2026, 'D', c.journee, c.jour, c.dom, c.ext, c.sd, c.se FROM cal c
WHERE NOT EXISTS (SELECT 1 FROM championnat_matchs m WHERE m.saison = 2026 AND m.equipe = 'D'
  AND lower(m.equipe_dom) = lower(c.dom) AND lower(m.equipe_ext) = lower(c.ext));

-- Agenda : pas de doublon si l'équipe D a déjà un match ce jour-là.
INSERT INTO evenements (type, titre, date_heure, rdv_heure, domicile, match_type, equipe)
SELECT 'match', 'vs ' || CASE WHEN c.dom LIKE 'Plouagat%' THEN c.ext ELSE c.dom END,
  c.jour + c.heure, to_char(c.heure - interval '1 hour 30 minutes', 'HH24:MI'), c.dom LIKE 'Plouagat%', 'championnat', 'D'
FROM cal c
WHERE (c.dom LIKE 'Plouagat%' OR c.ext LIKE 'Plouagat%') AND c.jour >= current_date
  AND NOT EXISTS (SELECT 1 FROM evenements e WHERE e.type = 'match' AND e.equipe = 'D' AND e.date_heure::date = c.jour);

COMMIT;

-- Attendu : 132 matchs, 54 scores ; notre équipe 19 points ; 12 matchs à venir dans l'Agenda.
WITH m AS (SELECT * FROM championnat_matchs WHERE saison = 2026 AND equipe = 'D'),
n AS (SELECT CASE WHEN equipe_dom LIKE 'Plouagat%' THEN score_dom ELSE score_ext END AS p,
  CASE WHEN equipe_dom LIKE 'Plouagat%' THEN score_ext ELSE score_dom END AS c
  FROM m WHERE score_dom IS NOT NULL AND (equipe_dom LIKE 'Plouagat%' OR equipe_ext LIKE 'Plouagat%'))
SELECT '1. Total' AS quoi, count(*) || ' matchs, ' || count(score_dom) || ' scores' AS detail FROM m
UNION ALL
SELECT '2. Notre équipe', count(*) || ' matchs, ' || sum(CASE WHEN p > c THEN 3 WHEN p = c THEN 1 ELSE 0 END) || ' points, ' || sum(p) || ' buts pour, ' || sum(c) || ' contre' FROM n
UNION ALL
SELECT '3. Agenda', to_char(date_heure, 'YYYY-MM-DD HH24:MI') || ' ' || titre || CASE WHEN domicile THEN ' (dom.)' ELSE ' (ext.)' END || ', RDV ' || coalesce(rdv_heure, '?')
FROM evenements WHERE type = 'match' AND equipe = 'D' AND date_heure >= current_date
ORDER BY 1, 2;
