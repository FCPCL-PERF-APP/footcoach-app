-- Équipe suivie par chaque membre du staff (vide = toutes les équipes) : équipe affichée
-- par défaut et notifications de matchs reçues.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS equipe text;
ALTER TABLE staff DROP CONSTRAINT IF EXISTS staff_equipe_check;
ALTER TABLE staff ADD CONSTRAINT staff_equipe_check CHECK (equipe IN ('A', 'B', 'C', 'D'));

SELECT nom, prenom, role, coalesce(equipe, 'toutes') AS equipe FROM staff ORDER BY nom;
