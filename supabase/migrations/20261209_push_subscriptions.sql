-- CORIS REACTOR : Phase 1 — Infrastructure SQL pour les notifications Push Web
-- À exécuter ultérieurement dans le SQL Editor du projet Supabase CORIS-REACTOR-DEV.
-- Ne modifie aucune table existante (offers, exchange_requests, messages, notifications)
-- et n'altère aucune donnée existante.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  device_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT push_subscriptions_endpoint_len_chk
    CHECK (
      char_length(trim(endpoint)) BETWEEN 12 AND 2048
      AND left(trim(endpoint), 8) = 'https://'
      AND trim(endpoint) !~ '\s'
    ),
  CONSTRAINT push_subscriptions_p256dh_len_chk
    CHECK (char_length(trim(p256dh)) BETWEEN 16 AND 512),
  CONSTRAINT push_subscriptions_auth_len_chk
    CHECK (char_length(trim(auth)) BETWEEN 8 AND 256),
  CONSTRAINT push_subscriptions_device_label_len_chk
    CHECK (device_label IS NULL OR char_length(device_label) <= 120)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions (user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS push_subscriptions_select_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_select_own
  ON public.push_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS push_subscriptions_insert_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_insert_own
  ON public.push_subscriptions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS push_subscriptions_update_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_update_own
  ON public.push_subscriptions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS push_subscriptions_delete_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_delete_own
  ON public.push_subscriptions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.set_push_subscriptions_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_push_subscriptions_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_push_subscriptions_updated_at();

-- Enregistre ou réassocie proprement l'abonnement d'un navigateur à l'utilisateur connecté.
-- Utile si deux membres utilisent successivement le même téléphone/navigateur.
CREATE OR REPLACE FUNCTION public.upsert_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_label text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_endpoint text := trim(COALESCE(p_endpoint, ''));
  v_p256dh text := trim(COALESCE(p_p256dh, ''));
  v_auth text := trim(COALESCE(p_auth, ''));
  v_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentification requise pour enregistrer un abonnement push.';
  END IF;

  IF char_length(v_endpoint) < 12
     OR char_length(v_endpoint) > 2048
     OR left(v_endpoint, 8) <> 'https://'
     OR v_endpoint ~ '\s' THEN
    RAISE EXCEPTION 'Endpoint push invalide ou hors limites.';
  END IF;

  IF char_length(v_p256dh) < 16 OR char_length(v_p256dh) > 512 THEN
    RAISE EXCEPTION 'Clé p256dh invalide ou hors limites.';
  END IF;

  IF char_length(v_auth) < 8 OR char_length(v_auth) > 256 THEN
    RAISE EXCEPTION 'Clé auth invalide ou hors limites.';
  END IF;

  INSERT INTO public.push_subscriptions (
    user_id,
    endpoint,
    p256dh,
    auth,
    device_label
  )
  VALUES (
    v_user_id,
    v_endpoint,
    v_p256dh,
    v_auth,
    NULLIF(left(trim(COALESCE(p_device_label, '')), 120), '')
  )
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id = v_user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        device_label = EXCLUDED.device_label,
        updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_push_subscription(text, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.upsert_push_subscription(text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_push_subscription(text, text, text, text) TO authenticated;

-- Supprime uniquement l'abonnement correspondant à l'appareil courant et à l'utilisateur connecté.
CREATE OR REPLACE FUNCTION public.delete_push_subscription(
  p_endpoint text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_endpoint text := trim(COALESCE(p_endpoint, ''));
  v_deleted integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF char_length(v_endpoint) = 0 OR char_length(v_endpoint) > 2048 THEN
    RETURN false;
  END IF;

  DELETE FROM public.push_subscriptions
  WHERE user_id = auth.uid()
    AND endpoint = v_endpoint;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_push_subscription(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.delete_push_subscription(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(text) TO authenticated;
