-- Chip Journal — Migration 005: Notifications & Web Push Subscriptions (Upgrade 3.5)
-- Run this script once in Supabase SQL Editor.

-- 1. Push Subscriptions (mỗi thiết bị/trình duyệt của thành viên gia đình là 1 bản ghi)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

-- 2. In-App Notifications (lịch sử thông báo cho Chuông 🔔 trên thanh điều hướng)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('health', 'birthday', 'on_this_day', 'new_post', 'new_comment', 'test')),
  title text not null,
  body text not null,
  url text not null default '/',
  is_read boolean not null default false,
  dedupe_key text,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created on public.notifications (user_id, created_at desc);
create unique index if not exists idx_notifications_user_dedupe
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

-- 3. Explicit PostgreSQL privileges (required alongside RLS)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant select, update, delete on table public.notifications to authenticated;

-- 4. Enable RLS
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "User manages own push_subscriptions" on public.push_subscriptions;
drop policy if exists "User reads own notifications" on public.notifications;
drop policy if exists "User updates own notifications" on public.notifications;
drop policy if exists "User deletes own notifications" on public.notifications;

-- Users can only view & manage their own device subscriptions
create policy "User manages own push_subscriptions" on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Users can only read, mark-as-read, and delete their own notifications
-- (Server creates notifications across users securely using SUPABASE_SERVICE_ROLE_KEY)
create policy "User reads own notifications" on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

create policy "User updates own notifications" on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "User deletes own notifications" on public.notifications
  for delete to authenticated
  using (user_id = auth.uid());
