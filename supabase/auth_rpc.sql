-- ============================================================================
-- INDUSGARD — Authentification & Inscription Technicien (bcrypt + RPC sécurisé)
-- Lié directement à la table public.techniciens
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;

-- 1. Définir un mot de passe bcrypt initial pour le compte seed `alexis.tech` s'il n'en a pas encore
UPDATE public.techniciens
SET mot_de_passe_hash = extensions.crypt('IndusGard2026!', extensions.gen_salt('bf', 10))
WHERE identifiant = 'alexis.tech'
  AND (mot_de_passe_hash IS NULL OR mot_de_passe_hash = '');

-- 2. RPC d'inscription : crée un compte dans public.techniciens avec hash bcrypt
CREATE OR REPLACE FUNCTION public.register_technicien(
  p_nom_complet  TEXT,
  p_identifiant  TEXT,
  p_email        TEXT,
  p_mot_de_passe TEXT,
  p_role         TEXT DEFAULT 'technicien'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_nom    TEXT := trim(coalesce(p_nom_complet, ''));
  v_id     TEXT := lower(trim(coalesce(p_identifiant, '')));
  v_email  TEXT := lower(trim(coalesce(p_email, '')));
  v_role   TEXT := lower(trim(coalesce(p_role, 'technicien')));
  v_hash   TEXT;
  v_row    public.techniciens%ROWTYPE;
BEGIN
  IF length(v_nom) < 2 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Veuillez saisir votre nom complet (minimum 2 caractères).');
  END IF;

  IF length(v_id) < 3 OR v_id !~ '^[a-z0-9._-]+$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'L''identifiant doit contenir au moins 3 caractères (lettres, chiffres, ., _, -).');
  END IF;

  IF v_email <> '' AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Veuillez saisir une adresse e-mail valide.');
  END IF;

  IF length(coalesce(p_mot_de_passe, '')) < 6 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Le mot de passe doit contenir au moins 6 caractères.');
  END IF;

  -- Sécurité : l'inscription publique n'autorise que technicien ou superviseur
  IF v_role NOT IN ('technicien', 'superviseur') THEN
    v_role := 'technicien';
  END IF;

  IF EXISTS (SELECT 1 FROM public.techniciens WHERE lower(identifiant) = v_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Cet identifiant est déjà utilisé.');
  END IF;

  IF v_email <> '' AND EXISTS (SELECT 1 FROM public.techniciens WHERE lower(email) = v_email) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Cette adresse e-mail est déjà associée à un compte.');
  END IF;

  v_hash := crypt(p_mot_de_passe, gen_salt('bf', 10));

  INSERT INTO public.techniciens (
    identifiant,
    mot_de_passe_hash,
    nom_complet,
    email,
    role,
    actif,
    derniere_connexion
  )
  VALUES (
    v_id,
    v_hash,
    v_nom,
    NULLIF(v_email, ''),
    v_role,
    TRUE,
    now()
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'ok', true,
    'technicien', jsonb_build_object(
      'id', v_row.id,
      'identifiant', v_row.identifiant,
      'nom_complet', v_row.nom_complet,
      'email', v_row.email,
      'role', v_row.role
    )
  );
END;
$$;

-- 3. RPC de connexion : vérifie l'identifiant (ou l'e-mail) et le mot de passe bcrypt
CREATE OR REPLACE FUNCTION public.authenticate_technicien(
  p_identifiant  TEXT,
  p_mot_de_passe TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_login TEXT := lower(trim(coalesce(p_identifiant, '')));
  v_row   public.techniciens%ROWTYPE;
BEGIN
  IF v_login = '' OR coalesce(p_mot_de_passe, '') = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Veuillez renseigner votre identifiant et votre mot de passe.');
  END IF;

  SELECT * INTO v_row
  FROM public.techniciens
  WHERE (lower(identifiant) = v_login OR lower(coalesce(email, '')) = v_login)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Identifiant ou mot de passe incorrect.');
  END IF;

  IF NOT v_row.actif THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ce compte technicien est désactivé.');
  END IF;

  IF v_row.mot_de_passe_hash IS NULL OR v_row.mot_de_passe_hash <> crypt(p_mot_de_passe, v_row.mot_de_passe_hash) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Identifiant ou mot de passe incorrect.');
  END IF;

  UPDATE public.techniciens
  SET derniere_connexion = now()
  WHERE id = v_row.id;

  RETURN jsonb_build_object(
    'ok', true,
    'technicien', jsonb_build_object(
      'id', v_row.id,
      'identifiant', v_row.identifiant,
      'nom_complet', v_row.nom_complet,
      'email', v_row.email,
      'role', v_row.role
    )
  );
END;
$$;

-- 4. Autoriser l'appel RPC depuis le client web (la table techniciens reste protégée par RLS)
GRANT EXECUTE ON FUNCTION public.register_technicien(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authenticate_technicien(TEXT, TEXT) TO anon, authenticated;
