-- Championnat B (District 2, poule D) et C (District 3, poule E) : calendrier définitif du
-- district (PDF des 06 et 07/08/2026, qui remplacent ceux du 30/07/2026).
-- Mêmes équipes, mêmes dates : seul l'ordre des rencontres change. Chaque match est remis à sa
-- journée AVEC son score. Une date corrigée à la main sur un match resté à sa journée est gardée.
-- Aucun score modifié ni perdu. Relançable.
BEGIN;

CREATE TEMP TABLE jours (journee int, jour date) ON COMMIT DROP;
INSERT INTO jours VALUES
  (1, '2026-09-06'),
  (2, '2026-09-20'),
  (3, '2026-10-04'),
  (4, '2026-10-18'),
  (5, '2026-10-25'),
  (6, '2026-11-08'),
  (7, '2026-11-22'),
  (8, '2026-11-29'),
  (9, '2026-12-06'),
  (10, '2026-12-13'),
  (11, '2027-01-31'),
  (12, '2027-02-14'),
  (13, '2027-02-21'),
  (14, '2027-03-14'),
  (15, '2027-03-21'),
  (16, '2027-04-04'),
  (17, '2027-04-11'),
  (18, '2027-04-18'),
  (19, '2027-04-25'),
  (20, '2027-05-02'),
  (21, '2027-05-23'),
  (22, '2027-05-30');

