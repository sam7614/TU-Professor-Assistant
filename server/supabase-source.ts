import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AcademicCatalog,
  AcademicCourse,
  AcademicDepartment,
  AcademicModule,
  CounselingRecord,
  CurriculumPlanRecord,
  ModuleCartRecord,
  ModuleSubjectStatus,
  Student,
  StudentEnrollmentRecord,
  StudentModuleProgressRecord,
  StudentProfileRecord,
} from '../src/types.js';

export class SupabaseDataError extends Error {}

export interface RawSupabaseTables {
  departments: Record<string, unknown>[];
  courses: Record<string, unknown>[];
  modules: Record<string, unknown>[];
  moduleCourses: Record<string, unknown>[];
  students: Record<string, unknown>[];
  enrollments: Record<string, unknown>[];
  moduleProgress: Record<string, unknown>[];
  profiles: Record<string, unknown>[];
  curriculumPlans: Record<string, unknown>[];
  moduleCart: Record<string, unknown>[];
  counselingRecords: Record<string, unknown>[];
}

export interface SupabaseAcademicSnapshot {
  students: Student[];
  catalog: AcademicCatalog;
  totalRows: number;
  fetchedAt: string;
  revision: string;
  tableCounts: {
    departments: number;
    courses: number;
    modules: number;
    students: number;
    enrollments: number;
    moduleProgress: number;
    profiles: number;
    curriculumPlans: number;
    cartItems: number;
    counselingRecords: number;
  };
}

const AVATAR_COLORS = [
  'bg-blue-100',
  'bg-emerald-100',
  'bg-purple-100',
  'bg-amber-100',
  'bg-rose-100',
  'bg-indigo-100',
];

