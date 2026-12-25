-- Run as the database owner in the Supabase SQL editor.
-- Populate approved_college_domains with your actual approved domains before enabling signups.
begin;

create table if not exists public.approved_college_domains (
  domain text primary key,
  constraint approved_domain_format check (
    domain = lower(trim(domain))
    and domain ~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$'
    and domain not in ('gmail.com','googlemail.com','yahoo.com','outlook.com',
      'hotmail.com','live.com','icloud.com','aol.com','proton.me','protonmail.com','mail.com')
  )
);
alter table public.approved_college_domains enable row level security;
revoke all on public.approved_college_domains from anon, authenticated;

create or replace function public.xchange_approved_college_domains()
returns text[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(domain order by domain), array[]::text[])
  from public.approved_college_domains
$$;
revoke all on function public.xchange_approved_college_domains() from public;
grant execute on function public.xchange_approved_college_domains() to anon, authenticated;

create or replace function public.xchange_check_college_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.email is null
    or length(trim(new.email)) > 254
    or lower(trim(new.email)) !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$'
    or split_part(trim(new.email), '@', 1) ~ '(^\.|\.$|\.\.)'
    or not exists (
    select 1 from public.approved_college_domains
    where domain = lower(split_part(trim(new.email), '@', 2))
      and array_length(string_to_array(trim(new.email), '@'), 1) = 2
      and split_part(trim(new.email), '@', 1) <> ''
  ) then
    raise exception 'A verified approved college email domain is required'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.xchange_check_college_email() from public;
drop trigger if exists xchange_require_college_email on auth.users;
create trigger xchange_require_college_email
before insert or update of email on auth.users
for each row execute function public.xchange_check_college_email();

-- Restrictive policies add a verification requirement to existing policies.
create or replace function public.xchange_is_verified_college_user()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    join public.approved_college_domains d
      on d.domain = lower(split_part(u.email, '@', 2))
    where u.id = auth.uid() and u.email_confirmed_at is not null
  )
$$;
revoke all on function public.xchange_is_verified_college_user() from public;
grant execute on function public.xchange_is_verified_college_user() to anon, authenticated;

-- Keep any existing auth.users profile trigger. Create a missing profile only
-- after confirmation, using columns already present in the existing table.
create or replace function public.xchange_ensure_profile()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  payload jsonb;
  cols text := 'id';
  selected text := 'r.id';
  col text;
begin
  if uid is null or not public.xchange_is_verified_college_user() then
    raise exception 'Verified college account required';
  end if;
  if to_regclass('public.profiles') is null then
    raise exception 'The existing profiles table is required';
  end if;
  if exists (select 1 from public.profiles where id = uid) then return; end if;
  select jsonb_build_object('id', u.id, 'email', u.email,
    'full_name', left(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), 120),
    'name', left(coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', ''), 120))
    into payload from auth.users u where u.id = uid;
  foreach col in array array['email','full_name','name'] loop
    if exists (select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = col
        and is_generated = 'NEVER') then
      cols := cols || ', ' || quote_ident(col);
      selected := selected || ', r.' || quote_ident(col);
    end if;
  end loop;
  execute 'insert into public.profiles (' || cols || ') select ' || selected ||
    ' from jsonb_populate_record(null::public.profiles, $1) r on conflict (id) do nothing'
    using payload;
end;
$$;
revoke all on function public.xchange_ensure_profile() from public;
grant execute on function public.xchange_ensure_profile() to authenticated;

do $$
declare tbl text;
begin
  foreach tbl in array array['profiles','sessions','favorites','availability_slots',
    'study_buddy_contracts','bounties'] loop
    if to_regclass('public.' || tbl) is not null then
      execute format('alter table public.%I enable row level security', tbl);
      execute format('drop policy if exists xchange_verified_college on public.%I', tbl);
      execute format('create policy xchange_verified_college on public.%I as restrictive for all to public using (public.xchange_is_verified_college_user()) with check (public.xchange_is_verified_college_user())', tbl);
    end if;
  end loop;
end $$;
commit;
