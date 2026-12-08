-- Dining Across Georgia: database setup.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run more than once.

-- 1. Who owns the site (Zoheir). Filled in by set_owner.sql after Zoheir signs in once.
create table if not exists public.site (
  id int primary key default 1 check (id = 1),
  owner_id uuid references auth.users on delete set null
);
insert into public.site (id) values (1) on conflict do nothing;
alter table public.site enable row level security;
drop policy if exists "anyone can read site" on public.site;
create policy "anyone can read site" on public.site for select using (true);

create or replace function public.site_owner() returns uuid
language sql stable security definer set search_path = public
as $$ select owner_id from public.site where id = 1 $$;

-- 2. Profiles: a display name per person, made automatically at first sign-in.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default '' check (length(display_name) <= 60),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "read own or owner profile" on public.profiles;
create policy "read own or owner profile" on public.profiles for select
  using (id = auth.uid() or id = public.site_owner());
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name',
                                new.raw_user_meta_data->>'name',
                                split_part(new.email, '@', 1), ''), 60))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Visits. Zoheir's visits are the public blog; everyone else's are private to them.
create table if not exists public.visits (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  spot_key text not null check (length(spot_key) <= 120),
  cid text not null check (length(cid) <= 8),
  visit_date date,
  rating smallint not null check (rating between 1 and 5),
  review text not null default '' check (length(review) <= 4000),
  fav text not null default '' check (length(fav) <= 300),
  also text not null default '' check (length(also) <= 300),
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, spot_key)
);
create index if not exists visits_user_idx on public.visits (user_id);
alter table public.visits enable row level security;
drop policy if exists "read own visits or the blog" on public.visits;
create policy "read own visits or the blog" on public.visits for select
  using (user_id = auth.uid() or user_id = public.site_owner());
drop policy if exists "add own visits" on public.visits;
create policy "add own visits" on public.visits for insert
  with check (user_id = auth.uid());
drop policy if exists "change own visits" on public.visits;
create policy "change own visits" on public.visits for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "delete own visits" on public.visits;
create policy "delete own visits" on public.visits for delete
  using (user_id = auth.uid());

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists visits_touch on public.visits;
create trigger visits_touch before update on public.visits
  for each row execute function public.touch_updated_at();

-- 4. Photo storage.
--    "blog": public, only Zoheir can add or remove photos.
--    "private": each person can only see and change files in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog', 'blog', true, 5242880, array['image/jpeg','image/png','image/webp']),
       ('private', 'private', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "owner writes blog photos" on storage.objects;
create policy "owner writes blog photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'blog' and auth.uid() = public.site_owner());
drop policy if exists "owner deletes blog photos" on storage.objects;
create policy "owner deletes blog photos" on storage.objects for delete to authenticated
  using (bucket_id = 'blog' and auth.uid() = public.site_owner());

drop policy if exists "read own private photos" on storage.objects;
create policy "read own private photos" on storage.objects for select to authenticated
  using (bucket_id = 'private' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "add own private photos" on storage.objects;
create policy "add own private photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'private' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "delete own private photos" on storage.objects;
create policy "delete own private photos" on storage.objects for delete to authenticated
  using (bucket_id = 'private' and (storage.foldername(name))[1] = auth.uid()::text);

-- Owner also needs to "see" blog files through the API to delete them.
drop policy if exists "owner reads blog photos" on storage.objects;
create policy "owner reads blog photos" on storage.objects for select to authenticated
  using (bucket_id = 'blog' and auth.uid() = public.site_owner());

-- 5. API access (explicit, in case the project doesn't grant it automatically).
grant usage on schema public to anon, authenticated;
grant select on public.site to anon, authenticated;
grant select on public.visits to anon, authenticated;
grant insert, update, delete on public.visits to authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
revoke insert, update, delete on public.site from anon, authenticated;
grant execute on function public.site_owner() to anon, authenticated;
