-- v384 — Groupes seniors A, B, C, D.
-- À exécuter dans le SQL Editor de Supabase AVANT la mise en ligne. Relançable sans risque.
--   * evenements.equipe : équipe qui joue le match (sans effet sur une séance, collective) ;
--   * presences.groupe  : groupe dans lequel le joueur s'est entraîné à CETTE séance ;
--   * joueurs.groupe    : groupe habituel (colonne existante), proposé par défaut.
ALTER TABLE evenements ADD COLUMN IF NOT EXISTS equipe text NOT NULL DEFAULT 'A' CHECK (equipe IN ('A','B','C','D'));

-- Historique : jusqu'ici l'appli ne suivait que l'équipe A. Fait une seule fois, à la
-- création de la colonne, pour ne pas écraser des groupes saisis si on relance le script.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'presences' AND column_name = 'groupe') THEN
    ALTER TABLE presences ADD COLUMN groupe text CHECK (groupe IN ('A','B','C','D'));
    UPDATE presences SET groupe = 'A' WHERE statut = 'present';
  END IF;
END $$;
UPDATE joueurs SET groupe = 'A' WHERE groupe IS NULL OR groupe = '';

-- Un présent sans groupe précisé prend son groupe habituel, figé à ce moment-là : changer
-- plus tard le groupe habituel ne modifie pas les anciennes séances. Un non-présent n'en a pas.
CREATE OR REPLACE FUNCTION public.presences_groupe_defaut() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.statut IS DISTINCT FROM 'present' THEN
    NEW.groupe := NULL;
  ELSIF NEW.groupe IS NULL THEN
    SELECT CASE WHEN j.groupe IN ('A','B','C','D') THEN j.groupe ELSE 'A' END
      INTO NEW.groupe FROM joueurs j WHERE j.id = NEW.joueur_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS presences_groupe_defaut ON presences;
CREATE TRIGGER presences_groupe_defaut BEFORE INSERT OR UPDATE ON presences
  FOR EACH ROW EXECUTE FUNCTION public.presences_groupe_defaut();

-- Vérification : nombre de joueurs par groupe habituel.
SELECT groupe AS groupe_habituel, count(*) AS joueurs FROM joueurs WHERE NOT archive GROUP BY 1 ORDER BY 1;
