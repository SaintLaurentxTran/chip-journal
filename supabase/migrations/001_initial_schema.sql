-- Chip Journal — Phase 1 Initial Schema
-- Run this script in Supabase SQL Editor.
-- Also disable "Allow new users to sign up" in Authentication -> Providers -> Email
-- and create accounts for family members manually.

create extension if not exists "pgcrypto";

-- 1. Pets (supports multi-pet in future phases; Phase 1 focuses on primary pet)
create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  nickname text,
  species text not null default 'Mèo',
  breed text,
  fur_color text,
  gender text not null default 'unknown' check (gender in ('male', 'female', 'unknown')),
  birth_date date,
  adopted_date date,
  personality text[] not null default '{}',
  favorite_foods text[] not null default '{}',
  bio text,
  avatar_drive_id text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Family members (Ba, Mẹ, etc. — optionally linked to auth.users for default author selection)
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  role_label text,
  avatar_emoji text not null default '🐾',
  badge_color text not null default '#FFD1DC',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Memory posts
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  author_member_id uuid references public.family_members(id) on delete set null,
  created_by_user_id uuid references auth.users(id) on delete set null,
  caption text not null default '',
  memory_date timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Post media (photos & videos stored in personal Google Drive)
create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video')),
  drive_file_id text not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint,
  width integer,
  height integer,
  duration_ms integer,
  sort_order integer not null default 0,
  captured_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. Tags
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  color text not null default '#FFD6A5',
  created_at timestamptz not null default now()
);

-- 6. Post <-> Tags junction table
create table if not exists public.post_tags (
  post_id uuid not null references public.posts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (post_id, tag_id)
);

-- Indexes for fast timeline & gallery queries
create index if not exists idx_posts_pet_memory_date on public.posts (pet_id, memory_date desc);
create index if not exists idx_posts_author on public.posts (author_member_id);
create index if not exists idx_post_media_post on public.post_media (post_id, sort_order);
create index if not exists idx_post_media_pet_created on public.post_media (pet_id, created_at desc);
create index if not exists idx_post_tags_tag on public.post_tags (tag_id);
create index if not exists idx_family_members_user on public.family_members (user_id);

-- Trigger to auto-update updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_pets_updated_at on public.pets;
create trigger trg_pets_updated_at
  before update on public.pets
  for each row execute function public.set_updated_at();

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- Grant schema & table privileges (required in PostgreSQL in addition to RLS policies)
grant usage on schema public to anon, authenticated;
grant select on table
  public.pets,
  public.family_members,
  public.posts,
  public.post_media,
  public.tags,
  public.post_tags
  to anon, authenticated;
grant insert, update, delete on table
  public.pets,
  public.family_members,
  public.posts,
  public.post_media,
  public.tags,
  public.post_tags
  to authenticated;

-- Enable Row Level Security (RLS)
alter table public.pets enable row level security;
alter table public.family_members enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.tags enable row level security;
alter table public.post_tags enable row level security;

-- Public Read Policies (anyone can view the pet journal)
create policy "Public read pets" on public.pets for select using (true);
create policy "Public read family_members" on public.family_members for select using (true);
create policy "Public read posts" on public.posts for select using (true);
create policy "Public read post_media" on public.post_media for select using (true);
create policy "Public read tags" on public.tags for select using (true);
create policy "Public read post_tags" on public.post_tags for select using (true);

-- Authenticated Write Policies (only family accounts created in Supabase Auth can write)
create policy "Auth write pets" on public.pets
  for all to authenticated using (true) with check (true);

create policy "Auth write family_members" on public.family_members
  for all to authenticated using (true) with check (true);

create policy "Auth write posts" on public.posts
  for all to authenticated using (true) with check (true);

create policy "Auth write post_media" on public.post_media
  for all to authenticated using (true) with check (true);

create policy "Auth write tags" on public.tags
  for all to authenticated using (true) with check (true);

create policy "Auth write post_tags" on public.post_tags
  for all to authenticated using (true) with check (true);
