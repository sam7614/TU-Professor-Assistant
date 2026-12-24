import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAcademicSnapshotFromRows } from '../server/supabase-source.ts';
import api from '../api/students.ts';

test('buildAcademicSnapshotFromRows maps Supabase 0차/1차/2차 tables into professor Student and Catalog models', () => {
  const snapshot = buildAcademicSnapshotFromRows({
    departments: [
      {
        dept_code: '11',
        department_name: '응급구조학과',
        college: '보건복지교육대학',
        dept_type: 'major_dept',
        description: '응급구조 전문 인력 양성',
      },
    ],
    courses: [
      {
        course_code: 'EMT103',
        course_name: '해부학',
        dept_code: '11',
        department_name: '응급구조학과',
        category: 'major',
        sub_category: '전공필수',
        credits: 3,
        target_year: 1,
        target_semester: 1,
        primary_module_name: '기초의학 모듈',
        is_active: true,
      },
      {
        course_code: 'EMT104',
        course_name: '생리학',
        dept_code: '11',
        department_name: '응급구조학과',
        category: 'major',
        sub_category: '전공필수',
        credits: 3,
        target_year: 1,
        target_semester: 1,
        primary_module_name: '기초의학 모듈',
        is_active: true,
      },
    ],
    modules: [
      {
        module_id: 'MOD-EMT-01',
        dept_code: '11',
        department_name: '응급구조학과',
        module_name: '기초의학 모듈',
        module_type: '전공심화',
        total_credits: 15,
        description: '기초의학 핵심 역량',
        tags: ['기초의학', '1급응급구조사'],
        industry_trend: '응급의료 수요 확대',
        hiring_plan: '소방공무원 및 대학병원',
        color_class: 'bg-red-100 text-red-800',
      },
    ],
    moduleCourses: [
      { module_id: 'MOD-EMT-01', course_code: 'EMT103', sort_order: 1 },
      { module_id: 'MOD-EMT-01', course_code: 'EMT104', sort_order: 2 },
    ],
    students: [
      {
        student_no: '202411001',
        name: '김동명',
        department: '응급구조학과',
        college: '보건복지교육대학',
        grade: 3,
        admission_year: 2024,
        enrollment_status: '재학',
        target_credits: 120,
        completed_credits: 72,
        taking_credits: 18,
        gpa: 3.92,
        data_source: 'sis_mock',
        sis_synced_at: '2026-04-01T09:00:00.000Z',
      },
    ],
    enrollments: [
      {
        id: 'enr-1',
        student_no: '202411001',
        semester: '2024-1',
        course_code: 'EMT103',
        course_name: '해부학',
        category: 'major',
        sub_category: '전공필수',
        credits: 3,
        module_name: '기초의학 모듈',
        status: 'completed',
        grade_letter: 'A+',
        grade_point: 4.5,
        data_source: 'sis_mock',
      },
      {
        id: 'enr-2',
        student_no: '202411001',
        semester: '2026-1',
        course_code: 'EMT104',
        course_name: '생리학',
        category: 'major',
        sub_category: '전공필수',
        credits: 3,
        module_name: '기초의학 모듈',
        status: 'taking',
        grade_letter: null,
        grade_point: null,
        data_source: 'sis_mock',
      },
    ],
    moduleProgress: [
      {
        id: 'mp-1',
        student_no: '202411001',
        module_name: '기초의학 모듈',
        department: '응급구조학과',
        module_type: '전공심화',
        status: 'in_progress',
        completed_semester: null,
        subjects: [
          { name: '해부학', status: 'completed' },
          { name: '생리학', status: 'taking' },
        ],
        data_source: 'sis_mock',
      },
    ],
    profiles: [
      {
        student_no: '202411001',
        major: '응급구조학과',
        interests: '재난 응급 대응',
        aptitude: '신속한 판단력',
        career_goal: '소방공무원 구급대원',
        memo: '국가시험 준비 중',
      },
    ],
    curriculumPlans: [
      {
        id: 'plan-1',
        student_no: '202411001',
        plan_name: '중증응급 트랙 설계안',
        degree_type: 'self_module',
        tracks: [{ id: 1, title: '기초의학', subjects: [{ name: '해부학', credit: 3 }] }],
        total_credits: 15,
      },
    ],
    moduleCart: [
      {
        id: 'cart-1',
        student_no: '202411001',
        category: 'self_module',
        title: '기초의학 모듈',
        credits: 15,
        description: '기초의학 역량 강화',
        subjects: ['해부학', '생리학'],
        application_status: 'applied',
      },
    ],
    counselingRecords: [
      {
        id: 'c-1',
        student_no: '202411001',
        title: '국가시험 이수 요건 상담',
        content: '실습 학점 확인 요청드립니다.',
        status: '접수',
        requested_date: '2026-04-10',
        data_source: 'student',
      },
    ],
  });

  assert.equal(snapshot.students.length, 1);
  assert.equal(snapshot.catalog.departments.length, 1);
  assert.equal(snapshot.catalog.courses.length, 2);
  assert.equal(snapshot.catalog.modules.length, 1);
  assert.deepEqual(snapshot.catalog.modules[0].courseNames, ['해부학', '생리학']);

  const student = snapshot.students[0];
  assert.equal(student.studentId, '202411001');
  assert.equal(student.name, '김동명');
  assert.equal(student.module, '기초의학 모듈');
  assert.equal(student.moduleId, 'MOD-EMT-01');
  assert.equal(student.progress, 68);
  assert.equal(student.gpa, 3.92);
  assert.equal(student.gradedCredits, 3);
  assert.equal(student.creditsEarned, 72);
  assert.equal(student.takingCredits, 18);
  assert.equal(student.careerGoal, '소방공무원 구급대원');
  assert.equal(student.status, 'Request');
  assert.equal(student.lastConsultation, '2026-04-10');
  assert.equal(student.enrollments?.length, 2);
  assert.equal(student.curriculumPlans?.length, 1);
  assert.equal(student.cartItems?.length, 1);
  assert.equal(student.counselingRecords?.length, 1);
});

test('/api/students enforces GET-only, no-store cache headers, and reports unconfigured server env cleanly', async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevViteUrl = process.env.VITE_SUPABASE_URL;
  const prevKey = process.env.SUPABASE_ANON_KEY;
  const prevViteKey = process.env.VITE_SUPABASE_ANON_KEY;
  const prevSvc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const post = await api.fetch(new Request('http://localhost/api/students', { method: 'POST' }));
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('Allow'), 'GET');

    const get = await api.fetch(new Request('http://localhost/api/students', { method: 'GET' }));
    assert.equal(get.status, 503);
    assert(get.headers.get('Cache-Control')?.includes('no-store'));
    const body = await get.json();
    assert.equal(body.configured, false);
  } finally {
    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
    if (prevViteUrl !== undefined) process.env.VITE_SUPABASE_URL = prevViteUrl;
    if (prevKey !== undefined) process.env.SUPABASE_ANON_KEY = prevKey;
    if (prevViteKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevViteKey;
    if (prevSvc !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevSvc;
  }
});
