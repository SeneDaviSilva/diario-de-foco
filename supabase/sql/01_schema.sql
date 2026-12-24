-- ============================================================================
-- Diário de Foco — 01_schema.sql
-- Cria as tabelas principais do aplicativo no schema public.
-- Seguro para executar mais de uma vez (idempotente).
-- Execute em ordem: 01_schema.sql -> 02_rls.sql -> 03_indexes_and_triggers.sql
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Matérias (subjects)
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#E5533D',
  icon text not null default 'book-open',
  weekly_goal_minutes integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint subjects_name_length check (char_length(trim(name)) between 1 and 80),
  constraint subjects_color_hex check (color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint subjects_weekly_goal_range check (weekly_goal_minutes between 0 and 10080)
);

-- 2. Tarefas / tópicos de estudo (tasks)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  description text,
  priority text not null default 'medium',
  status text not null default 'pending',
  due_date date,
  estimated_pomodoros integer not null default 1,
  position integer not null default 0,
  completed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tasks_title_length check (char_length(trim(title)) between 1 and 140),
  constraint tasks_priority_check check (priority in ('low', 'medium', 'high')),
  constraint tasks_status_check check (status in ('pending', 'in_progress', 'completed')),
  constraint tasks_estimated_pomodoros_range check (estimated_pomodoros between 0 and 100)
);

-- 3. Sessões de estudo (study_sessions)
-- Regra de negócio: apenas tempo de FOCO é gravado aqui (pausas nunca entram).
-- Sessões encerradas antes do fim só são salvas se tiverem >= 60 segundos.
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  task_id uuid references public.tasks(id) on delete set null,
  session_type text not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_seconds integer not null,
  notes text,
  difficulties text,
  focus_rating smallint,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint study_sessions_type_check check (session_type in ('pomodoro', 'stopwatch', 'manual')),
  constraint study_sessions_time_order check (ended_at > started_at),
  constraint study_sessions_duration_range check (duration_seconds between 60 and 86400),
  constraint study_sessions_focus_rating_range check (focus_rating is null or focus_rating between 1 and 5)
);

-- 4. Configurações por usuário (user_settings)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  focus_minutes integer not null default 25,
  short_break_minutes integer not null default 5,
  long_break_minutes integer not null default 15,
  cycles_before_long_break integer not null default 4,
  auto_start_break boolean not null default false,
  auto_start_focus boolean not null default false,
  daily_goal_minutes integer not null default 120,
  sound_enabled boolean not null default true,
  notifications_enabled boolean not null default false,
  theme text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint user_settings_focus_minutes_range check (focus_minutes between 1 and 180),
  constraint user_settings_short_break_range check (short_break_minutes between 1 and 60),
  constraint user_settings_long_break_range check (long_break_minutes between 1 and 90),
  constraint user_settings_cycles_range check (cycles_before_long_break between 1 and 10),
  constraint user_settings_daily_goal_range check (daily_goal_minutes between 0 and 1440),
  constraint user_settings_theme_check check (theme in ('system', 'light', 'dark'))
);
