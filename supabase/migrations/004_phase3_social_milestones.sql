-- Chip Journal — Migration 004: Phase 3 (Milestones, Reactions & Comments)
-- Run this script once in Supabase SQL Editor after 003_ownership_rls.sql.

-- 1. Milestones (cột mốc cuộc đời của bé mèo)
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  title text not null,
  milestone_date date not null default current_date,
  icon_emoji text not null default '🏆',
  badge_color text not null default '#FFE699',
  description text,
  linked_post_id uuid references public.posts(id) on delete set null,
  created_by_user_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_milestones_pet_date on public.milestones (pet_id, milestone_date desc, created_at desc);
create index if not exists idx_milestones_owner on public.milestones (created_by_user_id);

drop trigger if exists trg_milestones_updated_at on public.milestones;
create trigger trg_milestones_updated_at
  before update on public.milestones
  for each row execute function public.set_updated_at();

-- 2. Post reactions (bộ 3 biểu cảm: paw 🐾, heart ❤️, laugh 😂 — ẩn danh theo device_id)
create table if not exists public.post_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  device_id text not null check (length(trim(device_id)) between 8 and 100),
  reaction_type text not null check (reaction_type in ('paw', 'heart', 'laugh')),
  created_at timestamptz not null default now(),
  unique (post_id, device_id, reaction_type)
);

create index if not exists idx_post_reactions_post on public.post_reactions (post_id, reaction_type);

-- 3. Post comments (lời chúc & bình luận — tự động hiển thị, chủ bài viết có quyền ẩn / xóa)
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_name text not null check (length(trim(author_name)) between 1 and 60),
  author_emoji text not null default '💬',
  content text not null check (length(trim(content)) between 1 and 500),
  is_family boolean not null default false,
  author_user_id uuid references auth.users(id) on delete set null,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_post_comments_post_created on public.post_comments (post_id, created_at asc);

-- 4. Safe atomic RPC to toggle reactions without opening DELETE permissions on post_reactions
create or replace function public.toggle_post_reaction(
  p_post_id uuid,
  p_device_id text,
  p_reaction_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_device text := trim(coalesce(p_device_id, ''));
  v_exists boolean;
  v_reacted boolean;
  v_count integer;
begin
  if p_reaction_type not in ('paw', 'heart', 'laugh') then
    raise exception 'Biểu cảm không hợp lệ';
  end if;

  if length(v_clean_device) < 8 or length(v_clean_device) > 100 then
    raise exception 'Mã thiết bị không hợp lệ';
  end if;

  select exists (
    select 1
    from public.post_reactions
    where post_id = p_post_id
      and device_id = v_clean_device
      and reaction_type = p_reaction_type
  ) into v_exists;

  if v_exists then
    delete from public.post_reactions
    where post_id = p_post_id
      and device_id = v_clean_device
      and reaction_type = p_reaction_type;
    v_reacted := false;
  else
    insert into public.post_reactions (post_id, device_id, reaction_type)
    values (p_post_id, v_clean_device, p_reaction_type)
    on conflict (post_id, device_id, reaction_type) do nothing;
    v_reacted := true;
  end if;

  select count(*)::integer
  into v_count
  from public.post_reactions
  where post_id = p_post_id
    and reaction_type = p_reaction_type;

  return jsonb_build_object(
    'reacted', v_reacted,
    'count', v_count
  );
end;
$$;

-- 5. Explicit PostgreSQL privileges (required alongside RLS)
grant usage on schema public to anon, authenticated;

grant select on table public.milestones, public.post_reactions, public.post_comments to anon, authenticated;
grant insert, update, delete on table public.milestones to authenticated;

grant insert on table public.post_comments to anon, authenticated;
grant update, delete on table public.post_comments to authenticated;

grant execute on function public.toggle_post_reaction(uuid, text, text) to anon, authenticated;

-- 6. Enable RLS
alter table public.milestones enable row level security;
alter table public.post_reactions enable row level security;
alter table public.post_comments enable row level security;

-- Drop policies if re-running
drop policy if exists "Public read milestones" on public.milestones;
drop policy if exists "Owner insert milestones" on public.milestones;
drop policy if exists "Owner update milestones" on public.milestones;
drop policy if exists "Owner delete milestones" on public.milestones;

drop policy if exists "Public read post_reactions" on public.post_reactions;

drop policy if exists "Read visible or own post comments" on public.post_comments;
drop policy if exists "Anyone can insert public comment" on public.post_comments;
drop policy if exists "Post owner can update comments" on public.post_comments;
drop policy if exists "Post owner can delete comments" on public.post_comments;

-- Milestones policies (public read, strict creator ownership for writes)
create policy "Public read milestones" on public.milestones
  for select using (true);

create policy "Owner insert milestones" on public.milestones
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update milestones" on public.milestones
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete milestones" on public.milestones
  for delete to authenticated
  using (created_by_user_id = auth.uid());

-- Post reactions policies (public read; mutations happen exclusively via toggle_post_reaction RPC)
create policy "Public read post_reactions" on public.post_reactions
  for select using (true);

-- Post comments policies
-- Guests only see non-hidden comments; post owners see hidden comments too so they can unhide/delete
create policy "Read visible or own post comments" on public.post_comments
  for select using (
    is_hidden = false
    or exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );

create policy "Anyone can insert public comment" on public.post_comments
  for insert to anon, authenticated
  with check (
    is_hidden = false
    and length(trim(author_name)) between 1 and 60
    and length(trim(content)) between 1 and 500
    and (author_user_id is null or author_user_id = auth.uid())
    and (is_family = false or auth.uid() is not null)
  );

create policy "Post owner can update comments" on public.post_comments
  for update to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );

create policy "Post owner can delete comments" on public.post_comments
  for delete to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );
