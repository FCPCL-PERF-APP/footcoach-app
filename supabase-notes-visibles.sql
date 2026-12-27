-- Observations du staff sur un joueur : visibles par lui seulement si le staff l'a choisi.
-- Par défaut (et pour toutes les notes existantes) : entre coachs.
ALTER TABLE commentaires_joueurs ADD COLUMN IF NOT EXISTS visible_joueur boolean NOT NULL DEFAULT false;
DROP POLICY IF EXISTS commentaires_joueurs_joueur_lit ON commentaires_joueurs;
CREATE POLICY commentaires_joueurs_joueur_lit ON commentaires_joueurs FOR SELECT TO authenticated
  USING (visible_joueur AND fc_est_moi(joueur_id));

-- Vérification : doit afficher 2 lignes
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'commentaires_joueurs' ORDER BY 1;
