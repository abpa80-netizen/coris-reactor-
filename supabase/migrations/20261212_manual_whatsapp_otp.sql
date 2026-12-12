-- CORIS REACTOR — OTP WhatsApp manuel.
-- Les comptes déjà présents au moment de cette migration conservent leur accès.
-- Toute nouvelle coordonnée créée ensuite reçoit le statut pending.

begin;

alter table public.private_contacts
  add column if not exists verification_status text not null default 'pending',
  add column if not exists phone_verified_at timestamptz;

alter table public.private_contacts
  drop constraint if exists private_contacts_verification_status_check;

alter table public.private_contacts
  add constraint private_contacts_verification_status_check
  check (verification_status in ('pending', 'verified', 'grandfathered', 'rejected'));

-- Exemption des membres déjà enregistrés avant l'activation de l'OTP.
update public.private_contacts
set verification_status = 'grandfathered'
where verification_status = 'pending'
  and phone_verified_at is null;

create table if not exists public.phone_verification_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  constraint phone_verification_otps_attempts_check check (attempts between 0 and 5),
  constraint phone_verification_otps_hash_check check (char_length(code_hash) between 32 and 128),
  constraint phone_verification_otps_expiry_check check (expires_at > created_at)
);

create index if not exists idx_phone_verification_otps_user_created
  on public.phone_verification_otps (user_id, created_at desc);

create index if not exists idx_phone_verification_otps_pending
  on public.phone_verification_otps (expires_at)
  where consumed_at is null;

alter table public.phone_verification_otps enable row level security;
revoke all on table public.phone_verification_otps from public, anon, authenticated;
grant all on table public.phone_verification_otps to service_role;

comment on table public.phone_verification_otps is
  'Codes OTP temporaires hachés pour vérification manuelle WhatsApp par un administrateur CORIS.';

commit;
