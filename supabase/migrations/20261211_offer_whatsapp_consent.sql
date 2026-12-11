-- CORIS REACTOR — Consentement WhatsApp annonce par annonce
-- Préparation uniquement : appliquer cette migration séparément dans Supabase après validation.

ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS whatsapp_contact_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.offers.whatsapp_contact_enabled IS
  'Consentement explicite du propriétaire autorisant les membres à le contacter sur WhatsApp pour cette annonce. Désactivé par défaut.';
