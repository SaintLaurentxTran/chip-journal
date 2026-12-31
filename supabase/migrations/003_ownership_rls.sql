-- Chip Journal — Migration 003: Strict Per-Creator Ownership & RLS
-- =====================================================================
-- HƯỚNG DẪN TRƯỚC KHI CHẠY:
-- Thay 'YOUR_OWNER_EMAIL_HERE' bên dưới bằng email tài khoản chính của bạn
-- (tài khoản trong Supabase Authentication -> Users sẽ sở hữu dữ liệu cũ).
-- =====================================================================

-- 1. Add created_by_user_id to tables that didn't have it yet
alter table public.pets
  add column if not exists created_by_user_id uuid references auth.users(id) on delete set null default auth.uid();

alter table public.family_members
  add column if not exists created_by_user_id uuid references auth.users(id) on delete set null default auth.uid();

alter table public.health_schedules
  add column if not exists created_by_user_id uuid references auth.users(id) on delete set null default auth.uid();

-- Ensure defaults on existing created_by_user_id columns
alter table public.posts
  alter column created_by_user_id set default auth.uid();

alter table public.weight_logs
  alter column created_by_user_id set default auth.uid();

alter table public.vet_visits
  alter column created_by_user_id set default auth.uid();

-- Helpful indexes for ownership checks
create index if not exists idx_pets_owner on public.pets (created_by_user_id);
create index if not exists idx_family_members_owner on public.family_members (created_by_user_id);
create index if not exists idx_posts_owner on public.posts (created_by_user_id);
create index if not exists idx_weight_logs_owner on public.weight_logs (created_by_user_id);
create index if not exists idx_health_schedules_owner on public.health_schedules (created_by_user_id);
create index if not exists idx_vet_visits_owner on public.vet_visits (created_by_user_id);

-- 2. Backfill existing legacy records (NULL created_by_user_id) to your primary account
do $$
declare
  owner_email text := 'thanhnhanvotran@gmail.com';
  owner_id uuid;
begin
  if trim(owner_email) = '' then
    raise exception 'Vui lòng điền email tài khoản chính của bạn trước khi chạy migration 003!';
  end if;

  select id into owner_id
  from auth.users
  where lower(email) = lower(trim(owner_email))
  limit 1;

  if owner_id is null then
    raise exception 'Không tìm thấy tài khoản có email "%" trong auth.users. Hãy kiểm tra lại trong Authentication -> Users.', owner_email;
  end if;

  update public.pets set created_by_user_id = owner_id where created_by_user_id is null;
  update public.family_members set created_by_user_id = owner_id where created_by_user_id is null;
  update public.posts set created_by_user_id = owner_id where created_by_user_id is null;
  update public.weight_logs set created_by_user_id = owner_id where created_by_user_id is null;
  update public.health_schedules set created_by_user_id = owner_id where created_by_user_id is null;
  update public.vet_visits set created_by_user_id = owner_id where created_by_user_id is null;
end $$;

-- 3. Drop old permissive write policies
drop policy if exists "Auth write pets" on public.pets;
drop policy if exists "Auth write family_members" on public.family_members;
drop policy if exists "Auth write posts" on public.posts;
drop policy if exists "Auth write post_media" on public.post_media;
drop policy if exists "Auth write tags" on public.tags;
drop policy if exists "Auth write post_tags" on public.post_tags;
drop policy if exists "Auth write weight_logs" on public.weight_logs;
drop policy if exists "Auth write health_schedules" on public.health_schedules;
drop policy if exists "Auth write vet_visits" on public.vet_visits;

-- Drop new policy names too so this script is safely re-runnable
drop policy if exists "Owner insert pets" on public.pets;
drop policy if exists "Owner update pets" on public.pets;
drop policy if exists "Owner delete pets" on public.pets;

drop policy if exists "Owner insert family_members" on public.family_members;
drop policy if exists "Owner update family_members" on public.family_members;
drop policy if exists "Owner delete family_members" on public.family_members;

drop policy if exists "Owner insert posts" on public.posts;
drop policy if exists "Owner update posts" on public.posts;
drop policy if exists "Owner delete posts" on public.posts;

drop policy if exists "Post owner insert post_media" on public.post_media;
drop policy if exists "Post owner update post_media" on public.post_media;
drop policy if exists "Post owner delete post_media" on public.post_media;

drop policy if exists "Post owner insert post_tags" on public.post_tags;
drop policy if exists "Post owner delete post_tags" on public.post_tags;

drop policy if exists "Auth insert tags" on public.tags;
drop policy if exists "Auth update tags" on public.tags;

drop policy if exists "Owner insert weight_logs" on public.weight_logs;
drop policy if exists "Owner update weight_logs" on public.weight_logs;
drop policy if exists "Owner delete weight_logs" on public.weight_logs;

drop policy if exists "Owner insert health_schedules" on public.health_schedules;
drop policy if exists "Owner update health_schedules" on public.health_schedules;
drop policy if exists "Owner delete health_schedules" on public.health_schedules;

drop policy if exists "Owner insert vet_visits" on public.vet_visits;
drop policy if exists "Owner update vet_visits" on public.vet_visits;
drop policy if exists "Owner delete vet_visits" on public.vet_visits;

-- 4. Create strict owner-only write policies

-- pets
create policy "Owner insert pets" on public.pets
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update pets" on public.pets
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete pets" on public.pets
  for delete to authenticated
  using (created_by_user_id = auth.uid());

-- family_members
create policy "Owner insert family_members" on public.family_members
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update family_members" on public.family_members
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete family_members" on public.family_members
  for delete to authenticated
  using (created_by_user_id = auth.uid());

-- posts
create policy "Owner insert posts" on public.posts
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update posts" on public.posts
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete posts" on public.posts
  for delete to authenticated
  using (created_by_user_id = auth.uid());

-- post_media (scoped to parent post's owner)
create policy "Post owner insert post_media" on public.post_media
  for insert to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );

create policy "Post owner update post_media" on public.post_media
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

create policy "Post owner delete post_media" on public.post_media
  for delete to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );

-- post_tags (scoped to parent post's owner)
create policy "Post owner insert post_tags" on public.post_tags
  for insert to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );

create policy "Post owner delete post_tags" on public.post_tags
  for delete to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.created_by_user_id = auth.uid()
    )
  );

-- tags (shared vocabulary across family accounts; upsert by slug needs insert + update)
create policy "Auth insert tags" on public.tags
  for insert to authenticated
  with check (true);

create policy "Auth update tags" on public.tags
  for update to authenticated
  using (true)
  with check (true);

-- weight_logs
create policy "Owner insert weight_logs" on public.weight_logs
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update weight_logs" on public.weight_logs
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete weight_logs" on public.weight_logs
  for delete to authenticated
  using (created_by_user_id = auth.uid());

-- health_schedules
create policy "Owner insert health_schedules" on public.health_schedules
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update health_schedules" on public.health_schedules
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete health_schedules" on public.health_schedules
  for delete to authenticated
  using (created_by_user_id = auth.uid());

-- vet_visits
create policy "Owner insert vet_visits" on public.vet_visits
  for insert to authenticated
  with check (created_by_user_id = auth.uid());

create policy "Owner update vet_visits" on public.vet_visits
  for update to authenticated
  using (created_by_user_id = auth.uid())
  with check (created_by_user_id = auth.uid());

create policy "Owner delete vet_visits" on public.vet_visits
  for delete to authenticated
  using (created_by_user_id = auth.uid());
