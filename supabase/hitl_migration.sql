-- ============================================================================
-- HITL 어드바이징 3개 확장 테이블 마이그레이션 (기존 12테이블 유지 + 3테이블 추가)
-- 보고서 설계 원리 T3-P03~T3-P06 (UI04·UI05·UI06·UI08) 지원
-- ============================================================================

create table if not exists public.faculty_reviews (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  proposal_id uuid references public.student_ai_recommendations(id) on delete set null,
  reviewer_name text not null default '담당 지도교수',
  decision_type text not null check (decision_type in ('adopted', 'modified', 'rejected', 'deferred', 'manual')),
  rationale text not null default '',
  shared_summary text not null default '',
  is_shared_with_student boolean not null default false,
  bound_snapshot_rev text not null default '',
  validity text not null default 'valid' check (validity in ('valid', 'stale')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_faculty_reviews_student on public.faculty_reviews (student_no, created_at desc);

create table if not exists public.student_follow_ups (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  review_id uuid references public.faculty_reviews(id) on delete set null,
  counseling_id uuid references public.student_counseling_records(id) on delete set null,
  task_title text not null,
  due_date date,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'done')),
  owner_role text not null default 'student' check (owner_role in ('student', 'faculty', 'joint')),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_follow_ups_student on public.student_follow_ups (student_no, created_at desc);

create table if not exists public.student_reflections (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  linked_event_type text not null default 'consultation',
  linked_event_id text,
  content text not null,
  share_faculty boolean not null default false,
  allow_ai boolean not null default false,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reflections_student on public.student_reflections (student_no, created_at desc);

do $$
declare
  tbl text;
begin
  foreach tbl in array array['faculty_reviews', 'student_follow_ups', 'student_reflections'] loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists "prototype_all_%I" on public.%I;', tbl, tbl);
    execute format(
      'create policy "prototype_all_%I" on public.%I for all to anon, authenticated using (true) with check (true);',
      tbl, tbl
    );
    execute format('grant select, insert, update, delete on table public.%I to anon, authenticated;', tbl);
  end loop;
end $$;

grant usage on schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