-- Matchs aller ; le retour est le même match inversé (J1 -> J22, J2 -> J12, ... J11 -> J21).
CREATE TEMP TABLE aller (equipe text, journee int, matchs text) ON COMMIT DROP;
INSERT INTO aller VALUES
  ('B', 1, 'Boqueho Et - St Nicolas Usap; Kerien Magoar As - Plouagat Chat Lan Fc 2; La Meaugon As - St Brandan Quint Fc 3; Ploufragan Assh - La Croix Corlay Fc 2; Plougernevel K.Breiz - Graces As; Rostrenen Fc 2 - St Julien As'),
  ('B', 2, 'Graces As - Rostrenen Fc 2; La Meaugon As - Ploufragan Assh; Plouagat Chat Lan Fc 2 - Plougernevel K.Breiz; St Brandan Quint Fc 3 - Boqueho Et; St Julien As - La Croix Corlay Fc 2; St Nicolas Usap - Kerien Magoar As'),
  ('B', 3, 'Boqueho Et - La Meaugon As; Kerien Magoar As - St Brandan Quint Fc 3; La Croix Corlay Fc 2 - Graces As; Ploufragan Assh - St Julien As; Plougernevel K.Breiz - St Nicolas Usap; Rostrenen Fc 2 - Plouagat Chat Lan Fc 2'),
  ('B', 4, 'Boqueho Et - Ploufragan Assh; Graces As - St Julien As; La Meaugon As - Kerien Magoar As; Plouagat Chat Lan Fc 2 - La Croix Corlay Fc 2; St Brandan Quint Fc 3 - Plougernevel K.Breiz; St Nicolas Usap - Rostrenen Fc 2'),
  ('B', 5, 'Kerien Magoar As - Boqueho Et; La Croix Corlay Fc 2 - St Nicolas Usap; Ploufragan Assh - Graces As; Plougernevel K.Breiz - La Meaugon As; Rostrenen Fc 2 - St Brandan Quint Fc 3; St Julien As - Plouagat Chat Lan Fc 2'),
  ('B', 6, 'Boqueho Et - Plougernevel K.Breiz; Kerien Magoar As - Ploufragan Assh; La Meaugon As - Rostrenen Fc 2; Plouagat Chat Lan Fc 2 - Graces As; St Brandan Quint Fc 3 - La Croix Corlay Fc 2; St Nicolas Usap - St Julien As'),
  ('B', 7, 'Graces As - St Nicolas Usap; La Croix Corlay Fc 2 - La Meaugon As; Ploufragan Assh - Plouagat Chat Lan Fc 2; Plougernevel K.Breiz - Kerien Magoar As; Rostrenen Fc 2 - Boqueho Et; St Julien As - St Brandan Quint Fc 3'),
  ('B', 8, 'Boqueho Et - La Croix Corlay Fc 2; Kerien Magoar As - Rostrenen Fc 2; La Meaugon As - St Julien As; Plougernevel K.Breiz - Ploufragan Assh; St Brandan Quint Fc 3 - Graces As; St Nicolas Usap - Plouagat Chat Lan Fc 2'),
  ('B', 9, 'Graces As - La Meaugon As; La Croix Corlay Fc 2 - Kerien Magoar As; Plouagat Chat Lan Fc 2 - St Brandan Quint Fc 3; Ploufragan Assh - St Nicolas Usap; Rostrenen Fc 2 - Plougernevel K.Breiz; St Julien As - Boqueho Et'),
  ('B', 10, 'Boqueho Et - Graces As; Kerien Magoar As - St Julien As; La Meaugon As - Plouagat Chat Lan Fc 2; Plougernevel K.Breiz - La Croix Corlay Fc 2; Rostrenen Fc 2 - Ploufragan Assh; St Brandan Quint Fc 3 - St Nicolas Usap'),
  ('B', 11, 'Graces As - Kerien Magoar As; La Croix Corlay Fc 2 - Rostrenen Fc 2; Plouagat Chat Lan Fc 2 - Boqueho Et; St Brandan Quint Fc 3 - Ploufragan Assh; St Julien As - Plougernevel K.Breiz; St Nicolas Usap - La Meaugon As'),
  ('C', 1, 'Boqueho Et 2 - Ploufragan Fc 3; Bringolo As - St Brieuc Fo 2; Lantic Fc 2 - Plerin Fc 3; Pordic Binic Fc 3 - St Quay Port Fc 2; Tremeloir Rodo Fc - St Brieuc Racing 2; Tremuson As 2 - Plouagat Chat Lan Fc 3'),
  ('C', 2, 'Boqueho Et 2 - Lantic Fc 2; Plouagat Chat Lan Fc 3 - Bringolo As; Ploufragan Fc 3 - Tremeloir Rodo Fc; St Brieuc Fo 2 - Pordic Binic Fc 3; St Brieuc Racing 2 - Tremuson As 2; St Quay Port Fc 2 - Plerin Fc 3'),
  ('C', 3, 'Bringolo As - St Brieuc Racing 2; Lantic Fc 2 - St Quay Port Fc 2; Plerin Fc 3 - St Brieuc Fo 2; Pordic Binic Fc 3 - Plouagat Chat Lan Fc 3; Tremeloir Rodo Fc - Boqueho Et 2; Tremuson As 2 - Ploufragan Fc 3'),
  ('C', 4, 'Boqueho Et 2 - Tremuson As 2; Plouagat Chat Lan Fc 3 - Plerin Fc 3; Ploufragan Fc 3 - Bringolo As; St Brieuc Fo 2 - St Quay Port Fc 2; St Brieuc Racing 2 - Pordic Binic Fc 3; Tremeloir Rodo Fc - Lantic Fc 2'),
  ('C', 5, 'Bringolo As - Boqueho Et 2; Lantic Fc 2 - St Brieuc Fo 2; Plerin Fc 3 - St Brieuc Racing 2; Pordic Binic Fc 3 - Ploufragan Fc 3; St Quay Port Fc 2 - Plouagat Chat Lan Fc 3; Tremuson As 2 - Tremeloir Rodo Fc'),
  ('C', 6, 'Boqueho Et 2 - Pordic Binic Fc 3; Plouagat Chat Lan Fc 3 - St Brieuc Fo 2; Ploufragan Fc 3 - Plerin Fc 3; St Brieuc Racing 2 - St Quay Port Fc 2; Tremeloir Rodo Fc - Bringolo As; Tremuson As 2 - Lantic Fc 2'),
  ('C', 7, 'Bringolo As - Tremuson As 2; Lantic Fc 2 - Plouagat Chat Lan Fc 3; Plerin Fc 3 - Boqueho Et 2; Pordic Binic Fc 3 - Tremeloir Rodo Fc; St Brieuc Fo 2 - St Brieuc Racing 2; St Quay Port Fc 2 - Ploufragan Fc 3'),
  ('C', 8, 'Boqueho Et 2 - St Quay Port Fc 2; Bringolo As - Lantic Fc 2; Ploufragan Fc 3 - St Brieuc Fo 2; St Brieuc Racing 2 - Plouagat Chat Lan Fc 3; Tremeloir Rodo Fc - Plerin Fc 3; Tremuson As 2 - Pordic Binic Fc 3'),
  ('C', 9, 'Lantic Fc 2 - St Brieuc Racing 2; Plerin Fc 3 - Tremuson As 2; Plouagat Chat Lan Fc 3 - Ploufragan Fc 3; Pordic Binic Fc 3 - Bringolo As; St Brieuc Fo 2 - Boqueho Et 2; St Quay Port Fc 2 - Tremeloir Rodo Fc'),
  ('C', 10, 'Boqueho Et 2 - Plouagat Chat Lan Fc 3; Bringolo As - Plerin Fc 3; Ploufragan Fc 3 - St Brieuc Racing 2; Pordic Binic Fc 3 - Lantic Fc 2; Tremeloir Rodo Fc - St Brieuc Fo 2; Tremuson As 2 - St Quay Port Fc 2'),
  ('C', 11, 'Plerin Fc 3 - Pordic Binic Fc 3; Plouagat Chat Lan Fc 3 - Tremeloir Rodo Fc; Ploufragan Fc 3 - Lantic Fc 2; St Brieuc Fo 2 - Tremuson As 2; St Brieuc Racing 2 - Boqueho Et 2; St Quay Port Fc 2 - Bringolo As');

