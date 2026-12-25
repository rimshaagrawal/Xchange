-- Apply after college_email_auth.sql. Existing records and policies are retained.
begin;
create table if not exists public.user_world_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  time_zone text not null default 'UTC',
  city text check (char_length(city) <= 100),
  region text check (char_length(region) <= 100),
  country text check (char_length(country) <= 100),
  share_city boolean not null default false,
  share_region boolean not null default false,
  share_country boolean not null default false,
  session_minutes integer[] not null default array[15,30,60]
    check (cardinality(session_minutes) > 0 and session_minutes <@ array[15,30,60]),
  availability_initialized boolean not null default false,
  updated_at timestamptz not null default now()
);
create or replace function public.xchange_validate_world_zone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Invalid IANA time zone';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists xchange_validate_world_zone on public.user_world_preferences;
create trigger xchange_validate_world_zone before insert or update on public.user_world_preferences
for each row execute function public.xchange_validate_world_zone();
alter table public.user_world_preferences enable row level security;
revoke all on public.user_world_preferences from anon, authenticated;
grant select, insert, update, delete on public.user_world_preferences to authenticated;
drop policy if exists world_preferences_owner on public.user_world_preferences;
create policy world_preferences_owner on public.user_world_preferences for all to authenticated
  using (user_id = auth.uid() and public.xchange_is_verified_college_user())
  with check (user_id = auth.uid() and public.xchange_is_verified_college_user());

-- Only explicitly shared fields leave the owner's private row. No coordinates are stored.
create or replace function public.xchange_shared_location(target_user uuid)
returns table(display_name text, city text, region text, country text)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(to_jsonb(profile)->>'full_name', ''), nullif(to_jsonb(profile)->>'name', ''), 'Student'),
         case when p.share_city then p.city end,
         case when p.share_region then p.region end,
         case when p.share_country then p.country end
  from public.profiles profile
  left join public.user_world_preferences p on p.user_id = profile.id
  where profile.id = target_user and public.xchange_is_verified_college_user()
$$;
revoke all on function public.xchange_shared_location(uuid) from public;
grant execute on function public.xchange_shared_location(uuid) to authenticated;

-- Replace only the caller's manual weekly slots. Imported busy events remain private
-- to their existing workflow and are never deleted by this function.
create or replace function public.xchange_save_weekly_availability(slot_keys text[], zone text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.xchange_is_verified_college_user() then
    raise exception 'Verified college account required';
  end if;
  if slot_keys is null or cardinality(slot_keys) > 63 or exists (
    select 1 from unnest(slot_keys) s where s !~ '^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\|(9:00 AM|11:00 AM|1:00 PM|3:00 PM|4:00 PM|5:00 PM|6:00 PM|7:00 PM|8:00 PM)$'
  ) then raise exception 'Invalid weekly slots'; end if;
  insert into public.user_world_preferences(user_id, time_zone, availability_initialized)
    values (uid, zone, true)
    on conflict (user_id) do update set availability_initialized = true;
  delete from public.availability_slots where user_id = uid and source = 'manual';
  insert into public.availability_slots(user_id, slot_key, source)
    select uid, s, 'manual' from (select distinct unnest(slot_keys) s) slots;
end;
$$;
revoke all on function public.xchange_save_weekly_availability(text[], text) from public;
grant execute on function public.xchange_save_weekly_availability(text[], text) to authenticated;

create or replace function public.xchange_weekly_availability(target_user uuid)
returns table(time_zone text, slots text[], session_minutes integer[])
language sql stable security definer set search_path = '' as $$
  select p.time_zone, coalesce(array_agg(a.slot_key) filter (where a.slot_key is not null), array[]::text[]), p.session_minutes
  from public.user_world_preferences p
  left join public.availability_slots a on a.user_id = p.user_id and a.source = 'manual'
  where p.user_id = target_user and public.xchange_is_verified_college_user()
  group by p.time_zone, p.session_minutes
$$;
revoke all on function public.xchange_weekly_availability(uuid) from public;
grant execute on function public.xchange_weekly_availability(uuid) to authenticated;

-- Nullable for compatibility. Legacy date/time labels cannot be converted safely.
alter table if exists public.sessions add column if not exists starts_at timestamptz;
alter table if exists public.sessions add column if not exists time_zone text;
commit;
