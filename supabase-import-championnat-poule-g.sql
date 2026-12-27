-- Calendrier complet R3 / Poule G 2026-2027 (132 matchs), extrait du PDF officiel de la
-- Ligue de Bretagne (« Calendriers-R3-2026-2027-2.pdf », pages 31 à 35).
-- Complète championnat_matchs : ajoute les matchs absents, remet la bonne journée, remplit
-- les dates vides. Ne touche ni aux scores, ni aux dates déjà saisies (matchs reportés).
-- Si un match existant n'est pas reconnu ou est en double, rien n'est modifié. Relançable.
BEGIN;

CREATE TEMP TABLE cal (journee int, date_match date, dom text, ext text) ON COMMIT DROP;
INSERT INTO cal VALUES
  (1, '2026-09-06', 'Begard Cs', 'Trebeurden Pleum Fc'),
  (1, '2026-09-06', 'Lannion Fc 3', 'St Agathon Es'),
  (1, '2026-09-06', 'Lanvollon Js', 'Cavan Js'),
  (1, '2026-09-06', 'Perros Louannec Us', 'Rospez Cs'),
  (1, '2026-09-06', 'Plouagat Chat Lan Fc', 'Pont. Ent Trieux Fc'),
  (1, '2026-09-06', 'Treguier Tregor Fc', 'Lannion Servel As'),
  (2, '2026-09-20', 'Begard Cs', 'Lanvollon Js'),
  (2, '2026-09-20', 'Lannion Servel As', 'Cavan Js'),
  (2, '2026-09-20', 'Pont. Ent Trieux Fc', 'Treguier Tregor Fc'),
  (2, '2026-09-20', 'Rospez Cs', 'Plouagat Chat Lan Fc'),
  (2, '2026-09-20', 'St Agathon Es', 'Perros Louannec Us'),
  (2, '2026-09-20', 'Trebeurden Pleum Fc', 'Lannion Fc 3'),
  (3, '2026-10-04', 'Cavan Js', 'Pont. Ent Trieux Fc'),
  (3, '2026-10-04', 'Lannion Fc 3', 'Begard Cs'),
  (3, '2026-10-04', 'Lanvollon Js', 'Lannion Servel As'),
  (3, '2026-10-04', 'Perros Louannec Us', 'Trebeurden Pleum Fc'),
  (3, '2026-10-04', 'Plouagat Chat Lan Fc', 'St Agathon Es'),
  (3, '2026-10-04', 'Treguier Tregor Fc', 'Rospez Cs'),
  (4, '2026-10-18', 'Begard Cs', 'Perros Louannec Us'),
  (4, '2026-10-18', 'Lannion Fc 3', 'Lanvollon Js'),
  (4, '2026-10-18', 'Pont. Ent Trieux Fc', 'Lannion Servel As'),
  (4, '2026-10-18', 'Rospez Cs', 'Cavan Js'),
  (4, '2026-10-18', 'St Agathon Es', 'Treguier Tregor Fc'),
  (4, '2026-10-18', 'Trebeurden Pleum Fc', 'Plouagat Chat Lan Fc'),
  (5, '2026-10-25', 'Cavan Js', 'St Agathon Es'),
  (5, '2026-10-25', 'Lannion Servel As', 'Rospez Cs'),
  (5, '2026-10-25', 'Lanvollon Js', 'Pont. Ent Trieux Fc'),
  (5, '2026-10-25', 'Perros Louannec Us', 'Lannion Fc 3'),
  (5, '2026-10-25', 'Plouagat Chat Lan Fc', 'Begard Cs'),
  (5, '2026-10-25', 'Treguier Tregor Fc', 'Trebeurden Pleum Fc'),
  (6, '2026-11-08', 'Begard Cs', 'Treguier Tregor Fc'),
  (6, '2026-11-08', 'Lannion Fc 3', 'Plouagat Chat Lan Fc'),
  (6, '2026-11-08', 'Perros Louannec Us', 'Lanvollon Js'),
  (6, '2026-11-08', 'Rospez Cs', 'Pont. Ent Trieux Fc'),
  (6, '2026-11-08', 'St Agathon Es', 'Lannion Servel As'),
  (6, '2026-11-08', 'Trebeurden Pleum Fc', 'Cavan Js'),
  (7, '2026-11-22', 'Cavan Js', 'Begard Cs'),
  (7, '2026-11-22', 'Lannion Servel As', 'Trebeurden Pleum Fc'),
  (7, '2026-11-22', 'Lanvollon Js', 'Rospez Cs'),
  (7, '2026-11-22', 'Plouagat Chat Lan Fc', 'Perros Louannec Us'),
  (7, '2026-11-22', 'Pont. Ent Trieux Fc', 'St Agathon Es'),
  (7, '2026-11-22', 'Treguier Tregor Fc', 'Lannion Fc 3'),
  (8, '2026-11-29', 'Begard Cs', 'Lannion Servel As'),
  (8, '2026-11-29', 'Lannion Fc 3', 'Cavan Js'),
  (8, '2026-11-29', 'Perros Louannec Us', 'Treguier Tregor Fc'),
  (8, '2026-11-29', 'Plouagat Chat Lan Fc', 'Lanvollon Js'),
  (8, '2026-11-29', 'St Agathon Es', 'Rospez Cs'),
  (8, '2026-11-29', 'Trebeurden Pleum Fc', 'Pont. Ent Trieux Fc'),
  (9, '2026-12-06', 'Cavan Js', 'Perros Louannec Us'),
  (9, '2026-12-06', 'Lannion Servel As', 'Lannion Fc 3'),
  (9, '2026-12-06', 'Lanvollon Js', 'St Agathon Es'),
  (9, '2026-12-06', 'Pont. Ent Trieux Fc', 'Begard Cs'),
  (9, '2026-12-06', 'Rospez Cs', 'Trebeurden Pleum Fc'),
  (9, '2026-12-06', 'Treguier Tregor Fc', 'Plouagat Chat Lan Fc'),
  (10, '2026-12-13', 'Begard Cs', 'Rospez Cs'),
  (10, '2026-12-13', 'Lannion Fc 3', 'Pont. Ent Trieux Fc'),
  (10, '2026-12-13', 'Perros Louannec Us', 'Lannion Servel As'),
  (10, '2026-12-13', 'Plouagat Chat Lan Fc', 'Cavan Js'),
  (10, '2026-12-13', 'Trebeurden Pleum Fc', 'St Agathon Es'),
  (10, '2026-12-13', 'Treguier Tregor Fc', 'Lanvollon Js'),
  (11, '2027-01-31', 'Cavan Js', 'Treguier Tregor Fc'),
  (11, '2027-01-31', 'Lannion Servel As', 'Plouagat Chat Lan Fc'),
  (11, '2027-01-31', 'Pont. Ent Trieux Fc', 'Perros Louannec Us'),
  (11, '2027-01-31', 'Rospez Cs', 'Lannion Fc 3'),
  (11, '2027-01-31', 'St Agathon Es', 'Begard Cs'),
  (11, '2027-01-31', 'Trebeurden Pleum Fc', 'Lanvollon Js'),
  (12, '2027-02-14', 'Cavan Js', 'Lannion Servel As'),
  (12, '2027-02-14', 'Lannion Fc 3', 'Trebeurden Pleum Fc'),
  (12, '2027-02-14', 'Lanvollon Js', 'Begard Cs'),
  (12, '2027-02-14', 'Perros Louannec Us', 'St Agathon Es'),
  (12, '2027-02-14', 'Plouagat Chat Lan Fc', 'Rospez Cs'),
  (12, '2027-02-14', 'Treguier Tregor Fc', 'Pont. Ent Trieux Fc'),
  (13, '2027-02-21', 'Begard Cs', 'Lannion Fc 3'),
  (13, '2027-02-21', 'Lannion Servel As', 'Lanvollon Js'),
  (13, '2027-02-21', 'Pont. Ent Trieux Fc', 'Cavan Js'),
  (13, '2027-02-21', 'Rospez Cs', 'Treguier Tregor Fc'),
  (13, '2027-02-21', 'St Agathon Es', 'Plouagat Chat Lan Fc'),
  (13, '2027-02-21', 'Trebeurden Pleum Fc', 'Perros Louannec Us'),
  (14, '2027-03-14', 'Cavan Js', 'Rospez Cs'),
  (14, '2027-03-14', 'Lannion Servel As', 'Pont. Ent Trieux Fc'),
  (14, '2027-03-14', 'Lanvollon Js', 'Lannion Fc 3'),
  (14, '2027-03-14', 'Perros Louannec Us', 'Begard Cs'),
  (14, '2027-03-14', 'Plouagat Chat Lan Fc', 'Trebeurden Pleum Fc'),
  (14, '2027-03-14', 'Treguier Tregor Fc', 'St Agathon Es'),
  (15, '2027-03-21', 'Begard Cs', 'Plouagat Chat Lan Fc'),
  (15, '2027-03-21', 'Lannion Fc 3', 'Perros Louannec Us'),
  (15, '2027-03-21', 'Pont. Ent Trieux Fc', 'Lanvollon Js'),
  (15, '2027-03-21', 'Rospez Cs', 'Lannion Servel As'),
  (15, '2027-03-21', 'St Agathon Es', 'Cavan Js'),
  (15, '2027-03-21', 'Trebeurden Pleum Fc', 'Treguier Tregor Fc'),
  (16, '2027-04-04', 'Cavan Js', 'Trebeurden Pleum Fc'),
  (16, '2027-04-04', 'Lannion Servel As', 'St Agathon Es'),
  (16, '2027-04-04', 'Lanvollon Js', 'Perros Louannec Us'),
  (16, '2027-04-04', 'Plouagat Chat Lan Fc', 'Lannion Fc 3'),
  (16, '2027-04-04', 'Pont. Ent Trieux Fc', 'Rospez Cs'),
  (16, '2027-04-04', 'Treguier Tregor Fc', 'Begard Cs'),
  (17, '2027-04-11', 'Begard Cs', 'Cavan Js'),
  (17, '2027-04-11', 'Lannion Fc 3', 'Treguier Tregor Fc'),
  (17, '2027-04-11', 'Perros Louannec Us', 'Plouagat Chat Lan Fc'),
  (17, '2027-04-11', 'Rospez Cs', 'Lanvollon Js'),
  (17, '2027-04-11', 'St Agathon Es', 'Pont. Ent Trieux Fc'),
  (17, '2027-04-11', 'Trebeurden Pleum Fc', 'Lannion Servel As'),
  (18, '2027-04-18', 'Cavan Js', 'Lannion Fc 3'),
  (18, '2027-04-18', 'Lannion Servel As', 'Begard Cs'),
  (18, '2027-04-18', 'Lanvollon Js', 'Plouagat Chat Lan Fc'),
  (18, '2027-04-18', 'Pont. Ent Trieux Fc', 'Trebeurden Pleum Fc'),
  (18, '2027-04-18', 'Rospez Cs', 'St Agathon Es'),
  (18, '2027-04-18', 'Treguier Tregor Fc', 'Perros Louannec Us'),
  (19, '2027-04-25', 'Begard Cs', 'Pont. Ent Trieux Fc'),
  (19, '2027-04-25', 'Lannion Fc 3', 'Lannion Servel As'),
  (19, '2027-04-25', 'Perros Louannec Us', 'Cavan Js'),
  (19, '2027-04-25', 'Plouagat Chat Lan Fc', 'Treguier Tregor Fc'),
  (19, '2027-04-25', 'St Agathon Es', 'Lanvollon Js'),
  (19, '2027-04-25', 'Trebeurden Pleum Fc', 'Rospez Cs'),
  (20, '2027-05-02', 'Cavan Js', 'Plouagat Chat Lan Fc'),
  (20, '2027-05-02', 'Lannion Servel As', 'Perros Louannec Us'),
  (20, '2027-05-02', 'Lanvollon Js', 'Treguier Tregor Fc'),
  (20, '2027-05-02', 'Pont. Ent Trieux Fc', 'Lannion Fc 3'),
  (20, '2027-05-02', 'Rospez Cs', 'Begard Cs'),
  (20, '2027-05-02', 'St Agathon Es', 'Trebeurden Pleum Fc'),
  (21, '2027-05-23', 'Begard Cs', 'St Agathon Es'),
  (21, '2027-05-23', 'Lannion Fc 3', 'Rospez Cs'),
  (21, '2027-05-23', 'Lanvollon Js', 'Trebeurden Pleum Fc'),
  (21, '2027-05-23', 'Perros Louannec Us', 'Pont. Ent Trieux Fc'),
  (21, '2027-05-23', 'Plouagat Chat Lan Fc', 'Lannion Servel As'),
  (21, '2027-05-23', 'Treguier Tregor Fc', 'Cavan Js'),
  (22, '2027-05-30', 'Cavan Js', 'Lanvollon Js'),
  (22, '2027-05-30', 'Lannion Servel As', 'Treguier Tregor Fc'),
  (22, '2027-05-30', 'Pont. Ent Trieux Fc', 'Plouagat Chat Lan Fc'),
  (22, '2027-05-30', 'Rospez Cs', 'Perros Louannec Us'),
  (22, '2027-05-30', 'St Agathon Es', 'Lannion Fc 3'),
  (22, '2027-05-30', 'Trebeurden Pleum Fc', 'Begard Cs');

