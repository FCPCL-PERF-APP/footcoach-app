-- Suite de l'audit du 27/12/2026 : ces tables étaient modifiables par tout compte connecté.
-- Un joueur ne peut plus écrire que ce qui le concerne ; le staff garde tous ses droits.
-- En cas d'erreur, rien n'est modifié. Retour arrière : supabase-rls-ecritures-joueurs-rollback.sql
BEGIN;

CREATE OR REPLACE FUNCTION public.fc_est_moi(p_joueur uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM joueurs WHERE id = p_joueur AND auth_id = auth.uid())
$$;

-- Repart de zéro : une ancienne règle « accès total » oubliée annulerait les nouvelles.
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN
    ('convocations', 'presences', 'objectifs', 'objectifs_joueur', 'pronostics', 'onze_ideal', 'sondages', 'sondage_votes', 'cpa', 'stats_match', 'archives_saisons') LOOP
    EXECUTE format('DROP POLICY %I ON %I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- Staff : accès complet partout (archives de saison : écriture réservée au coach, voir plus bas).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['convocations', 'presences', 'objectifs', 'objectifs_joueur', 'pronostics', 'onze_ideal', 'sondages', 'sondage_votes', 'cpa', 'stats_match'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO authenticated USING (fc_is_staff()) WITH CHECK (fc_is_staff())', t || '_staff', t);
  END LOOP;
  -- Lisibles par toute l'équipe.
  FOREACH t IN ARRAY ARRAY['convocations', 'presences', 'pronostics', 'onze_ideal', 'sondages', 'sondage_votes', 'cpa'] LOOP
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (true)', t || '_lecture', t);
  END LOOP;
  -- Un joueur écrit ses propres lignes.
  FOREACH t IN ARRAY ARRAY['presences', 'objectifs_joueur', 'pronostics', 'onze_ideal'] LOOP
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO authenticated USING (fc_est_moi(joueur_id)) WITH CHECK (fc_est_moi(joueur_id))', t || '_joueur', t);
  END LOOP;
END $$;

-- Un joueur vote en son nom, sans pouvoir modifier ni supprimer un vote.
CREATE POLICY sondage_votes_joueur ON sondage_votes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Objectifs fixés par le staff et stats de match (dont la note du coach) : un joueur ne lit que les siens.
CREATE POLICY objectifs_joueur_lit ON objectifs FOR SELECT TO authenticated USING (fc_est_moi(joueur_id));
CREATE POLICY stats_match_joueur_lit ON stats_match FOR SELECT TO authenticated USING (fc_est_moi(joueur_id));

-- Archives de saison : lecture staff, écriture coach.
ALTER TABLE archives_saisons ENABLE ROW LEVEL SECURITY;
CREATE POLICY archives_saisons_lecture ON archives_saisons FOR SELECT TO authenticated USING (fc_is_staff());
CREATE POLICY archives_saisons_write_coach ON archives_saisons FOR ALL TO authenticated USING (fc_is_coach()) WITH CHECK (fc_is_coach());

COMMIT;

-- Vérification : doit afficher 26 lignes
SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname = 'public' AND tablename IN
  ('convocations', 'presences', 'objectifs', 'objectifs_joueur', 'pronostics', 'onze_ideal', 'sondages', 'sondage_votes', 'cpa', 'stats_match', 'archives_saisons') ORDER BY 1, 2;
