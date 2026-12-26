-- Page match côté joueur : compo et causerie publiées par le staff, et suivi live tenu
-- par des joueurs désignés. À lancer en une fois ; en cas d'erreur, rien n'est modifié.
BEGIN;

-- 1) Ce que le staff publie aux joueurs : une COPIE choisie de la compo et de la causerie.
--    Le rapport complet (débriefs, notes, adversaire) reste dans rapports_match.
CREATE TABLE IF NOT EXISTS match_publications (
  evenement_id uuid PRIMARY KEY REFERENCES evenements(id) ON DELETE CASCADE,
  compo jsonb,
  causerie jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE match_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS match_publications_lecture ON match_publications;
CREATE POLICY match_publications_lecture ON match_publications FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS match_publications_staff ON match_publications;
CREATE POLICY match_publications_staff ON match_publications FOR ALL TO authenticated
  USING (fc_is_staff()) WITH CHECK (fc_is_staff());

-- 2) Joueurs désignés pour tenir le suivi live d'un match.
CREATE TABLE IF NOT EXISTS live_operateurs (
  evenement_id uuid NOT NULL REFERENCES evenements(id) ON DELETE CASCADE,
  joueur_id uuid NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
  PRIMARY KEY (evenement_id, joueur_id)
);
ALTER TABLE live_operateurs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS live_operateurs_lecture ON live_operateurs;
CREATE POLICY live_operateurs_lecture ON live_operateurs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS live_operateurs_staff ON live_operateurs;
CREATE POLICY live_operateurs_staff ON live_operateurs FOR ALL TO authenticated
  USING (fc_is_staff()) WITH CHECK (fc_is_staff());

-- 3) Rapports de match : staff uniquement (jusqu'ici tout compte connecté pouvait les lire
--    et les modifier). Scores : lisibles par tous, modifiables par le staff.
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname, tablename FROM pg_policies
           WHERE schemaname = 'public' AND tablename IN ('rapports_match', 'stats_collectives') LOOP
    EXECUTE format('DROP POLICY %I ON %I', p.policyname, p.tablename);
  END LOOP;
END $$;
ALTER TABLE rapports_match ENABLE ROW LEVEL SECURITY;
ALTER TABLE stats_collectives ENABLE ROW LEVEL SECURITY;
CREATE POLICY rapports_match_staff ON rapports_match FOR ALL TO authenticated
  USING (fc_is_staff()) WITH CHECK (fc_is_staff());
CREATE POLICY stats_collectives_lecture ON stats_collectives FOR SELECT TO authenticated USING (true);
CREATE POLICY stats_collectives_staff ON stats_collectives FOR ALL TO authenticated
  USING (fc_is_staff()) WITH CHECK (fc_is_staff());