-- Comparaison des noms sans casse, accents ni ponctuation (comme dans l'appli).
CREATE TEMP TABLE deja ON COMMIT DROP AS
  SELECT m.id, m.equipe_dom, m.equipe_ext, c.journee, c.date_match, c.dom, c.ext
  FROM championnat_matchs m LEFT JOIN cal c
    ON  trim(regexp_replace(translate(lower(m.equipe_dom), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc'), '[^a-z0-9]+', ' ', 'g')) = trim(regexp_replace(lower(c.dom), '[^a-z0-9]+', ' ', 'g'))
    AND trim(regexp_replace(translate(lower(m.equipe_ext), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc'), '[^a-z0-9]+', ' ', 'g')) = trim(regexp_replace(lower(c.ext), '[^a-z0-9]+', ' ', 'g'))
  WHERE m.saison = 2026;

DO $$
DECLARE t text;
BEGIN
  SELECT string_agg(equipe_dom || ' - ' || equipe_ext, ' / ') INTO t FROM deja WHERE journee IS NULL;
  IF t IS NOT NULL THEN RAISE EXCEPTION 'Rien n''a été modifié. Matchs non reconnus : %', t; END IF;
  SELECT string_agg(x, ' / ') INTO t FROM (SELECT dom || ' - ' || ext AS x FROM deja GROUP BY dom, ext HAVING count(*) > 1) d;
  IF t IS NOT NULL THEN RAISE EXCEPTION 'Rien n''a été modifié. Matchs en double : %', t; END IF;
END $$;

UPDATE championnat_matchs m SET journee = d.journee, date_match = coalesce(m.date_match, d.date_match)
FROM deja d WHERE d.id = m.id AND (m.journee <> d.journee OR m.date_match IS NULL);

-- Les nouveaux matchs reprennent l'écriture des noms déjà utilisée dans l'appli.
INSERT INTO championnat_matchs (saison, journee, date_match, equipe_dom, equipe_ext)
SELECT 2026, c.journee, c.date_match, coalesce(a.nom, c.dom), coalesce(b.nom, c.ext)
FROM cal c
LEFT JOIN (SELECT dom AS cle, min(nom) AS nom FROM (SELECT dom, equipe_dom AS nom FROM deja UNION SELECT ext, equipe_ext FROM deja) x GROUP BY dom) a ON a.cle = c.dom
LEFT JOIN (SELECT dom AS cle, min(nom) AS nom FROM (SELECT dom, equipe_dom AS nom FROM deja UNION SELECT ext, equipe_ext FROM deja) x GROUP BY dom) b ON b.cle = c.ext
WHERE NOT EXISTS (SELECT 1 FROM deja d WHERE d.dom = c.dom AND d.ext = c.ext);

COMMIT;

-- Vérification : 132 matchs, 12 équipes, 22 journées ; « joues » = matchs avec un score
SELECT count(*) AS matchs, (SELECT count(DISTINCT e) FROM (SELECT equipe_dom e FROM championnat_matchs WHERE saison = 2026 UNION SELECT equipe_ext FROM championnat_matchs WHERE saison = 2026) x) AS equipes,
  count(DISTINCT journee) AS journees, count(score_dom) AS joues,
  count(*) FILTER (WHERE date_match < current_date AND score_dom IS NULL) AS scores_manquants
FROM championnat_matchs WHERE saison = 2026;
