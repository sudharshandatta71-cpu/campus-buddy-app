-- ════════════════════════════════════════════════════════════════
--  Campus Buddy — profiles & secure Account IDs
--  Run this once in Supabase → SQL Editor (or `supabase db push`).
-- ════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ── Table ───────────────────────────────────────────────────────
create table if not exists public.profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  account_id             text not null unique,
  email                  text,
  full_name              text,
  avatar_url             text,
  auth_provider          text not null default 'email',
  account_email_sent_at  timestamptz,   -- last time the Account ID email was sent (null = never)
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  -- CB-XXXX-XXXX-XXXX-XXXX using the Crockford Base32 alphabet (no I, L, O, U)
  constraint profiles_account_id_format
    check (account_id ~ '^CB-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$')
);

comment on column public.profiles.account_id is
  '80-bit cryptographically random identifier, generated once per user and never reused.';

-- ── Account ID generator ────────────────────────────────────────
-- 16 symbols × 5 bits = 80 bits of entropy from pgcrypto's CSPRNG.
-- 256 is divisible by 32, so `byte % 32` is perfectly uniform.
create or replace function public.generate_account_id()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  raw   bytea := extensions.gen_random_bytes(16);
  chars text  := '';
begin
  for i in 0..15 loop
    chars := chars || substr(alphabet, (get_byte(raw, i) % 32) + 1, 1);
  end loop;
  return 'CB-' || substr(chars, 1, 4) || '-' || substr(chars, 5, 4)
       || '-' || substr(chars, 9, 4) || '-' || substr(chars, 13, 4);
end;
$$;

revoke all on function public.generate_account_id() from public, anon, authenticated;

-- ── Create a profile for every new auth user (email, Google, GitHub, …) ──
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_account_id text;
  attempts       int := 0;
begin
  loop
    new_account_id := public.generate_account_id();
    exit when not exists (select 1 from public.profiles where account_id = new_account_id);
    attempts := attempts + 1;
    if attempts >= 5 then
      raise exception 'Could not allocate a unique account id';
    end if;
  end loop;

  insert into public.profiles (id, account_id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    new_account_id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'user_name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Keep profile email in sync when a user changes it ──────────
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email, updated_at = now() where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ── updated_at bookkeeping ──────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ── Row Level Security ──────────────────────────────────────────
alter table public.profiles enable row level security;

drop policy if exists "Profiles: owner can read" on public.profiles;
create policy "Profiles: owner can read"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Profiles: owner can update" on public.profiles;
create policy "Profiles: owner can update"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Users may read their own row and edit only their display name / avatar.
-- Account IDs and email bookkeeping are written exclusively by the server.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
