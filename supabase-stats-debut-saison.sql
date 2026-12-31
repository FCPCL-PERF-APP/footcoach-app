-- Bilan de début de saison : totaux par joueur et par équipe pour des matchs joués avant
-- l'appli, sans détail match par match. Il s'ajoute aux stats de match dans les totaux.
-- Même règle que stats_match : le staff voit et modifie tout, un joueur ne lit que le sien.
BEGIN;

CREATE TABLE IF NOT EXISTS stats_debut_saison (
  joueur_id uuid NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
  saison int NOT NULL,
  equipe text NOT NULL CHECK (equipe IN ('A','B','C','D')),
  matchs int NOT NULL DEFAULT 0 CHECK (matchs >= 0),
  buts int NOT NULL DEFAULT 0 CHECK (buts >= 0),
  passes int NOT NULL DEFAULT 0 CHECK (passes >= 0),
  jaunes int NOT NULL DEFAULT 0 CHECK (jaunes >= 0),
  rouges int NOT NULL DEFAULT 0 CHECK (rouges >= 0),
  PRIMARY KEY (joueur_id, saison, equipe)
);

ALTER TABLE stats_debut_saison ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stats_debut_saison_staff ON stats_debut_saison;
CREATE POLICY stats_debut_saison_staff ON stats_debut_saison FOR ALL TO authenticated USING (fc_is_staff()) WITH CHECK (fc_is_staff());
DROP POLICY IF EXISTS stats_debut_saison_joueur_lit ON stats_debut_saison;
CREATE POLICY stats_debut_saison_joueur_lit ON stats_debut_saison FOR SELECT TO authenticated USING (fc_est_moi(joueur_id));

COMMIT;
