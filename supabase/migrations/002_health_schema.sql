-- Chip Journal — Phase 2: Health Book & Weight Tracker
-- Run this script in Supabase SQL Editor after 001_initial_schema.sql.

-- 1. Weight logs (theo dõi cân nặng theo thời gian)
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  weight_kg numeric(5, 2) not null check (weight_kg > 0 and weight_kg < 100),
  measured_at date not null default current_date,
  note text,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. Health schedules (lịch tiêm phòng, tẩy giun, nhỏ gáy trị ve rận)
create table if not exists public.health_schedules (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  category text not null check (category in ('vaccine', 'deworm', 'flea', 'other')),
  title text not null,
  last_done_date date,
  next_due_date date not null,
  interval_days integer check (interval_days is null or interval_days > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Vet visits (nhật ký khám thú y kèm ảnh hóa đơn / đơn thuốc trên Drive)
create table if not exists public.vet_visits (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  visit_date date not null default current_date,
  clinic_name text,
  reason text not null,
  diagnosis text,
  treatment text,
  cost_vnd integer check (cost_vnd is null or cost_vnd >= 0),
  attachments jsonb not null default '[]'::jsonb,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_weight_logs_pet_date on public.weight_logs (pet_id, measured_at asc, created_at asc);
create index if not exists idx_health_schedules_pet_due on public.health_schedules (pet_id, next_due_date asc);
create index if not exists idx_vet_visits_pet_date on public.vet_visits (pet_id, visit_date desc, created_at desc);

-- Triggers for updated_at (reuses public.set_updated_at() from 001_initial_schema.sql)
drop trigger if exists trg_health_schedules_updated_at on public.health_schedules;
create trigger trg_health_schedules_updated_at
  before update on public.health_schedules
  for each row execute function public.set_updated_at();

drop trigger if exists trg_vet_visits_updated_at on public.vet_visits;
create trigger trg_vet_visits_updated_at
  before update on public.vet_visits
  for each row execute function public.set_updated_at();

-- Explicit PostgreSQL table privileges (required in addition to RLS)
grant usage on schema public to anon, authenticated;
grant select on table
  public.weight_logs,
  public.health_schedules,
  public.vet_visits
  to anon, authenticated;
grant insert, update, delete on table
  public.weight_logs,
  public.health_schedules,
  public.vet_visits
  to authenticated;

-- Enable Row Level Security (RLS)
alter table public.weight_logs enable row level security;
alter table public.health_schedules enable row level security;
alter table public.vet_visits enable row level security;

-- Public Read Policies
create policy "Public read weight_logs" on public.weight_logs for select using (true);
create policy "Public read health_schedules" on public.health_schedules for select using (true);
create policy "Public read vet_visits" on public.vet_visits for select using (true);

-- Authenticated Write Policies
create policy "Auth write weight_logs" on public.weight_logs
  for all to authenticated using (true) with check (true);

create policy "Auth write health_schedules" on public.health_schedules
  for all to authenticated using (true) with check (true);

create policy "Auth write vet_visits" on public.vet_visits
  for all to authenticated using (true) with check (true);