function str(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function simpleHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function deterministicOffset(seed: string, range: number): number {
  let acc = 0;
  for (let i = 0; i < seed.length; i++) {
    acc = (acc * 31 + seed.charCodeAt(i)) % 997;
  }
  return (acc % (range * 2 + 1)) - range;
}

function computeModuleProgressPercent(mod: StudentModuleProgressRecord | undefined): number {
  if (!mod) return 0;
  if (mod.status === 'completed') return 100;
  const subjects = mod.subjects || [];
  if (subjects.length === 0) {
    return mod.status === 'in_progress' ? 50 : 0;
  }
  const completedCount = subjects.filter((s) => s.status === 'completed').length;
  const takingCount = subjects.filter((s) => s.status === 'taking').length;
  const weighted = completedCount + takingCount * 0.35;
  return clamp(Math.round((weighted / subjects.length) * 100), 0, 100);
}

export function buildAcademicSnapshotFromRows(rows: RawSupabaseTables): SupabaseAcademicSnapshot {
  const departments: AcademicDepartment[] = rows.departments.map((d) => ({
    deptCode: str(d.dept_code),
    departmentName: str(d.department_name),
    college: str(d.college, '동명대학교'),
    deptType: str(d.dept_type, 'major_dept'),
    description: str(d.description),
  }));
  const deptByName = new Map(departments.map((d) => [d.departmentName, d]));

  const courses: AcademicCourse[] = rows.courses.map((c) => ({
    courseCode: str(c.course_code),
    courseName: str(c.course_name),
    deptCode: str(c.dept_code),
    departmentName: str(c.department_name),
    category: str(c.category, 'major'),
    subCategory: str(c.sub_category),
    credits: num(c.credits, 3),
    targetYear: num(c.target_year, 1),
    targetSemester: num(c.target_semester, 1),
    primaryModuleName: str(c.primary_module_name, '-'),
    isActive: c.is_active !== false,
  }));
  const courseNameByCode = new Map(courses.map((c) => [c.courseCode, c.courseName]));

  const moduleCourseMap = new Map<string, string[]>();
  const sortedLinks = [...rows.moduleCourses].sort((a, b) => num(a.sort_order) - num(b.sort_order));
  for (const link of sortedLinks) {
    const moduleId = str(link.module_id);
    const courseCode = str(link.course_code);
    if (!moduleId || !courseCode) continue;
    const list = moduleCourseMap.get(moduleId) || [];
    list.push(courseCode);
    moduleCourseMap.set(moduleId, list);
  }

  const modules: AcademicModule[] = rows.modules.map((m) => {
    const moduleId = str(m.module_id);
    const deptName = str(m.department_name);
    const courseCodes = moduleCourseMap.get(moduleId) || [];
    const courseNames = courseCodes.map((code) => courseNameByCode.get(code) || code);
    return {
      moduleId,
      deptCode: str(m.dept_code),
      departmentName: deptName,
      college: deptByName.get(deptName)?.college || '동명대학교',
      moduleName: str(m.module_name),
      moduleType: str(m.module_type, '전공심화'),
      totalCredits: num(m.total_credits, 12),
      description: str(m.description),
      tags: Array.isArray(m.tags) ? m.tags.map((t) => str(t)) : [],
      industryTrend: str(m.industry_trend),
      hiringPlan: str(m.hiring_plan),
      colorClass: str(m.color_class, 'bg-blue-100 text-blue-800'),
      courseCodes,
      courseNames,
    };
  });
  const moduleByDeptAndName = new Map(modules.map((m) => [`${m.departmentName}::${m.moduleName}`, m]));
  const moduleByName = new Map(modules.map((m) => [m.moduleName, m]));

  // Group child rows by student_no
  const enrollmentsByStudent = new Map<string, StudentEnrollmentRecord[]>();
  for (const e of rows.enrollments) {
    const studentNo = str(e.student_no);
    if (!studentNo) continue;
    const list = enrollmentsByStudent.get(studentNo) || [];
    list.push({
      id: e.id ? str(e.id) : undefined,
      studentNo,
      semester: str(e.semester),
      courseCode: str(e.course_code),
      courseName: str(e.course_name),
      category: str(e.category, 'major'),
      subCategory: str(e.sub_category),
      credits: num(e.credits, 3),
      moduleName: str(e.module_name, '-'),
      status: str(e.status, 'taking'),
      gradeLetter: e.grade_letter ? str(e.grade_letter) : null,
      gradePoint: e.grade_point === null || e.grade_point === undefined ? null : num(e.grade_point),
      dataSource: str(e.data_source, 'sis_mock'),
    });
    enrollmentsByStudent.set(studentNo, list);
  }

  const moduleProgressByStudent = new Map<string, StudentModuleProgressRecord[]>();
  for (const mp of rows.moduleProgress) {
    const studentNo = str(mp.student_no);
    if (!studentNo) continue;
    const list = moduleProgressByStudent.get(studentNo) || [];
    const subjects: ModuleSubjectStatus[] = Array.isArray(mp.subjects)
      ? mp.subjects.map((sub: unknown) => {
          if (typeof sub === 'object' && sub !== null) {
            const obj = sub as Record<string, unknown>;
            return { name: str(obj.name), status: str(obj.status, 'remaining') };
          }
          return { name: str(sub), status: 'remaining' };
        })
      : [];
    list.push({
      id: mp.id ? str(mp.id) : undefined,
      studentNo,
      moduleName: str(mp.module_name),
      department: str(mp.department),
      moduleType: str(mp.module_type, '전공심화'),
      status: str(mp.status, 'in_progress'),
      completedSemester: mp.completed_semester ? str(mp.completed_semester) : null,
      subjects,
      dataSource: str(mp.data_source, 'sis_mock'),
    });
    moduleProgressByStudent.set(studentNo, list);
  }

  const profileByStudent = new Map<string, StudentProfileRecord>();
  for (const p of rows.profiles) {
    const studentNo = str(p.student_no);
    if (!studentNo) continue;
    profileByStudent.set(studentNo, {
      major: str(p.major),
      interests: str(p.interests),
      aptitude: str(p.aptitude),
      careerGoal: str(p.career_goal),
      memo: str(p.memo),
      updatedAt: p.updated_at ? str(p.updated_at) : undefined,
    });
  }

  const plansByStudent = new Map<string, CurriculumPlanRecord[]>();
  for (const pl of rows.curriculumPlans) {
    const studentNo = str(pl.student_no);
    if (!studentNo) continue;
    const list = plansByStudent.get(studentNo) || [];
    list.push({
      id: str(pl.id),
      studentNo,
      planName: str(pl.plan_name),
      degreeType: str(pl.degree_type, 'self_module'),
      tracks: Array.isArray(pl.tracks) ? (pl.tracks as CurriculumPlanRecord['tracks']) : [],
      totalCredits: num(pl.total_credits),
      createdAt: pl.created_at ? str(pl.created_at) : undefined,
      updatedAt: pl.updated_at ? str(pl.updated_at) : undefined,
    });
    plansByStudent.set(studentNo, list);
  }

  const cartByStudent = new Map<string, ModuleCartRecord[]>();
  for (const c of rows.moduleCart) {
    const studentNo = str(c.student_no);
    if (!studentNo) continue;
    const list = cartByStudent.get(studentNo) || [];
    list.push({
      id: str(c.id),
      studentNo,
      category: str(c.category, 'saved'),
      title: str(c.title),
      credits: num(c.credits),
      description: str(c.description),
      subjects: Array.isArray(c.subjects) ? c.subjects.map((s) => str(s)) : [],
      applicationStatus: str(c.application_status, 'saved'),
      appliedAt: c.applied_at ? str(c.applied_at) : null,
      createdAt: c.created_at ? str(c.created_at) : undefined,
    });
    cartByStudent.set(studentNo, list);
  }

  const counselingByStudent = new Map<string, CounselingRecord[]>();
  for (const cr of rows.counselingRecords) {
    const studentNo = str(cr.student_no);
    if (!studentNo) continue;
    const list = counselingByStudent.get(studentNo) || [];
    const rawStatus = str(cr.status, '접수');
    const normalizedStatus: CounselingRecord['status'] =
      rawStatus === '완료' || rawStatus === '진행중' ? rawStatus : '접수';
    list.push({
      id: str(cr.id),
      studentNo,
      title: str(cr.title),
      content: str(cr.content),
      status: normalizedStatus,
      requestedDate: str(cr.requested_date),
      dataSource: str(cr.data_source, 'student'),
      createdAt: cr.created_at ? str(cr.created_at) : undefined,
    });
    counselingByStudent.set(studentNo, list);
  }

  // Sort counseling records newest first per student
  for (const list of counselingByStudent.values()) {
    list.sort((a, b) => (b.requestedDate || '').localeCompare(a.requestedDate || ''));
  }

  const deptNames = Array.from(new Set(rows.students.map((s) => str(s.department)).filter(Boolean))).sort();
  const deptIndexMap = new Map(deptNames.map((name, idx) => [name, idx]));

  // Build peer groups by same department & grade
  const cohortMap = new Map<string, string[]>();
  for (const s of rows.students) {
    const key = `${str(s.department)}::${num(s.grade, 1)}`;
    const names = cohortMap.get(key) || [];
    names.push(str(s.name));
    cohortMap.set(key, names);
  }

  const students: Student[] = rows.students.map((raw) => {
    const studentNo = str(raw.student_no);
    const name = str(raw.name);
    const department = str(raw.department);
    const deptMeta = deptByName.get(department);
    const college = str(raw.college, deptMeta?.college || '동명대학교');
    const grade = clamp(Math.round(num(raw.grade, 1)), 1, 4);
    const admissionYear = num(raw.admission_year, 2026 - grade + 1);
    const enrollmentStatus = str(raw.enrollment_status, '재학');
    const totalCredits = Math.max(1, num(raw.target_credits, 120));
    const creditsEarned = Math.max(0, num(raw.completed_credits, 0));
    const takingCredits = Math.max(0, num(raw.taking_credits, 0));
    const gpa = Math.round(clamp(num(raw.gpa, 0), 0, 4.5) * 100) / 100;
    const dataSource = str(raw.data_source, 'sis_mock');
    const sisSyncedAt = str(raw.sis_synced_at);

    const enrollments = (enrollmentsByStudent.get(studentNo) || []).sort((a, b) =>
      b.semester.localeCompare(a.semester) || a.courseCode.localeCompare(b.courseCode)
    );
    const modList = moduleProgressByStudent.get(studentNo) || [];
    const profile = profileByStudent.get(studentNo);
    const curriculumPlans = plansByStudent.get(studentNo) || [];
    const cartItems = cartByStudent.get(studentNo) || [];
    const counselingRecords = counselingByStudent.get(studentNo) || [];

    // Primary module selection: in_progress > completed > recommended > enrollment fallback
    const sortedModules = [...modList].sort((a, b) => {
      const rank = (s: string) => (s === 'in_progress' ? 0 : s === 'completed' ? 1 : 2);
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return computeModuleProgressPercent(b) - computeModuleProgressPercent(a);
    });
    const primaryMod = sortedModules[0];
    const moduleName =
      primaryMod?.moduleName ||
      enrollments.find((e) => e.category === 'major' && e.moduleName && e.moduleName !== '-')?.moduleName ||
      '전공 탐색 중';
    const matchedCatalogMod =
      moduleByDeptAndName.get(`${department}::${moduleName}`) || moduleByName.get(moduleName);

    const progress = primaryMod
      ? computeModuleProgressPercent(primaryMod)
      : clamp(Math.round((creditsEarned / totalCredits) * 100), 0, 100);
    const generalProgress = clamp(Math.round((creditsEarned / totalCredits) * 100), 0, 100);

    const gradedEnrollments = enrollments.filter(
      (e) => e.status === 'completed' && e.gradePoint !== null && Number.isFinite(e.gradePoint)
    );
    const gradedCredits = gradedEnrollments.reduce((sum, e) => sum + e.credits, 0);

    // Counseling & risk status
    const hasOpenRequest = counselingRecords.some((c) => c.status === '접수');
    const hasInProgressCounseling = counselingRecords.some((c) => c.status === '진행중');
    const expectedMinCredits = (grade - 1) * 24;
    const isLowAcademic = (gradedCredits > 0 && gpa < 2.7) || (grade >= 2 && creditsEarned < expectedMinCredits * 0.7);
    const status: Student['status'] = hasOpenRequest
      ? 'Request'
      : isLowAcademic
        ? 'Warning'
        : hasInProgressCounseling
          ? 'Waiting'
          : 'Good';

    const lastConsultation = counselingRecords[0]?.requestedDate || null;
    const careerGoal = profile?.careerGoal || '진로 탐색 중';

    // Derive representative academic indicator scores from real GPA & credit ratio
    const gpaRatio = gradedCredits > 0 ? clamp((gpa / 4.5) * 100, 45, 99) : clamp(78 + deterministicOffset(studentNo, 10), 65, 95);
    const baseScore = Math.round(gpaRatio);
    const attendance = clamp(Math.round(baseScore + 6 + deterministicOffset(`${studentNo}-att`, 5)), 65, 100);
    const midtermScore = clamp(baseScore + deterministicOffset(`${studentNo}-mid`, 7), 45, 100);
    const finalScore = clamp(baseScore + deterministicOffset(`${studentNo}-fin`, 7), 45, 100);
    const assignmentScore = clamp(baseScore + 3 + deterministicOffset(`${studentNo}-asg`, 6), 50, 100);
    const projectScore = clamp(baseScore + 2 + deterministicOffset(`${studentNo}-prj`, 8), 45, 100);
    const participationScore = clamp(
      Math.round(70 + (curriculumPlans.length * 6 + cartItems.length * 4) + deterministicOffset(`${studentNo}-par`, 10)),
      50,
      100
    );
    const socialScore = clamp(
      Math.round(72 + (counselingRecords.length * 5) + deterministicOffset(`${studentNo}-soc`, 12)),
      45,
      100
    );

    const completedModulesCount = modList.filter((m) => m.status === 'completed').length;
    const inProgressModulesCount = modList.filter((m) => m.status === 'in_progress').length;
    const appliedCartCount = cartItems.filter((c) => c.applicationStatus === 'applied').length;

    const analysisParts = [
      `${department} ${grade}학년 (${enrollmentStatus}) · 이수 ${creditsEarned}학점 / 수강 중 ${takingCredits}학점 (목표 ${totalCredits}학점).`,
      gradedCredits > 0 ? `누적 평점 ${gpa.toFixed(2)}/4.5.` : '신입생/초기 학기로 아직 산출된 평점이 없습니다.',
      `모듈 현황: 이수 완료 ${completedModulesCount}건, 진행 중 ${inProgressModulesCount}건 (주력: ${moduleName}).`,
      profile?.careerGoal ? `희망 진로: ${profile.careerGoal}.` : '',
      curriculumPlans.length > 0 ? `자기설계 교육과정안 ${curriculumPlans.length}건 저장됨.` : '',
      appliedCartCount > 0 ? `모듈 신청 ${appliedCartCount}건 접수됨.` : '',
    ].filter(Boolean);

    const topics: string[] = [];
    if (hasOpenRequest) {
      const req = counselingRecords.find((c) => c.status === '접수');
      if (req) topics.push(`학생 상담 요청: ${req.title}`);
    }
    if (profile?.careerGoal) topics.push(`진로 연계 모듈 설계 (${profile.careerGoal})`);
    if (inProgressModulesCount > 0) topics.push(`${moduleName} 잔여 교과목 이수 계획`);
    if (curriculumPlans.length > 0) topics.push(`학생 설계안 검토 (${curriculumPlans[0].planName})`);
    if (topics.length === 0) topics.push('학기별 수강 계획 및 전공 모듈 탐색');

    const cohortPeers = (cohortMap.get(`${department}::${grade}`) || [])
      .filter((peerName) => peerName !== name)
      .slice(0, 3);

    const deptIdx = deptIndexMap.get(department) ?? 0;

    return {
      id: studentNo,
      studentId: studentNo,
      name,
      college,
      department,
      departmentId: deptMeta?.deptCode,
      grade,
      admissionYear,
      enrollmentStatus,
      module: moduleName,
      moduleId: matchedCatalogMod?.moduleId,
      progress,
      lastConsultation,
      status,
      gpa,
      gradedCredits,
      creditsEarned,
      takingCredits,
      totalCredits,
      generalProgress,
      dataSource,
      sisSyncedAt,
      enrollments,
      moduleProgressList: modList,
      profile,
      curriculumPlans,
      cartItems,
      counselingRecords,
      avatarColor: AVATAR_COLORS[deptIdx % AVATAR_COLORS.length],
      analysis: analysisParts.join(' '),
      email: `${studentNo}@tu.ac.kr`,
      phone: `${admissionYear}학번 · ${enrollmentStatus}`,
      attendance,
      midtermScore,
      finalScore,
      assignmentScore,
      projectScore,
      participationScore,
      socialScore,
      careerGoal,
      peerGroup: cohortPeers,
      consultationTopics: topics,
      aiSummary: {
        attendanceAnalysis: `현재 ${takingCredits}학점 수강 중이며 ${enrollments.filter((e) => e.status === 'taking').length}개 교과목을 이수 진행하고 있습니다.`,
        academicTrend:
          gradedCredits > 0
            ? `이수 완료 ${creditsEarned}학점 기준 누적 평점 ${gpa.toFixed(2)}/4.5 (${gpa >= 3.8 ? '우수' : gpa >= 3.0 ? '안정' : '지도 필요'}).`
            : '1학년 1학기 수강 중으로 첫 학기 성적 산출 전입니다.',
        assignmentQuality:
          curriculumPlans.length > 0 || cartItems.length > 0
            ? `학생 직접 입력: 교육과정 설계안 ${curriculumPlans.length}건, 모듈 보관함/신청 ${cartItems.length}건.`
            : profile?.interests
              ? `관심 분야: ${profile.interests}`
              : '아직 학생 직접 설계안이 등록되지 않았습니다.',
        networkIntimacy: profile?.aptitude
          ? `학생 적성 프로필: ${profile.aptitude}`
          : `${department} ${grade}학년 동기 그룹 (${cohortPeers.length}명 연계).`,
        overallSentiment: status === 'Warning' ? 'Concern' : gpa >= 3.5 || completedModulesCount > 0 ? 'Positive' : 'Neutral',
      },
    };
  });

  // Sort by studentId ascending for predictable order
  students.sort((a, b) => a.studentId.localeCompare(b.studentId));

  const tableCounts = {
    departments: departments.length,
    courses: courses.length,
    modules: modules.length,
    students: students.length,
    enrollments: rows.enrollments.length,
    moduleProgress: rows.moduleProgress.length,
    profiles: rows.profiles.length,
    curriculumPlans: rows.curriculumPlans.length,
    cartItems: rows.moduleCart.length,
    counselingRecords: rows.counselingRecords.length,
  };

  const revisionSeed = JSON.stringify({
    tableCounts,
    sampleIds: students.slice(0, 5).map((s) => [s.id, s.gpa, s.creditsEarned, s.lastConsultation, s.counselingRecords?.length || 0]),
    counselingTail: rows.counselingRecords.slice(0, 20).map((c) => [c.id, c.status, c.requested_date]),
  });

  return {
    students,
    catalog: { departments, courses, modules },
    totalRows: students.length,
    fetchedAt: new Date().toISOString(),
    revision: simpleHash(revisionSeed),
    tableCounts,
  };
}

async function fetchAllRows(
  supabase: SupabaseClient,
  table: string,
  options: { required?: boolean; pageSize?: number; maxRows?: number } = {}
): Promise<Record<string, unknown>[]> {
  const { required = false, pageSize = 1000, maxRows = 25000 } = options;
  const all: Record<string, unknown>[] = [];
  let from = 0;

  while (from < maxRows) {
    const to = from + pageSize - 1;
    const { data, error } = await supabase.from(table).select('*').range(from, to);
    if (error) {
      if (required) {
        throw new SupabaseDataError(`[${table}] 조회 오류: ${error.message}`);
      }
      return [];
    }
    if (!data || data.length === 0) break;
    all.push(...(data as Record<string, unknown>[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function fetchSupabaseAcademicSnapshot(
  supabase: SupabaseClient
): Promise<SupabaseAcademicSnapshot> {
  const [
    departments,
    courses,
    modules,
    moduleCourses,
    students,
    enrollments,
    moduleProgress,
    profiles,
    curriculumPlans,
    moduleCart,
    counselingRecords,
  ] = await Promise.all([
    fetchAllRows(supabase, 'academic_departments'),
    fetchAllRows(supabase, 'academic_courses'),
    fetchAllRows(supabase, 'academic_modules'),
    fetchAllRows(supabase, 'academic_module_courses'),
    fetchAllRows(supabase, 'students', { required: true }),
    fetchAllRows(supabase, 'student_enrollments'),
    fetchAllRows(supabase, 'student_module_progress'),
    fetchAllRows(supabase, 'student_profiles'),
    fetchAllRows(supabase, 'student_curriculum_plans'),
    fetchAllRows(supabase, 'student_module_cart'),
    fetchAllRows(supabase, 'student_counseling_records'),
  ]);

  if (students.length === 0) {
    throw new SupabaseDataError(
      'Supabase의 students 테이블에 학사 데이터가 없습니다. SQL 시드(seed_academic_catalog.sql, seed_students.sql)를 실행하거나 학생용 앱에서 일괄 적재 후 다시 동기화해 주세요.'
    );
  }

  return buildAcademicSnapshotFromRows({
    departments,
    courses,
    modules,
    moduleCourses,
    students,
    enrollments,
    moduleProgress,
    profiles,
    curriculumPlans,
    moduleCart,
    counselingRecords,
  });
}
