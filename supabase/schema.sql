-- Worth Sharing initial schema. Run this in Supabase SQL Editor.
-- In Supabase Auth settings, enable Email confirmations before launch.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique,
  display_name text not null,
  bio text not null default '',
  created_at timestamptz not null default now(),
  constraint profiles_handle_format check (handle ~ '^[a-z0-9][a-z0-9_-]{2,29}$'),
  constraint profiles_display_name_length check (char_length(display_name) between 1 and 60),
  constraint profiles_bio_length check (char_length(bio) <= 240)
);

create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('article','movie','web_series','blog','music','video','book','other')),
  title text not null check (char_length(title) between 1 and 160),
  url text not null check (url ~ '^https?://'),
  note text check (note is null or char_length(note) <= 400),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists recommendations_public_created_idx
  on public.recommendations (is_public, created_at desc);
create index if not exists recommendations_profile_created_idx
  on public.recommendations (profile_id, created_at desc);

-- A SECURITY DEFINER helper checks the Auth record, not user-editable metadata.
create or replace function public.has_confirmed_email()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as users
    where users.id = (select auth.uid())
      and users.email_confirmed_at is not null
  );
$$;

revoke all on function public.has_confirmed_email() from public, anon;
grant execute on function public.has_confirmed_email() to authenticated;

alter table public.profiles enable row level security;
alter table public.recommendations enable row level security;

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select on public.recommendations to anon, authenticated;
grant insert, update, delete on public.recommendations to authenticated;

create policy "Public profiles are viewable"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Confirmed users create their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()) and (select public.has_confirmed_email()));

create policy "Confirmed users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()) and (select public.has_confirmed_email()))
  with check (id = (select auth.uid()) and (select public.has_confirmed_email()));

create policy "Public recommendations are viewable"
  on public.recommendations for select
  to anon, authenticated
  using (is_public = true);

create policy "Confirmed users publish to their own profile"
  on public.recommendations for insert
  to authenticated
  with check (profile_id = (select auth.uid()) and (select public.has_confirmed_email()));

create policy "Confirmed users update their own recommendations"
  on public.recommendations for update
  to authenticated
  using (profile_id = (select auth.uid()) and (select public.has_confirmed_email()))
  with check (profile_id = (select auth.uid()) and (select public.has_confirmed_email()));

create policy "Confirmed users remove their own recommendations"
  on public.recommendations for delete
  to authenticated
  using (profile_id = (select auth.uid()) and (select public.has_confirmed_email()));
