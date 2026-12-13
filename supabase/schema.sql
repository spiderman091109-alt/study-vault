-- STUDYVAULT — Supabase / PostgreSQL Schema with Row-Level Security (RLS)
-- Run this in Supabase SQL Editor if deploying to Supabase Cloud.

create extension if not exists "uuid-ossp";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default 'Student',
  college_name text default '',
  course_branch text default '',
  current_semester integer default 1,
  avatar_url text default '',
  theme text default 'light',
  created_at timestamptz default now()
);

create table if not exists public.subjects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  code text not null,
  semester integer not null default 1,
  color text not null default '#3B82F6',
  description text default '',
  last_accessed_at timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists public.units (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  unit_number integer not null,
  title text not null,
  is_completed boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists public.documents (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  title text not null,
  description text default '',
  category text not null,
  tags jsonb not null default '[]'::jsonb,
  file_name text not null,
  file_path text not null,
  mime_type text not null default 'application/pdf',
  file_size bigint not null default 0,
  is_bookmarked boolean not null default false,
  is_completed boolean not null default false,
  in_revision_list boolean not null default false,
  last_viewed_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.favorite_collections (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  color text not null default '#8B5CF6',
  created_at timestamptz default now()
);

create table if not exists public.collection_documents (
  collection_id uuid not null references public.favorite_collections(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  primary key (collection_id, document_id)
);

create table if not exists public.exams (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  exam_date date not null,
  exam_type text not null default 'Midterm',
  created_at timestamptz default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.units enable row level security;
alter table public.documents enable row level security;
alter table public.favorite_collections enable row level security;
alter table public.collection_documents enable row level security;
alter table public.exams enable row level security;

-- Policies: Users can only access their own records
create policy "Users own profile" on public.profiles for all using (auth.uid() = id);
create policy "Users own subjects" on public.subjects for all using (auth.uid() = user_id);
create policy "Users own units" on public.units for all using (auth.uid() = user_id);
create policy "Users own documents" on public.documents for all using (auth.uid() = user_id);
create policy "Users own collections" on public.favorite_collections for all using (auth.uid() = user_id);
create policy "Users own collection items" on public.collection_documents for all
  using (exists (select 1 from public.favorite_collections c where c.id = collection_id and c.user_id = auth.uid()));
create policy "Users own exams" on public.exams for all using (auth.uid() = user_id);
