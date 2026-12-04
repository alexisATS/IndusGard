-- ============================================================================
-- INDUSGARD — Patch de connexion Frontend <-> Supabase (Realtime, Chat, Auth RPC)
-- ============================================================================

-- 1. Activer Realtime sur mesures et alertes (mise à jour instantanée du dashboard)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'mesures'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.mesures;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'alertes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.alertes;
  END IF;
END $$;

-- 2. Permettre à l'interface web (clé publique anon) d'enregistrer les conversations de l'Assistant IA
DROP POLICY IF EXISTS "Allow public insert conversations" ON public.conversations_ia;
CREATE POLICY "Allow public insert conversations"
  ON public.conversations_ia FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update conversations" ON public.conversations_ia;
CREATE POLICY "Allow public update conversations"
  ON public.conversations_ia FOR UPDATE
  USING (true);

DROP POLICY IF EXISTS "Allow public insert messages" ON public.messages_ia;
CREATE POLICY "Allow public insert messages"
  ON public.messages_ia FOR INSERT
  WITH CHECK (true);

-- 3. Fonction RPC sécurisée pour l'Espace Technicien (ne divulgue jamais mot_de_passe_hash)
CREATE OR REPLACE FUNCTION public.login_technicien(p_identifiant TEXT)
RETURNS TABLE (
  id UUID,
  identifiant TEXT,
  nom_complet TEXT,
  role TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.techniciens
  SET derniere_connexion = now()
  WHERE lower(techniciens.identifiant) = lower(trim(p_identifiant))
    AND actif = TRUE;

  RETURN QUERY
  SELECT t.id, t.identifiant, t.nom_complet, t.role
  FROM public.techniciens t
  WHERE lower(t.identifiant) = lower(trim(p_identifiant))
    AND t.actif = TRUE
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.login_technicien(TEXT) TO anon, authenticated;

-- 4. Enrichir la table mesures avec 20 points récents (dernières 60 secondes) pour les courbes en direct
INSERT INTO public.mesures (
  machine_id, noeud_id, horodatage,
  courant_a, courant_l1_a, courant_l2_a, courant_l3_a,
  tension_v, tension_l1_v, tension_l2_v, tension_l3_v,
  temperature_c, vibration_g, score_anomalie_ia, etat_predit
)
SELECT
  m.id,
  n.id,
  now() - ((20 - s.idx) * INTERVAL '3 seconds'),
  s.i_val, s.i_val, round((s.i_val - 0.02)::numeric, 2), round((s.i_val + 0.02)::numeric, 2),
  s.u_val, s.u_val, s.u_val - 0.5, s.u_val + 0.5,
  s.t_val,
  s.v_val,
  0.08,
  'normal'
FROM public.machines m
JOIN public.noeuds_iot n ON n.machine_id = m.id
CROSS JOIN (VALUES
  (1,  2.78, 228.0, 53.4, 0.11),
  (2,  2.91, 231.0, 53.6, 0.12),
  (3,  2.74, 229.0, 53.5, 0.10),
  (4,  3.02, 232.0, 53.9, 0.13),
  (5,  2.84, 230.0, 54.1, 0.12),
  (6,  3.13, 229.0, 53.8, 0.14),
  (7,  2.97, 231.0, 54.0, 0.11),
  (8,  2.79, 233.0, 54.3, 0.12),
  (9,  3.01, 230.0, 54.1, 0.13),
  (10, 2.89, 228.0, 54.4, 0.11),
  (11, 3.07, 229.0, 54.2, 0.12),
  (12, 2.85, 231.0, 54.0, 0.13),
  (13, 3.02, 230.0, 54.3, 0.11),
  (14, 2.77, 232.0, 54.5, 0.12),
  (15, 2.93, 229.0, 54.1, 0.14),
  (16, 3.04, 230.0, 54.2, 0.12),
  (17, 2.85, 231.0, 54.4, 0.11),
  (18, 2.96, 229.0, 54.1, 0.13),
  (19, 2.88, 230.0, 54.3, 0.12),
  (20, 3.10, 230.0, 54.2, 0.12)
) AS s(idx, i_val, u_val, t_val, v_val)
WHERE m.code_machine = 'MOT-TRI-001'
  AND (SELECT COUNT(*) FROM public.mesures WHERE machine_id = m.id) < 10;

-- 5. Privilèges PostgreSQL explicites pour les rôles anon & authenticated (RLS reste actif)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON
  public.machines,
  public.noeuds_iot,
  public.capteurs,
  public.mesures,
  public.alertes,
  public.documents_techniques,
  public.interventions_maintenance,
  public.bilan_journalier_alertes
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON
  public.conversations_ia,
  public.messages_ia
TO anon, authenticated;

GRANT INSERT, UPDATE ON
  public.mesures,
  public.alertes,
  public.interventions_maintenance
TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
