-- Annule supabase-rls-ecritures-joueurs.sql : retour aux droits d'avant le 27/12/2026.
BEGIN;
DO $$
DECLARE p record; t text;
BEGIN
  FOR p IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public' AND tablename IN
    ('convocations', 'presences', 'objectifs', 'objectifs_joueur', 'pronostics', 'onze_ideal', 'sondages', 'sondage_votes', 'cpa', 'stats_match', 'archives_saisons') LOOP
    EXECUTE format('DROP POLICY %I ON %I', p.policyname, p.tablename);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['convocations', 'presences', 'objectifs', 'objectifs_joueur', 'pronostics', 'onze_ideal', 'sondages', 'sondage_votes', 'cpa'] LOOP
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t || '_authenticated', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['stats_match', 'archives_saisons'] LOOP
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (true)', t || '_read_authenticated', t);
  END LOOP;
END $$;
CREATE POLICY stats_match_write_staff ON stats_match FOR ALL TO authenticated USING (fc_is_staff()) WITH CHECK (fc_is_staff());
CREATE POLICY archives_saisons_write_coach ON archives_saisons FOR ALL TO authenticated USING (fc_is_coach()) WITH CHECK (fc_is_coach());
COMMIT;