CREATE TEMP TABLE cal ON COMMIT DROP AS
WITH a AS (
  SELECT equipe, journee, split_part(x, ' - ', 1) AS dom, split_part(x, ' - ', 2) AS ext
  FROM aller, unnest(string_to_array(matchs, '; ')) AS x
), t AS (
  SELECT equipe, journee, dom, ext FROM a
  UNION ALL SELECT equipe, CASE journee WHEN 1 THEN 22 ELSE journee + 10 END, ext, dom FROM a
)
SELECT t.*, j.jour,
  regexp_replace(regexp_replace(lower(dom), ' 1$', ''), '[^a-z0-9]+', '', 'g') AS cd, regexp_replace(regexp_replace(lower(ext), ' 1$', ''), '[^a-z0-9]+', '', 'g') AS ce
FROM t JOIN jours j USING (journee);

-- Chaque match déjà dans l'appli, rapproché du calendrier ; rang 1 = la ligne à garder (avec score d'abord).
CREATE TEMP TABLE lien ON COMMIT DROP AS
SELECT m.id, c.journee, c.jour, c.dom, c.ext, m.score_dom, m.score_ext,
  row_number() OVER w AS rang, first_value(m.score_dom) OVER w AS sd, first_value(m.score_ext) OVER w AS se
FROM championnat_matchs m
JOIN cal c ON c.equipe = m.equipe
  AND c.cd = regexp_replace(regexp_replace(lower(trim(m.equipe_dom)), ' 1$', ''), '[^a-z0-9]+', '', 'g')
  AND c.ce = regexp_replace(regexp_replace(lower(trim(m.equipe_ext)), ' 1$', ''), '[^a-z0-9]+', '', 'g')
WHERE m.saison = 2026
WINDOW w AS (PARTITION BY c.equipe, c.cd, c.ce
  ORDER BY (m.score_dom IS NOT NULL AND m.score_ext IS NOT NULL) DESC, (m.journee = c.journee) DESC, m.created_at, m.id);

-- Doublons créés par un import : supprimés seulement s'ils sont sans score ou avec le même score.
DELETE FROM championnat_matchs m USING lien l
WHERE m.id = l.id AND l.rang > 1
  AND ((l.score_dom IS NULL AND l.score_ext IS NULL) OR (l.score_dom = l.sd AND l.score_ext = l.se));

