-- ============================================================================
-- INDUSGARD — Schéma de Base de Données Relationnelle (PostgreSQL / Supabase)
-- Système intelligent d'IoT et d'IA pour la maintenance prédictive
-- Auteur : Alexis FADONOUGBO (IndusGard 2026)
-- ============================================================================

-- Extension UUID (déjà active sur Supabase, par sécurité)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. CLASSE : TECHNICIEN (Espace Technicien / Authentification)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.techniciens (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id        UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  identifiant         TEXT NOT NULL UNIQUE,
  mot_de_passe_hash   TEXT,
  nom_complet         TEXT NOT NULL,
  email               TEXT UNIQUE,
  role                TEXT NOT NULL DEFAULT 'technicien'
                      CHECK (role IN ('technicien', 'superviseur', 'administrateur')),
  actif               BOOLEAN NOT NULL DEFAULT TRUE,
  derniere_connexion  TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.techniciens IS 'Techniciens autorisés à accéder à l''espace IndusGard.';

-- ============================================================================
-- 2. CLASSE : MACHINE (Moteur Asynchrone Triphasé — Pu, U, I, N)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.machines (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_machine          TEXT NOT NULL UNIQUE,
  nom                   TEXT NOT NULL,
  type_machine          TEXT NOT NULL DEFAULT 'Moteur asynchrone triphasé',
  localisation          TEXT,
  puissance_nominale_w  NUMERIC(10, 2), -- Pu (W)
  tension_nominale_v    NUMERIC(10, 2), -- U (V)
  courant_nominal_a     NUMERIC(10, 2), -- I (A)
  rendement_pct         NUMERIC(5, 2),  -- N (%)
  frequence_hz          NUMERIC(5, 2) NOT NULL DEFAULT 50.00,
  statut                TEXT NOT NULL DEFAULT 'en_marche'
                        CHECK (statut IN ('en_marche', 'arret', 'alerte', 'coupure_urgence')),
  relais_coupure_actif  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.machines IS 'Équipements industriels surveillés (moteurs asynchrones triphasés).';

-- ============================================================================
-- 3. CLASSE : NOEUD_IOT (Nœud Edge ESP32 DevKit WROOM-32 + MQTT)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.noeuds_iot (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id         UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  identifiant_noeud  TEXT NOT NULL UNIQUE,
  modele_mcu         TEXT NOT NULL DEFAULT 'ESP32 DevKit WROOM-32',
  serveur_central    TEXT NOT NULL DEFAULT 'Arduino UNO Q (4 Go RAM, 32 Go eMMC)',
  adresse_ip         TEXT,
  topic_mqtt         TEXT NOT NULL,
  frequence_envoi_s  INTEGER NOT NULL DEFAULT 1 CHECK (frequence_envoi_s > 0),
  horloge_rtc_sync   BOOLEAN NOT NULL DEFAULT TRUE,
  statut_connexion   TEXT NOT NULL DEFAULT 'en_ligne'
                     CHECK (statut_connexion IN ('en_ligne', 'hors_ligne', 'erreur')),
  dernier_heartbeat  TIMESTAMPTZ DEFAULT now(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.noeuds_iot IS 'Nœuds d''acquisition Edge (ESP32) publiant les métriques RMS via MQTT.';

-- ============================================================================
-- 4. CLASSE : CAPTEUR (SCT-013-000, ZMPT101B, DS18B20, ADXL345)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.capteurs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  noeud_id                UUID NOT NULL REFERENCES public.noeuds_iot(id) ON DELETE CASCADE,
  code_capteur            TEXT NOT NULL UNIQUE,
  type_mesure             TEXT NOT NULL
                          CHECK (type_mesure IN ('courant', 'tension', 'temperature', 'vibration')),
  reference_materielle    TEXT NOT NULL,
  phase                   TEXT NOT NULL DEFAULT 'global'
                          CHECK (phase IN ('L1', 'L2', 'L3', 'global')),
  unite                   TEXT NOT NULL,
  seuil_avertissement_min NUMERIC(10, 3),
  seuil_avertissement_max NUMERIC(10, 3),
  seuil_alarme_min        NUMERIC(10, 3),
  seuil_alarme_max        NUMERIC(10, 3),
  facteur_calibration     NUMERIC(10, 4) NOT NULL DEFAULT 1.0000,
  actif                   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.capteurs IS 'Capteurs physiques reliés au nœud ESP32 avec leurs seuils normatifs EN 50160.';

-- ============================================================================
-- 5. CLASSE : MESURE (Télémétrie temps réel 1 Hz — Courbes en direct)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.mesures (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  machine_id         UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  noeud_id           UUID REFERENCES public.noeuds_iot(id) ON DELETE SET NULL,
  horodatage         TIMESTAMPTZ NOT NULL DEFAULT now(),
  courant_a          NUMERIC(8, 3),
  courant_l1_a       NUMERIC(8, 3),
  courant_l2_a       NUMERIC(8, 3),
  courant_l3_a       NUMERIC(8, 3),
  tension_v          NUMERIC(8, 2),
  tension_l1_v       NUMERIC(8, 2),
  tension_l2_v       NUMERIC(8, 2),
  tension_l3_v       NUMERIC(8, 2),
  temperature_c      NUMERIC(6, 2),
  vibration_g        NUMERIC(8, 4),
  score_anomalie_ia  NUMERIC(6, 4),
  etat_predit        TEXT NOT NULL DEFAULT 'normal'
                     CHECK (etat_predit IN ('normal', 'anomalie_faible', 'anomalie_moyenne', 'anomalie_critique'))
);

CREATE INDEX IF NOT EXISTS idx_mesures_machine_time
  ON public.mesures (machine_id, horodatage DESC);

COMMENT ON TABLE public.mesures IS 'Séries temporelles des valeurs efficaces (RMS), température, vibration et score IA.';

-- ============================================================================
-- 6. CLASSE : ALERTE (Historique des alertes & niveaux de risque)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.alertes (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id                 UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  mesure_id                  BIGINT REFERENCES public.mesures(id) ON DELETE SET NULL,
  horodatage                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  parametre_concerne         TEXT NOT NULL
                             CHECK (parametre_concerne IN ('courant', 'tension', 'temperature', 'vibration', 'systeme')),
  probleme_signale           TEXT NOT NULL,
  niveau_risque              TEXT NOT NULL
                             CHECK (niveau_risque IN ('FAIBLE', 'MOYEN', 'ÉLEVÉ')),
  source_detection           TEXT NOT NULL DEFAULT 'seuil_en50160'
                             CHECK (source_detection IN ('seuil_en50160', 'isolation_forest', 'random_forest', 'securite_active')),
  valeur_mesuree             NUMERIC(10, 3),
  unite                      TEXT,
  coupure_relais_declenchee  BOOLEAN NOT NULL DEFAULT FALSE,
  acquittee                  BOOLEAN NOT NULL DEFAULT FALSE,
  acquittee_par              UUID REFERENCES public.techniciens(id) ON DELETE SET NULL,
  acquittee_le               TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alertes_machine_time
  ON public.alertes (machine_id, horodatage DESC);
CREATE INDEX IF NOT EXISTS idx_alertes_risque
  ON public.alertes (niveau_risque);

COMMENT ON TABLE public.alertes IS 'Historique des anomalies détectées (seuils EN 50160 et modèles IA) et coupures de sécurité.';

-- ============================================================================
-- 7. CLASSES : CONVERSATION_IA & MESSAGE_IA (Assistant Conversationnel)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.conversations_ia (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technicien_id  UUID REFERENCES public.techniciens(id) ON DELETE SET NULL,
  machine_id     UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  titre          TEXT NOT NULL DEFAULT 'Session de diagnostic',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages_ia (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID NOT NULL REFERENCES public.conversations_ia(id) ON DELETE CASCADE,
  emetteur         TEXT NOT NULL CHECK (emetteur IN ('technicien', 'assistant')),
  contenu          TEXT NOT NULL,
  modele_llm       TEXT DEFAULT 'qwen-1.5b-ollama',
  temps_reponse_ms INTEGER,
  sources_rag      JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_ia_conv_time
  ON public.messages_ia (conversation_id, created_at ASC);

COMMENT ON TABLE public.conversations_ia IS 'Sessions de discussion entre les techniciens et l''assistant IA IndusGard.';
COMMENT ON TABLE public.messages_ia IS 'Messages échangés dans l''assistant conversationnel (LLM local + RAG).';

-- ============================================================================
-- 8. CLASSE : DOCUMENT_TECHNIQUE (Base de connaissances RAG)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.documents_techniques (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id     UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  titre          TEXT NOT NULL,
  categorie      TEXT NOT NULL
                 CHECK (categorie IN ('manuel_moteur', 'norme_en50160', 'procedure_maintenance', 'schema_electrique')),
  contenu_texte  TEXT NOT NULL,
  version        TEXT NOT NULL DEFAULT '1.0',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.documents_techniques IS 'Manuels et procédures techniques exploités par l''architecture RAG.';

-- ============================================================================
-- 9. CLASSE : INTERVENTION_MAINTENANCE (Suivi terrain des techniciens)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.interventions_maintenance (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id         UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  alerte_id          UUID REFERENCES public.alertes(id) ON DELETE SET NULL,
  technicien_id      UUID REFERENCES public.techniciens(id) ON DELETE SET NULL,
  type_intervention  TEXT NOT NULL DEFAULT 'predictive'
                     CHECK (type_intervention IN ('preventive', 'predictive', 'corrective', 'inspection')),
  description        TEXT NOT NULL,
  statut             TEXT NOT NULL DEFAULT 'planifiee'
                     CHECK (statut IN ('planifiee', 'en_cours', 'terminee')),
  date_debut         TIMESTAMPTZ NOT NULL DEFAULT now(),
  date_fin           TIMESTAMPTZ
);

COMMENT ON TABLE public.interventions_maintenance IS 'Journal des interventions de maintenance réalisées sur les machines.';

-- ============================================================================
-- 10. VUE SQL : BILAN JOURNALIER DES ÉVÉNEMENTS (Page 3 — Alertes)
-- ============================================================================
CREATE OR REPLACE VIEW public.bilan_journalier_alertes AS
SELECT
  machine_id,
  DATE(horodatage AT TIME ZONE 'UTC')                       AS jour,
  COUNT(*)                                                  AS total,
  COUNT(*) FILTER (WHERE niveau_risque = 'FAIBLE')          AS faible,
  COUNT(*) FILTER (WHERE niveau_risque = 'MOYEN')           AS moyen,
  COUNT(*) FILTER (WHERE niveau_risque = 'ÉLEVÉ')           AS eleve,
  MIN(horodatage)                                           AS premier_evenement,
  MAX(horodatage)                                           AS dernier_evenement
FROM public.alertes
GROUP BY machine_id, DATE(horodatage AT TIME ZONE 'UTC');

-- ============================================================================
-- 11. SÉCURITÉ : ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.techniciens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.noeuds_iot ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capteurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mesures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations_ia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages_ia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents_techniques ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interventions_maintenance ENABLE ROW LEVEL SECURITY;

-- Politiques d'accès pour le tableau de bord IndusGard (lecture/écriture authentifiée + lecture supervision)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'machines', 'noeuds_iot', 'capteurs', 'mesures', 'alertes',
    'conversations_ia', 'messages_ia', 'documents_techniques', 'interventions_maintenance'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow read for dashboard" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Allow read for dashboard" ON public.%I FOR SELECT USING (true);', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Allow insert for authenticated" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Allow insert for authenticated" ON public.%I FOR INSERT WITH CHECK (auth.role() IN (''authenticated'', ''service_role''));', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Allow update for authenticated" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Allow update for authenticated" ON public.%I FOR UPDATE USING (auth.role() IN (''authenticated'', ''service_role''));', tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Techniciens read own or admin" ON public.techniciens;
CREATE POLICY "Techniciens read own or admin"
  ON public.techniciens FOR SELECT
  USING (auth.uid() = auth_user_id OR auth.role() = 'service_role');

-- ============================================================================
-- 12. DONNÉES INITIALES (SEED) — Conformes à la maquette et au Cahier des charges
-- ============================================================================
INSERT INTO public.techniciens (identifiant, nom_complet, email, role)
VALUES ('alexis.tech', 'Alexis FADONOUGBO', 'fadonougboalexis20@gmail.com', 'administrateur')
ON CONFLICT (identifiant) DO NOTHING;

INSERT INTO public.machines (
  code_machine, nom, type_machine, localisation,
  puissance_nominale_w, tension_nominale_v, courant_nominal_a, rendement_pct, frequence_hz, statut
)
VALUES (
  'MOT-TRI-001',
  'MOTEUR ASYNCHRONE TRIPHASÉ',
  'Moteur asynchrone triphasé',
  'Laboratoire Génie Électrique — UATM GASA-Formation',
  1500.00, 230.00, 3.10, 84.50, 50.00, 'en_marche'
)
ON CONFLICT (code_machine) DO NOTHING;

INSERT INTO public.noeuds_iot (machine_id, identifiant_noeud, modele_mcu, topic_mqtt, frequence_envoi_s)
SELECT id, 'ESP32-INDUSGARD-01', 'ESP32 DevKit WROOM-32', 'indusgard/mot-tri-001/telemetry', 1
FROM public.machines WHERE code_machine = 'MOT-TRI-001'
ON CONFLICT (identifiant_noeud) DO NOTHING;

-- Capteurs conformes à la nomenclature IndusGard
INSERT INTO public.capteurs (
  noeud_id, code_capteur, type_mesure, reference_materielle, phase, unite,
  seuil_avertissement_min, seuil_avertissement_max, seuil_alarme_min, seuil_alarme_max
)
SELECT n.id, c.code, c.type_m, c.ref_m, c.ph, c.u, c.wmin, c.wmax, c.amin, c.amax
FROM public.noeuds_iot n
CROSS JOIN (VALUES
  ('CAP-I-L1',  'courant',     'SCT-013-000 (100A/50mA)', 'L1',     'A',  0.5,   3.8,   0.0,   4.5),
  ('CAP-I-L2',  'courant',     'SCT-013-000 (100A/50mA)', 'L2',     'A',  0.5,   3.8,   0.0,   4.5),
  ('CAP-I-L3',  'courant',     'SCT-013-000 (100A/50mA)', 'L3',     'A',  0.5,   3.8,   0.0,   4.5),
  ('CAP-U-L1',  'tension',     'ZMPT101B',                'L1',     'V',  215.0, 245.0, 207.0, 253.0),
  ('CAP-U-L2',  'tension',     'ZMPT101B',                'L2',     'V',  215.0, 245.0, 207.0, 253.0),
  ('CAP-U-L3',  'tension',     'ZMPT101B',                'L3',     'V',  215.0, 245.0, 207.0, 253.0),
  ('CAP-TEMP',  'temperature', 'DS18B20 étanche',         'global', '°C', 10.0,  65.0,  0.0,   80.0),
  ('CAP-VIB',   'vibration',   'ADXL345 (±16g, I2C)',     'global', 'g',  0.0,   0.25,  0.0,   0.50)
) AS c(code, type_m, ref_m, ph, u, wmin, wmax, amin, amax)
WHERE n.identifiant_noeud = 'ESP32-INDUSGARD-01'
ON CONFLICT (code_capteur) DO NOTHING;

-- Mesure nominale initiale (identique à la maquette : 3,1 A | 230 V | 54,2 °C | 0,12 g)
INSERT INTO public.mesures (
  machine_id, noeud_id, courant_a, courant_l1_a, courant_l2_a, courant_l3_a,
  tension_v, tension_l1_v, tension_l2_v, tension_l3_v,
  temperature_c, vibration_g, score_anomalie_ia, etat_predit
)
SELECT m.id, n.id, 3.10, 3.10, 3.08, 3.12, 230.00, 230.20, 229.80, 230.00, 54.20, 0.1200, 0.0800, 'normal'
FROM public.machines m
JOIN public.noeuds_iot n ON n.machine_id = m.id
WHERE m.code_machine = 'MOT-TRI-001'
  AND NOT EXISTS (SELECT 1 FROM public.mesures WHERE machine_id = m.id);

-- 5 Alertes d'exemple (2 FAIBLE, 2 MOYEN, 1 ÉLEVÉ = TOTAL 5, conforme au bilan journalier de la maquette)
INSERT INTO public.alertes (
  machine_id, horodatage, parametre_concerne, probleme_signale, niveau_risque, source_detection, valeur_mesuree, unite
)
SELECT m.id, now() - a.offset_int, a.param, a.prob, a.risque, a.src, a.val, a.u
FROM public.machines m
CROSS JOIN (VALUES
  (INTERVAL '4 hours',   'tension',     'Légère chute de tension sur phase L2',                  'FAIBLE', 'seuil_en50160',    214.5, 'V'),
  (INTERVAL '3 hours',   'vibration',   'Micro-oscillation vibratoire détectée (ADXL345)',        'FAIBLE', 'isolation_forest', 0.21,  'g'),
  (INTERVAL '2 hours',   'temperature', 'Hausse progressive de la température statorique',        'MOYEN',  'random_forest',    68.4,  '°C'),
  (INTERVAL '1 hour',    'courant',     'Déséquilibre de courant entre phases L1 et L3',          'MOYEN',  'seuil_en50160',    3.95,  'A'),
  (INTERVAL '20 minutes','courant',     'Pic de surintensité critique détecté sur le moteur',     'ÉLEVÉ',  'random_forest',    4.65,  'A')
) AS a(offset_int, param, prob, risque, src, val, u)
WHERE m.code_machine = 'MOT-TRI-001'
  AND NOT EXISTS (SELECT 1 FROM public.alertes WHERE machine_id = m.id);

-- Documentation technique initiale pour le RAG
INSERT INTO public.documents_techniques (machine_id, titre, categorie, contenu_texte)
SELECT m.id, d.titre, d.cat, d.txt
FROM public.machines m
CROSS JOIN (VALUES
  ('Norme EN 50160 — Qualité de la tension', 'norme_en50160',
   'La tension efficace nominale 230/400 V 50 Hz doit rester dans une plage de ±10 % (207 V à 253 V en monophasé). Tout écart prolongé nécessite une vérification du réseau ou du régulateur.'),
  ('Procédure de diagnostic — Moteur Asynchrone Triphasé', 'procedure_maintenance',
   'En cas de surintensité (> 4,5 A), vérifier la charge mécanique, le serrage des bornes et l''équilibrage des phases. En cas de vibration élevée (> 0,25 g), contrôler le balourd et les roulements. En cas de surchauffe (> 75 °C), vérifier le ventilateur et les ailettes de refroidissement.')
) AS d(titre, cat, txt)
WHERE m.code_machine = 'MOT-TRI-001'
  AND NOT EXISTS (SELECT 1 FROM public.documents_techniques WHERE machine_id = m.id);
