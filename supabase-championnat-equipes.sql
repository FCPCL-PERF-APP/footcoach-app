-- Championnat par équipe (A, B, C, D) : chaque match et chaque réglage « notre équipe »
-- est rattaché à une de nos équipes. Tout ce qui existe déjà reste à l'équipe A. Relançable.
BEGIN;

ALTER TABLE championnat_matchs ADD COLUMN IF NOT EXISTS equipe text NOT NULL DEFAULT 'A';
ALTER TABLE championnat_config ADD COLUMN IF NOT EXISTS equipe text NOT NULL DEFAULT 'A';

ALTER TABLE championnat_matchs DROP CONSTRAINT IF EXISTS championnat_matchs_equipe_check;
ALTER TABLE championnat_matchs ADD CONSTRAINT championnat_matchs_equipe_check CHECK (equipe IN ('A','B','C','D'));
ALTER TABLE championnat_config DROP CONSTRAINT IF EXISTS championnat_config_equipe_check;
ALTER TABLE championnat_config ADD CONSTRAINT championnat_config_equipe_check CHECK (equipe IN ('A','B','C','D'));

ALTER TABLE championnat_config DROP CONSTRAINT IF EXISTS championnat_config_pkey;
ALTER TABLE championnat_config ADD PRIMARY KEY (saison, equipe);
CREATE INDEX IF NOT EXISTS championnat_matchs_equipe_idx ON championnat_matchs (saison, equipe, journee);

COMMIT;

-- Attendu : une ligne, équipe A, 132 matchs.
SELECT saison, equipe, count(*) AS matchs, count(score_dom) AS joues FROM championnat_matchs GROUP BY 1, 2 ORDER BY 1, 2;
