-- CORIS REACTOR — accès visiteur, consentement WhatsApp et règles de conservation.
begin;

alter table public.private_contacts
  add column if not exists whatsapp_contact_consent boolean not null default false,
  add column if not exists whatsapp_consent_at timestamptz;

alter table public.profiles
  add column if not exists last_seen_at timestamptz not null default now(),
  add column if not exists account_deleted_at timestamptz;

update public.offers
set expires_at = created_at + interval '7 days'
where status = 'active' and expires_at is null;

create or replace function public.coris_set_offer_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.expires_at is null then
    new.expires_at := now() + interval '7 days';
  elsif tg_op = 'UPDATE' and new.status = 'active' and old.status <> 'active' then
    new.expires_at := now() + interval '7 days';
  end if;
  return new;
end;
$$;

drop trigger if exists coris_offer_expiry on public.offers;
create trigger coris_offer_expiry
before insert or update of status on public.offers
for each row execute function public.coris_set_offer_expiry();

create or replace function private.coris_daily_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  inactive_ids uuid[];
  paused_count integer := 0;
  deleted_count integer := 0;
begin
  update public.offers
  set status = 'paused', updated_at = now()
  where status = 'active' and expires_at is not null and expires_at <= now();
  get diagnostics paused_count = row_count;

  select array_agg(p.id)
  into inactive_ids
  from public.profiles p
  where p.role = 'member'
    and p.account_deleted_at is null
    and p.last_seen_at < now() - interval '90 days';

  if coalesce(array_length(inactive_ids, 1), 0) > 0 then
    update public.offers
    set status = 'paused', updated_at = now()
    where owner_id = any(inactive_ids) and status <> 'closed';

    delete from public.messages where sender_id = any(inactive_ids);
    delete from public.notifications where user_id = any(inactive_ids);
    delete from public.private_contacts where user_id = any(inactive_ids);

    update public.profiles
    set display_name = 'Compte supprimé',
        country = null,
        city = null,
        avatar_url = null,
        account_deleted_at = now(),
        updated_at = now()
    where id = any(inactive_ids);

    delete from auth.users where id = any(inactive_ids);
    get diagnostics deleted_count = row_count;
  end if;

  return jsonb_build_object(
    'paused_offers', paused_count,
    'deleted_auth_accounts', deleted_count
  );
end;
$$;

revoke all on function private.coris_daily_maintenance() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'coris-daily-maintenance') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'coris-daily-maintenance';
  end if;
  perform cron.schedule(
    'coris-daily-maintenance',
    '20 0 * * *',
    'select private.coris_daily_maintenance();'
  );
end;
$$;

commit;
