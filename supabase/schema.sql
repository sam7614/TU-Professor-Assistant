-- ============================================================================
-- TU 학습설계 AI 어시스턴트 — 통합 Supabase 데이터베이스 스키마 (학생·교수자 공통)
-- 0차 마스터: 동명대학교 학사 편제 (학과 · 교과목 · 모듈 · 모듈-교과목 매핑)
-- 1차 데이터: 학교 학사 시스템(SIS) 연동 학생 학적 · 수강이수 · 모듈현황 (Read-Only 원장 사본)
-- 2차 데이터: 학생 직접 입력 (프로필 · 모듈설계 · 카트 · AI추천 · 상담 · 선택적 성찰)
-- 3차 HITL : 교수자 검토 판단(채택/수정/기각/보류/수동) · 합의 후속 과제(Follow-up)
-- ============================================================================

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- [0차 마스터] 학과 · 교과목 · 모듈 · 모듈-교과목 매핑
create table if not exists public.academic_departments (
  dept_code text primary key,
  department_name text not null unique,
  college text not null,
  dept_type text not null default 'major_dept' check (dept_type in ('major_dept', 'general_college', 'extra_center')),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_courses (
  course_code text primary key,
  course_name text not null,
  dept_code text not null references public.academic_departments(dept_code) on update cascade,
  department_name text not null,
  category text not null check (category in ('major', 'general', 'extra')),
  sub_category text not null default '',
  credits integer not null default 3 check (credits >= 0),
  target_year smallint not null default 1 check (target_year between 1 and 4),
  target_semester smallint not null default 1 check (target_semester in (1, 2)),
  primary_module_name text not null default '-',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_modules (
  module_id text primary key,
  dept_code text not null references public.academic_departments(dept_code) on update cascade,
  department_name text not null,
  module_name text not null,
  module_type text not null default '전공심화',
  total_credits integer not null default 12,
  description text not null default '',
  tags jsonb not null default '[]'::jsonb,
  industry_trend text not null default '',
  hiring_plan text not null default '',
  color_class text not null default 'bg-blue-100 text-blue-800',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (department_name, module_name)
);

create table if not exists public.academic_module_courses (
  id uuid primary key default gen_random_uuid(),
  module_id text not null references public.academic_modules(module_id) on delete cascade,
  course_code text not null references public.academic_courses(course_code) on delete cascade,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  unique (module_id, course_code)
);

-- [1차 학사 원장 사본] 학생 학적 · 수강이수 · 모듈 진행
create table if not exists public.students (
  student_no text primary key,
  name text not null,
  department text not null references public.academic_departments(department_name) on update cascade,
  college text not null default '동명대학교',
  grade smallint not null check (grade between 1 and 4),
  admission_year smallint not null,
  enrollment_status text not null default '재학',
  target_credits integer not null default 120,
  completed_credits integer not null default 0,
  taking_credits integer not null default 0,
  gpa numeric(3, 2) not null default 0.00,
  data_source text not null default 'sis_mock' check (data_source in ('sis_mock', 'sis_live')),
  sis_synced_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  semester text not null,
  course_code text not null references public.academic_courses(course_code) on update cascade,
  course_name text not null,
  category text not null check (category in ('major', 'general', 'extra')),
  sub_category text not null default '',
  credits integer not null default 3,
  module_name text not null default '-',
  status text not null check (status in ('completed', 'taking', 'planned')),
  grade_letter text,
  grade_point numeric(3, 2),
  data_source text not null default 'sis_mock' check (data_source in ('sis_mock', 'sis_live')),
  created_at timestamptz not null default now(),
  unique (student_no, semester, course_code)
);

create table if not exists public.student_module_progress (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  module_name text not null,
  department text not null,
  module_type text not null default '전공심화',
  status text not null check (status in ('completed', 'in_progress', 'recommended')),
  completed_semester text,
  subjects jsonb not null default '[]'::jsonb,
  data_source text not null default 'sis_mock' check (data_source in ('sis_mock', 'sis_live')),
  created_at timestamptz not null default now(),
  unique (student_no, module_name)
);

-- [2차 학생 입력] 프로필 · 설계안 · 카트 · AI 제안 · 상담
create table if not exists public.student_profiles (
  student_no text primary key references public.students(student_no) on delete cascade,
  major text not null,
  interests text not null default '',
  aptitude text not null default '',
  career_goal text not null default '',
  memo text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.student_curriculum_plans (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  plan_name text not null,
  degree_type text not null check (degree_type in ('self_module', 'double', 'minor', 'self_major')),
  tracks jsonb not null default '[]'::jsonb,
  total_credits integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_module_cart (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  category text not null check (category in ('saved', 'self_module', 'double', 'minor', 'self_major')),
  title text not null,
  credits integer not null default 0,
  description text not null default '',
  subjects jsonb not null default '[]'::jsonb,
  application_status text not null default 'saved' check (application_status in ('saved', 'applied')),
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_no, category, title)
);

create table if not exists public.student_ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  profile_snapshot jsonb not null,
  recommendations jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.student_counseling_records (
  id uuid primary key default gen_random_uuid(),
  student_no text not null references public.students(student_no) on delete cascade,
  title text not null,
  content text not null,
  status text not null default '접수' check (status in ('접수', '진행중', '완료')),
  requested_date date not null default current_date,
  data_source text not null default 'student' check (data_source in ('sis_mock', 'sis_live', 'student')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- [3차 HITL 어드바이징 확장 — 보고서 6대 설계 원리 T3-P03~T3-P06 반영]
-- ============================================================================

-- 3-1. 교수자 검토 판단 (AI 원제안과 분리 저장 · 채택/수정/기각/보류/수동검토 · stale 추적)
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

drop trigger if exists trg_faculty_reviews_updated_at on public.faculty_reviews;
create trigger trg_faculty_reviews_updated_at
before update on public.faculty_reviews
for each row execute function public.set_updated_at();

-- 3-2. 상담 합의 후속 과제 (Follow-up 체크리스트 및 이행 점검)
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

drop trigger if exists trg_student_follow_ups_updated_at on public.student_follow_ups;
create trigger trg_student_follow_ups_updated_at
before update on public.student_follow_ups
for each row execute function public.set_updated_at();

-- 3-3. 학생 선택적 성찰 (기본 비공개 · 교수 공유 × AI 입력 허용 독립 통제 · 회수 시점 추적)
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

drop trigger if exists trg_student_reflections_updated_at on public.student_reflections;
create trigger trg_student_reflections_updated_at
before update on public.student_reflections
for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS) & Table Privileges
-- 프로토타입 단계에서는 학과 선택 기반 시연 모드로 anon/authenticated 접근을 허용하며,
-- 실운영 전환 시 대학 SSO/Supabase Auth 기반 auth.jwt()->>'department' 및
-- student_reflections의 share_faculty=true 조건부 RLS 정책으로 교체합니다.
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'academic_departments',
    'academic_courses',
    'academic_modules',
    'academic_module_courses',
    'students',
    'student_enrollments',
    'student_module_progress',
    'student_profiles',
    'student_curriculum_plans',
    'student_module_cart',
    'student_ai_recommendations',
    'student_counseling_records',
    'faculty_reviews',
    'student_follow_ups',
    'student_reflections'
  ] loop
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