UPDATE championnat_matchs m SET equipe_dom = l.dom, equipe_ext = l.ext, journee = l.journee,
  date_match = CASE WHEN m.journee = l.journee THEN coalesce(m.date_match, l.jour) ELSE l.jour END
FROM lien l WHERE m.id = l.id;

INSERT INTO championnat_matchs (saison, equipe, journee, date_match, equipe_dom, equipe_ext)
SELECT 2026, c.equipe, c.journee, c.jour, c.dom, c.ext FROM cal c
WHERE NOT EXISTS (SELECT 1 FROM championnat_matchs m WHERE m.saison = 2026 AND m.equipe = c.equipe
  AND m.equipe_dom = c.dom AND m.equipe_ext = c.ext);

-- Agenda : nos matchs à venir dont l'adversaire change (même jour, même lieu). La fiche est
-- modifiée, pas recréée ; rendez-vous remis à 1 h 30 avant.
CREATE TEMP TABLE ag (equipe text, jour date, avant text, apres text, heure time) ON COMMIT DROP;
INSERT INTO ag VALUES
  ('B', '2027-03-14', 'La Meaugon As', 'La Croix Corlay Fc 2', '13:30'),
  ('B', '2027-05-02', 'La Croix Corlay Fc 2', 'La Meaugon As', '15:30'),
  ('C', '2027-01-31', 'St Quay Port Fc 2', 'Tremeloir Rodo Fc', '13:00'),
  ('C', '2027-02-14', 'St Brieuc Racing 2', 'Bringolo As', '15:00'),
  ('C', '2027-03-21', 'Bringolo As', 'St Quay Port Fc 2', '13:30'),
  ('C', '2027-04-18', 'Tremeloir Rodo Fc', 'St Brieuc Racing 2', '13:30'),
  ('C', '2027-05-23', 'St Quay Port Fc 2', 'Tremeloir Rodo Fc', '15:30');

UPDATE evenements e SET titre = 'vs ' || a.apres, date_heure = a.jour + a.heure,
  rdv_heure = to_char(a.heure - interval '1 hour 30 minutes', 'HH24:MI')
FROM ag a
WHERE e.type = 'match' AND e.equipe = a.equipe AND e.date_heure::date = a.jour AND a.jour >= current_date
  AND lower(trim(e.titre)) = lower('vs ' || a.avant);

COMMIT;

-- Contrôle : 132 matchs par équipe, puis nos matchs à venir, puis ce qui est « à vérifier ».
WITH m AS (SELECT * FROM championnat_matchs WHERE saison = 2026 AND equipe IN ('B', 'C'))
SELECT equipe, '1. Total' AS quoi, count(*) || ' matchs, ' || count(score_dom) || ' scores' AS detail FROM m GROUP BY equipe
UNION ALL
SELECT equipe, '2. À VÉRIFIER : score sur un match à venir', 'J' || journee || ' ' || equipe_dom || ' ' || score_dom || '-' || score_ext || ' ' || equipe_ext
FROM m WHERE score_dom IS NOT NULL AND date_match > current_date
UNION ALL
SELECT equipe, '3. À VÉRIFIER : journée avec trop de matchs', 'J' || journee || ' : ' || count(*) || ' matchs' FROM m GROUP BY equipe, journee HAVING count(*) > 6
UNION ALL
SELECT equipe, '4. Joué, score manquant', 'J' || journee || ' : ' || count(*) || ' match(s)' FROM m
WHERE score_dom IS NULL AND date_match < current_date GROUP BY equipe, journee
UNION ALL
SELECT equipe, '5. Agenda', to_char(date_heure, 'DD/MM/YYYY HH24:MI') || ' ' || titre || CASE WHEN domicile THEN ' (dom.)' ELSE ' (ext.)' END || ', RDV ' || coalesce(rdv_heure, '?')
FROM evenements WHERE type = 'match' AND match_type = 'championnat' AND equipe IN ('B', 'C') AND date_heure >= current_date
ORDER BY 2, 1, 3;
