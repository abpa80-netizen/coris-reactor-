-- CORIS REACTOR — Vérification manuelle des numéros WhatsApp par OTP
-- Préparation uniquement : ce fichier n'est pas exécuté sur Supabase par ce commit.

ALTER TABLE public.private_contacts
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

ALTER TABLE public.private_contacts
  DROP CONSTRAINT IF EXISTS private_contacts_verification_status_check;

ALTER TABLE public.private_contacts
  ADD CONSTRAINT private_contacts_verification_status_check
  CHECK (verification_status IN ('pending', 'verified', 'rejected'));

CREATE TABLE IF NOT EXISTS public.phone_verification_otps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone text NOT NULL,
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  CONSTRAINT phone_verification_otps_attempts_check CHECK (attempts BETWEEN 0 AND 5),
  CONSTRAINT phone_verification_otps_hash_check CHECK (char_length(code_hash) BETWEEN 32 AND 128),
  CONSTRAINT phone_verification_otps_expiry_check CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_phone_verification_otps_user_created
  ON public.phone_verification_otps (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_phone_verification_otps_pending
  ON public.phone_verification_otps (expires_at)
  WHERE consumed_at IS NULL;

ALTER TABLE public.phone_verification_otps ENABLE ROW LEVEL SECURITY;

-- Aucun accès direct anon/authenticated : les Edge Functions utilisent le rôle service_role.
REVOKE ALL ON TABLE public.phone_verification_otps FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.phone_verification_otps TO service_role;

COMMENT ON TABLE public.phone_verification_otps IS
  'Codes OTP temporaires hachés pour vérification manuelle WhatsApp par un administrateur CORIS.';
COMMENT ON COLUMN public.private_contacts.verification_status IS
  'État de vérification manuelle du numéro WhatsApp : pending, verified ou rejected.';