-- 4) Chronologie modifiée par ajouts/retraits, ligne verrouillée : le staff et un joueur
--    désigné peuvent saisir en même temps sans effacer le travail de l'autre.
CREATE OR REPLACE FUNCTION public.fc_chrono_appliquer(p_evenement uuid, p_ajouts jsonb, p_retraits jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; e jsonb; i int;
BEGIN
  INSERT INTO rapports_match (evenement_id, chronologie) VALUES (p_evenement, '[]'::jsonb)
    ON CONFLICT (evenement_id) DO NOTHING;
  SELECT chronologie INTO c FROM rapports_match WHERE evenement_id = p_evenement FOR UPDATE;
  IF c IS NULL OR jsonb_typeof(c) <> 'array' THEN c := '[]'::jsonb; END IF;
  FOR e IN SELECT v FROM jsonb_array_elements(coalesce(p_retraits, '[]'::jsonb)) v LOOP
    SELECT (o - 1)::int INTO i FROM jsonb_array_elements(c) WITH ORDINALITY t(v, o) WHERE v = e ORDER BY o LIMIT 1;
    IF FOUND THEN c := c - i; END IF;
  END LOOP;
  FOR e IN SELECT v FROM jsonb_array_elements(coalesce(p_ajouts, '[]'::jsonb)) v LOOP
    -- Même identifiant déjà présent : envoi répété après une coupure réseau.
    CONTINUE WHEN e ? 'id' AND EXISTS (SELECT 1 FROM jsonb_array_elements(c) v WHERE v->>'id' = e->>'id');
    c := c || jsonb_build_array(e);
  END LOOP;
  SELECT coalesce(jsonb_agg(v ORDER BY coalesce(nullif(v->>'minute', '')::numeric, 0), o), '[]'::jsonb)
    INTO c FROM jsonb_array_elements(c) WITH ORDINALITY t(v, o);
  UPDATE rapports_match SET chronologie = c WHERE evenement_id = p_evenement;
  RETURN c;
END $$;

-- Staff : fusionne ses changements, renvoie la chronologie à jour.
CREATE OR REPLACE FUNCTION public.fc_chrono_fusion(p_evenement uuid, p_ajouts jsonb, p_retraits jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT fc_is_staff() THEN RAISE EXCEPTION 'Réservé au staff'; END IF;
  RETURN fc_chrono_appliquer(p_evenement, p_ajouts, p_retraits);
END $$;

-- Joueur désigné pour ce match, autour du jour du match seulement (12 h avant à 24 h après).
CREATE OR REPLACE FUNCTION public.fc_live_autorise(p_evenement uuid)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_joueur uuid;
BEGIN
  SELECT j.id INTO v_joueur
  FROM live_operateurs o
  JOIN joueurs j ON j.id = o.joueur_id AND j.auth_id = auth.uid()
  JOIN evenements ev ON ev.id = o.evenement_id AND ev.type = 'match'
  WHERE o.evenement_id = p_evenement
    AND now() BETWEEN ev.date_heure - interval '12 hours' AND ev.date_heure + interval '24 hours'
  LIMIT 1;
  IF v_joueur IS NULL THEN RAISE EXCEPTION 'Tu n''es pas désigné pour le suivi live de ce match, ou il n''est pas ouvert à cette heure'; END IF;
  RETURN v_joueur;
END $$;

-- Publie score et faits de jeu (noms courts, jamais les descriptions du staff).
CREATE OR REPLACE FUNCTION public.fc_live_publier(p_evenement uuid, p_statut text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; f jsonb;
BEGIN
  SELECT chronologie INTO c FROM rapports_match WHERE evenement_id = p_evenement;
  IF c IS NULL OR jsonb_typeof(c) <> 'array' THEN c := '[]'::jsonb; END IF;
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', v->>'id', 'minute', v->'minute', 'type', v->>'type',
      'par_joueur', CASE WHEN v ? 'saisi_par' THEN true END,
      'buteur',  (SELECT coalesce(left(j.prenom, 1) || '.', '') || j.nom FROM joueurs j WHERE j.id::text = v->>'buteur_id'),
      'passeur', (SELECT coalesce(left(j.prenom, 1) || '.', '') || j.nom FROM joueurs j WHERE j.id::text = v->>'passeur_id'),
      'joueur',  (SELECT coalesce(left(j.prenom, 1) || '.', '') || j.nom FROM joueurs j WHERE j.id::text = v->>'joueur_id'),
      'sortant', (SELECT coalesce(left(j.prenom, 1) || '.', '') || j.nom FROM joueurs j WHERE j.id::text = v->>'sortant_id'),
      'entrant', (SELECT coalesce(left(j.prenom, 1) || '.', '') || j.nom FROM joueurs j WHERE j.id::text = v->>'entrant_id')
    )) ORDER BY o), '[]'::jsonb)
  INTO f FROM jsonb_array_elements(c) WITH ORDINALITY t(v, o) WHERE v->>'type' <> 'autre';

  INSERT INTO match_live (evenement_id, statut, score_pour, score_contre, faits, compo, updated_at)
  VALUES (p_evenement, coalesce(p_statut, 'en_cours'),
    (SELECT count(*) FROM jsonb_array_elements(c) v WHERE v->>'type' = 'but_pour'),
    (SELECT count(*) FROM jsonb_array_elements(c) v WHERE v->>'type' = 'but_contre'),
    f, (SELECT compo FROM match_publications WHERE evenement_id = p_evenement), now())
  ON CONFLICT (evenement_id) DO UPDATE SET
    statut = coalesce(p_statut, match_live.statut),
    score_pour = EXCLUDED.score_pour, score_contre = EXCLUDED.score_contre,
    faits = EXCLUDED.faits, updated_at = now();
END $$;

