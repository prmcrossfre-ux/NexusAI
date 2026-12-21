-- NexusAI initial database schema and storage bucket setup.
-- Matches client queries in services/dbService.ts and services/storageService.ts.
--
-- Security note:
-- RLS is enabled on all tables below (default deny). Before deploying to production,
-- enable Supabase Auth in the client (see template/auth/) and add user_id columns
-- with policies like: USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id).

create extension if not exists "pgcrypto";

-- Roles (AI personas)
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  system_prompt text not null,
  avatar_emoji text not null default '🤖',
  accent_color text not null default '#8B5CF6',
  avatar_url text,
  visual_state text,
  created_at timestamptz not null default now()
);

-- Chats
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  role_id uuid references public.roles(id) on delete set null,
  title text not null default 'Новый чат',
  model_id text not null default 'google/gemini-3-flash-preview',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chats_updated_at on public.chats (updated_at desc);
create index if not exists idx_chats_role_id on public.chats (role_id);

-- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  message_type text not null default 'text' check (message_type in ('text', 'image')),
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_chat_created on public.messages (chat_id, created_at asc);

-- Global memories
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_memories_created_at on public.memories (created_at desc);

-- Enable Row Level Security (default deny until policies are explicitly configured)
alter table public.roles enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;

-- Example authenticated policies (uncomment after adding user_id uuid references auth.users(id)):
-- create policy "Users manage own roles" on public.roles
--   for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- create policy "Users manage own chats" on public.chats
--   for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- create policy "Users manage own messages" on public.messages
--   for all using (
--     exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid())
--   ) with check (
--     exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid())
--   );
-- create policy "Users manage own memories" on public.memories
--   for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage buckets used by the app
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']),
  ('generated-images', 'generated-images', true, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
