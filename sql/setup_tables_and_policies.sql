-- 1. Weekly availability & .ics busy slots
create table if not exists public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_key text not null, -- e.g. 'Tue|6:00 PM'
  source text not null default 'manual' check (source in ('manual', 'ics_busy')),
  summary text,           -- optional .ics event title
  created_at timestamptz not null default now(),
  unique (user_id, slot_key, source)
);

-- 2. Study buddy contracts & streak tracking
create table if not exists public.study_buddy_contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid not null references auth.users(id) on delete cascade,
  skills text[] not null default '{}',
  completed_sessions integer not null default 0 check (completed_sessions >= 0),
  target_sessions integer not null default 3 check (target_sessions >= 1),
  streak_active boolean not null default false,
  bonus_multiplier numeric(3,2) not null default 1.10,
  last_session_date timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, partner_id)
);

-- 3. Exam-week bounty board
create table if not exists public.bounties (
  id uuid primary key default gen_random_uuid(),
  posted_by uuid not null references auth.users(id) on delete cascade,
  claimed_by uuid references auth.users(id) on delete set null,
  title text not null,
  course_code text,
  topic text not null,
  description text not null,
  reward_points integer not null check (reward_points > 0),
  urgency text not null default 'standard' check (urgency in ('urgent', 'exam-week', 'standard')),
  deadline text not null,
  status text not null default 'open' check (status in ('open', 'claimed', 'solved'))
);

-- 4. Enable Row Level Security (RLS) on all tables
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.favorites enable row level security;
alter table public.availability_slots enable row level security;
alter table public.study_buddy_contracts enable row level security;
alter table public.bounties enable row level security;

-- 5. RLS Policies
-- Profiles: campus discovery is readable; only owner can update
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);

-- Sessions: private to learner & tutor participants
drop policy if exists "Participants can view own sessions" on public.sessions;
create policy "Participants can view own sessions"
  on public.sessions for select to authenticated
  using (auth.uid() = learner_id or auth.uid() = tutor_id);

drop policy if exists "Learners can create sessions" on public.sessions;
create policy "Learners can create sessions"
  on public.sessions for insert to authenticated
  with check (auth.uid() = learner_id);

drop policy if exists "Participants can update own sessions" on public.sessions;
create policy "Participants can update own sessions"
  on public.sessions for update to authenticated
  using (auth.uid() = learner_id or auth.uid() = tutor_id);

-- Favorites: private to the user who saved them
drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
  on public.favorites for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Availability slots: readable for matching, editable only by owner
drop policy if exists "Availability readable for matching" on public.availability_slots;
create policy "Availability readable for matching"
  on public.availability_slots for select to authenticated using (true);

drop policy if exists "Users manage own availability" on public.availability_slots;
create policy "Users manage own availability"
  on public.availability_slots for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Study buddy contracts: visible & editable by participants
drop policy if exists "Participants manage own buddy contracts" on public.study_buddy_contracts;
create policy "Participants manage own buddy contracts"
  on public.study_buddy_contracts for all to authenticated
  using (auth.uid() = user_id or auth.uid() = partner_id)
  with check (auth.uid() = user_id);

-- Bounties: readable by campus; poster or claimer can update
drop policy if exists "Bounties viewable by authenticated users" on public.bounties;
create policy "Bounties viewable by authenticated users"
  on public.bounties for select to authenticated using (true);

drop policy if exists "Users can post bounties" on public.bounties;
create policy "Users can post bounties"
  on public.bounties for insert to authenticated
  with check (auth.uid() = posted_by);

drop policy if exists "Poster or claimer can update bounty" on public.bounties;
create policy "Poster or claimer can update bounty"
  on public.bounties for update to authenticated
  using (auth.uid() = posted_by or auth.uid() = claimed_by);