-- Joueur désigné : démarrer le direct ou changer de phase.
CREATE OR REPLACE FUNCTION public.fc_live_statut(p_evenement uuid, p_statut text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM fc_live_autorise(p_evenement);
  IF p_statut IS NULL OR p_statut NOT IN ('en_cours', 'mi_temps', 'seconde_mt', 'termine') THEN RAISE EXCEPTION 'Phase inconnue'; END IF;
  PERFORM fc_live_publier(p_evenement, p_statut);
END $$;

-- Joueur désigné : ajouter un fait de jeu. Seuls les champs attendus sont repris.
CREATE OR REPLACE FUNCTION public.fc_live_ajouter(p_evenement uuid, p_fait jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_joueur uuid; v_type text := p_fait->>'type'; v_minute text := p_fait->>'minute'; v_champs text[]; k text; f jsonb;
BEGIN
  v_joueur := fc_live_autorise(p_evenement);
  IF NOT EXISTS (SELECT 1 FROM match_live WHERE evenement_id = p_evenement) THEN RAISE EXCEPTION 'Démarre d''abord le direct'; END IF;
  v_champs := CASE v_type
    WHEN 'but_pour' THEN ARRAY['buteur_id', 'passeur_id']
    WHEN 'but_contre' THEN ARRAY[]::text[]
    WHEN 'carton_jaune' THEN ARRAY['joueur_id']
    WHEN 'carton_rouge' THEN ARRAY['joueur_id']
    WHEN 'penalty_rate' THEN ARRAY['joueur_id']
    WHEN 'changement' THEN ARRAY['sortant_id', 'entrant_id']
  END;
  IF v_champs IS NULL THEN RAISE EXCEPTION 'Type de fait inconnu'; END IF;
  IF v_minute IS NULL OR v_minute !~ '^\d{1,3}$' OR v_minute::int > 130 THEN RAISE EXCEPTION 'Minute invalide'; END IF;
  f := jsonb_build_object('id', coalesce(substring(p_fait->>'id' from '^[0-9a-f-]{36}$'), gen_random_uuid()::text),
    'minute', v_minute::int, 'type', v_type, 'description', '', 'saisi_par', v_joueur);
  FOREACH k IN ARRAY v_champs LOOP
    CONTINUE WHEN coalesce(p_fait->>k, '') = '';
    IF NOT EXISTS (SELECT 1 FROM joueurs WHERE id::text = p_fait->>k) THEN RAISE EXCEPTION 'Joueur inconnu'; END IF;
    f := f || jsonb_build_object(k, p_fait->>k);
  END LOOP;
  IF v_type IN ('but_pour', 'but_contre') AND p_fait->>'phase' IN ('attaque_placee', 'contre_attaque', 'corner', 'penalty', 'coup_franc') THEN
    f := f || jsonb_build_object('phase', p_fait->>'phase');
  END IF;
  PERFORM fc_chrono_appliquer(p_evenement, jsonb_build_array(f), '[]'::jsonb);
  PERFORM fc_live_publier(p_evenement, NULL);
END $$;

-- Joueur désigné : retirer un fait saisi par un joueur (jamais une saisie du staff).
CREATE OR REPLACE FUNCTION public.fc_live_retirer(p_evenement uuid, p_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v jsonb;
BEGIN
  PERFORM fc_live_autorise(p_evenement);
  SELECT x INTO v FROM rapports_match r, jsonb_array_elements(r.chronologie) x
    WHERE r.evenement_id = p_evenement AND x->>'id' = p_id AND x ? 'saisi_par' LIMIT 1;
  IF v IS NULL THEN RAISE EXCEPTION 'Ce fait a été saisi par le staff ou n''existe plus'; END IF;
  PERFORM fc_chrono_appliquer(p_evenement, '[]'::jsonb, jsonb_build_array(v));
  PERFORM fc_live_publier(p_evenement, NULL);
END $$;

-- Fonctions internes : jamais appelables depuis l'appli. Les autres : comptes connectés.
REVOKE ALL ON FUNCTION public.fc_chrono_appliquer(uuid, jsonb, jsonb), public.fc_live_autorise(uuid), public.fc_live_publier(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fc_chrono_fusion(uuid, jsonb, jsonb), public.fc_live_statut(uuid, text), public.fc_live_ajouter(uuid, jsonb), public.fc_live_retirer(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fc_chrono_fusion(uuid, jsonb, jsonb), public.fc_live_statut(uuid, text), public.fc_live_ajouter(uuid, jsonb), public.fc_live_retirer(uuid, text) TO authenticated;

COMMIT;

-- Vérification : doit afficher 7 lignes
SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'
  AND tablename IN ('match_publications', 'live_operateurs', 'rapports_match', 'stats_collectives') ORDER BY 1, 2;
