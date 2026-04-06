-- AutoVideo Supabase Schema
-- Run this in Supabase SQL Editor

-- ── Tables ───────────────────────────────────────────────────────────────────

create table if not exists public.jobs (
  id                bigint primary key generated always as identity,
  user_id           uuid not null references auth.users on delete cascade,
  date              text not null,
  triggered_by      text default 'manual',
  topic             text,
  lang              text default 'zh-TW',
  platforms         text default 'youtube,instagram',
  status            text default 'queued',
  step_news         text default 'pending',
  step_screenshot   text default 'pending',
  step_audio        text default 'pending',
  step_video        text default 'pending',
  step_upload       text default 'pending',
  output_url        text,
  error             text,
  tokens_used       integer default 0,
  news_items        jsonb,    -- processed NewsItem[] after Groq
  audio_data        jsonb,    -- [{url, duration}] per news item
  started_at        timestamptz,
  finished_at       timestamptz,
  created_at        timestamptz default now()
);

create table if not exists public.news_cache (
  id                bigint primary key generated always as identity,
  user_id           uuid not null references auth.users on delete cascade,
  topic             text default '',
  lang              text default 'zh-TW',
  fetch_date        date not null default current_date,
  title             text not null,
  summary           text default '',
  url               text not null,
  source            text default '',
  og_image          text,
  blocked           boolean default false,
  created_at        timestamptz default now()
);

create table if not exists public.user_settings (
  user_id             uuid primary key references auth.users on delete cascade,
  fish_audio_key      text default '',
  fish_audio_voice    text default '',
  upload_post_key     text default '',
  upload_post_profile text default 'default',
  platforms           text default 'youtube,instagram',
  skip_upload         boolean default false,
  dry_run             boolean default false,
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);

-- Profiles table — Stripe billing integration point
create table if not exists public.profiles (
  id                      uuid primary key references auth.users on delete cascade,
  plan                    text default 'free',          -- free | pro | business
  stripe_customer_id      text,
  stripe_subscription_id  text,
  videos_this_month       integer default 0,
  videos_limit            integer default 5,            -- free: 5/month
  created_at              timestamptz default now(),
  updated_at              timestamptz default now()
);

-- ── RLS ──────────────────────────────────────────────────────────────────────

alter table public.jobs enable row level security;
alter table public.news_cache enable row level security;
alter table public.user_settings enable row level security;
alter table public.profiles enable row level security;

create policy "jobs_user_policy" on public.jobs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "news_cache_user_policy" on public.news_cache
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "settings_user_policy" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "profiles_user_policy" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- ── Auto-create profile & settings on signup ─────────────────────────────────

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Storage ──────────────────────────────────────────────────────────────────
-- Create a public bucket named "autovideo" in Supabase Storage dashboard,
-- or run:

insert into storage.buckets (id, name, public)
  values ('autovideo', 'autovideo', true)
  on conflict do nothing;

create policy "autovideo_public_read" on storage.objects
  for select using (bucket_id = 'autovideo');

create policy "autovideo_auth_insert" on storage.objects
  for insert with check (bucket_id = 'autovideo' and auth.role() = 'authenticated');

create policy "autovideo_owner_delete" on storage.objects
  for delete using (bucket_id = 'autovideo' and auth.uid()::text = (storage.foldername(name))[1]);
