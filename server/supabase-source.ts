import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AcademicCatalog,
  AcademicCourse,
  AcademicDepartment,
  AcademicModule,
  AiRecommendationRecord,
  CounselingRecord,
  CurriculumPlanRecord,
  FacultyDecisionType,
  FacultyReviewRecord,
  FollowUpRecord,
  FollowUpStatus,
  ModuleCartRecord,
  ModuleSubjectStatus,
  Student,
  StudentEnrollmentRecord,
  StudentModuleProgressRecord,
  StudentProfileRecord,
  StudentReflectionRecord,
  TimelineEvent,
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
  aiRecommendations?: Record<string, unknown>[];
  facultyReviews?: Record<string, unknown>[];
  followUps?: Record<string, unknown>[];
  reflections?: Record<string, unknown>[];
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
    aiRecommendations: number;
    facultyReviews: number;
    followUps: number;
    reflections: number;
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

const DECISION_LABELS: Record<FacultyDecisionType, string> = {
  adopted: '채택',
  modified: '수정',
  rejected: '기각',
  deferred: '보류',
  manual: '수동검토',
};

const FOLLOWUP_LABELS: Record<FollowUpStatus, string> = {
  planned: '예정',
  in_progress: '진행중',
  done: '완료',
};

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
  const rawAiRecs = rows.aiRecommendations || [];
  const rawReviews = rows.facultyReviews || [];
  const rawFollowUps = rows.followUps || [];
  const rawReflections = rows.reflections || [];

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
  for (const list of counselingByStudent.values()) {
    list.sort((a, b) => (b.requestedDate || '').localeCompare(a.requestedDate || ''));
  }

  // Group AI recommendations
  const aiRecsByStudent = new Map<string, AiRecommendationRecord[]>();
  for (const rec of rawAiRecs) {
    const studentNo = str(rec.student_no);
    if (!studentNo) continue;
    const list = aiRecsByStudent.get(studentNo) || [];
    list.push({
      id: str(rec.id),
      studentNo,
      profileSnapshot:
        typeof rec.profile_snapshot === 'object' && rec.profile_snapshot !== null
          ? (rec.profile_snapshot as Record<string, unknown>)
          : {},
      recommendations:
        typeof rec.recommendations === 'object' && rec.recommendations !== null
          ? (rec.recommendations as AiRecommendationRecord['recommendations'])
          : {},
      createdAt: str(rec.created_at),
    });
    aiRecsByStudent.set(studentNo, list);
  }
  for (const list of aiRecsByStudent.values()) {
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  // Group reflections with strict T3-P06 4-combination privacy enforcement
  const reflectionsByStudent = new Map<string, StudentReflectionRecord[]>();
  for (const ref of rawReflections) {
    const studentNo = str(ref.student_no);
    if (!studentNo) continue;
    const shareFaculty = ref.share_faculty === true;
    const allowAi = ref.allow_ai === true;
    const revokedAt = ref.revoked_at ? str(ref.revoked_at) : null;
    const isVisibleToFaculty = shareFaculty && !revokedAt;
    const eligibleForAi = shareFaculty && allowAi && !revokedAt;

    const list = reflectionsByStudent.get(studentNo) || [];
    list.push({
      id: str(ref.id),
      studentNo,
      linkedEventType: str(ref.linked_event_type, 'consultation'),
      linkedEventId: ref.linked_event_id ? str(ref.linked_event_id) : null,
      visibleContent: isVisibleToFaculty ? str(ref.content) : null,
      shareFaculty,
      allowAi,
      eligibleForAi,
      revokedAt,
      createdAt: str(ref.created_at),
    });
    reflectionsByStudent.set(studentNo, list);
  }
  for (const list of reflectionsByStudent.values()) {
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  // Group follow-ups
  const followUpsByStudent = new Map<string, FollowUpRecord[]>();
  for (const fu of rawFollowUps) {
    const studentNo = str(fu.student_no);
    if (!studentNo) continue;
    const rawStatus = str(fu.status, 'planned');
    const status: FollowUpStatus =
      rawStatus === 'done' || rawStatus === 'in_progress' ? rawStatus : 'planned';
    const rawOwner = str(fu.owner_role, 'student');
    const ownerRole: FollowUpRecord['ownerRole'] =
      rawOwner === 'faculty' || rawOwner === 'joint' ? rawOwner : 'student';
    const list = followUpsByStudent.get(studentNo) || [];
    list.push({
      id: str(fu.id),
      studentNo,
      reviewId: fu.review_id ? str(fu.review_id) : null,
      counselingId: fu.counseling_id ? str(fu.counseling_id) : null,
      taskTitle: str(fu.task_title),
      dueDate: fu.due_date ? str(fu.due_date) : null,
      status,
      ownerRole,
      note: str(fu.note),
      createdAt: str(fu.created_at),
    });
    followUpsByStudent.set(studentNo, list);
  }
  for (const list of followUpsByStudent.values()) {
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  // Group raw faculty reviews (validity evaluated per student below against studentSnapshotRev)
  const rawReviewsByStudent = new Map<string, Record<string, unknown>[]>();
  for (const rv of rawReviews) {
    const studentNo = str(rv.student_no);
    if (!studentNo) continue;
    const list = rawReviewsByStudent.get(studentNo) || [];
    list.push(rv);
    rawReviewsByStudent.set(studentNo, list);
  }

  const deptNames = Array.from(new Set(rows.students.map((s) => str(s.department)).filter(Boolean))).sort();
  const deptIndexMap = new Map(deptNames.map((name, idx) => [name, idx]));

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

    const enrollments = (enrollmentsByStudent.get(studentNo) || []).sort(
      (a, b) => b.semester.localeCompare(a.semester) || a.courseCode.localeCompare(b.courseCode)
    );
    const modList = moduleProgressByStudent.get(studentNo) || [];
    const profile = profileByStudent.get(studentNo);
    const curriculumPlans = plansByStudent.get(studentNo) || [];
    const cartItems = cartByStudent.get(studentNo) || [];
    const counselingRecords = counselingByStudent.get(studentNo) || [];
    const aiRecommendations = aiRecsByStudent.get(studentNo) || [];
    const followUps = followUpsByStudent.get(studentNo) || [];
    const reflections = reflectionsByStudent.get(studentNo) || [];

    // Deterministic per-student input revision for stale review detection (T3-P05)
    const studentSnapshotRev = `rev-${simpleHash(
      JSON.stringify({
        creditsEarned,
        takingCredits,
        gpa,
        enrollmentCount: enrollments.length,
        careerGoal: profile?.careerGoal || '',
        planCount: curriculumPlans.length,
      })
    ).slice(0, 8)}`;

    const latestRevokedAt = reflections
      .map((r) => r.revokedAt)
      .filter(Boolean)
      .sort()
      .reverse()[0];

    const facultyReviews: FacultyReviewRecord[] = (rawReviewsByStudent.get(studentNo) || [])
      .map((rv) => {
        const rawDecision = str(rv.decision_type, 'manual');
        const decisionType: FacultyDecisionType =
          rawDecision === 'adopted' ||
          rawDecision === 'modified' ||
          rawDecision === 'rejected' ||
          rawDecision === 'deferred'
            ? rawDecision
            : 'manual';
        const storedValidity: 'valid' | 'stale' =
          str(rv.validity, 'valid') === 'stale' ? 'stale' : 'valid';
        const boundRev = str(rv.bound_snapshot_rev);
        const createdAt = str(rv.created_at);

        let effectiveValidity: 'valid' | 'stale' = storedValidity;
        let staleReason: string | null = storedValidity === 'stale' ? '관리자/시스템 재검토 지정' : null;
        if (boundRev && boundRev !== studentSnapshotRev) {
          effectiveValidity = 'stale';
          staleReason = `검토 당시 입력 기준(${boundRev})과 현재 학사/목표 기준(${studentSnapshotRev})이 변경되었습니다.`;
        } else if (latestRevokedAt && createdAt && latestRevokedAt > createdAt) {
          effectiveValidity = 'stale';
          staleReason = '학생이 성찰 공유/AI 허용을 회수하여 파생 요약의 재검토가 필요합니다.';
        }

        return {
          id: str(rv.id),
          studentNo,
          proposalId: rv.proposal_id ? str(rv.proposal_id) : null,
          reviewerName: str(rv.reviewer_name, '담당 지도교수'),
          decisionType,
          rationale: str(rv.rationale),
          sharedSummary: str(rv.shared_summary),
          isSharedWithStudent: rv.is_shared_with_student === true,
          boundSnapshotRev: boundRev,
          validity: storedValidity,
          effectiveValidity,
          staleReason,
          createdAt,
          updatedAt: rv.updated_at ? str(rv.updated_at) : undefined,
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const hasStaleReview = facultyReviews.some((r) => r.effectiveValidity === 'stale');

    // Primary module selection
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

    const hasOpenRequest = counselingRecords.some((c) => c.status === '접수');
    const hasInProgressCounseling = counselingRecords.some((c) => c.status === '진행중');
    const expectedMinCredits = (grade - 1) * 24;
    const isLowAcademic =
      (gradedCredits > 0 && gpa < 2.7) || (grade >= 2 && creditsEarned < expectedMinCredits * 0.7);
    const status: Student['status'] = hasOpenRequest
      ? 'Request'
      : isLowAcademic
        ? 'Warning'
        : hasInProgressCounseling
          ? 'Waiting'
          : 'Good';

    const lastConsultation = counselingRecords[0]?.requestedDate || null;
    const careerGoal = profile?.careerGoal || '진로 탐색 중';

    const gpaRatio =
      gradedCredits > 0
        ? clamp((gpa / 4.5) * 100, 45, 99)
        : clamp(78 + deterministicOffset(studentNo, 10), 65, 95);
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
      Math.round(72 + counselingRecords.length * 5 + deterministicOffset(`${studentNo}-soc`, 12)),
      45,
      100
    );

    const completedModulesCount = modList.filter((m) => m.status === 'completed').length;
    const inProgressModulesCount = modList.filter((m) => m.status === 'in_progress').length;
    const appliedCartCount = cartItems.filter((c) => c.applicationStatus === 'applied').length;

    const analysisParts = [
      `${department} ${grade}학년 (${enrollmentStatus}) · 이수 ${creditsEarned}학점 / 수강 중 ${takingCredits}학점 (목표 ${totalCredits}학점).`,
      gradedCredits > 0 ? `누적 평점 ${gpa.toFixed(2)}/4.5.` : '초기 학기로 아직 산출된 평점이 없습니다.',
      `모듈 현황: 이수 완료 ${completedModulesCount}건, 진행 중 ${inProgressModulesCount}건 (주력: ${moduleName}).`,
      profile?.careerGoal ? `희망 진로: ${profile.careerGoal}.` : '',
      curriculumPlans.length > 0 ? `자기설계 교육과정안 ${curriculumPlans.length}건 저장됨.` : '',
      appliedCartCount > 0 ? `모듈 신청 ${appliedCartCount}건 접수됨.` : '',
      facultyReviews.length > 0 ? `교수 검토 이력 ${facultyReviews.length}건.` : '',
    ].filter(Boolean);

    const topics: string[] = [];
    if (hasOpenRequest) {
      const req = counselingRecords.find((c) => c.status === '접수');
      if (req) topics.push(`학생 상담 요청: ${req.title}`);
    }
    if (hasStaleReview) topics.push('학사·목표 변경에 따른 기존 검토 재확인(stale)');
    if (profile?.careerGoal) topics.push(`진로 연계 모듈 설계 (${profile.careerGoal})`);
    if (inProgressModulesCount > 0) topics.push(`${moduleName} 잔여 교과목 이수 계획`);
    if (curriculumPlans.length > 0) topics.push(`학생 설계안 검토 (${curriculumPlans[0].planName})`);
    if (topics.length === 0) topics.push('학기별 수강 계획 및 전공 모듈 탐색');

    // Missing/Unverified academic rules notice (T3-P01 & T3-P05)
    const missingRulesNotice = [
      '차기 학기 개설 여부 및 분반 시간표 충돌 여부는 학사포털에서 별도 확인 필요',
      '선수과목 이수 조건 및 다중 모듈 간 중복·대체 학점 인정 여부는 학과 규정 확인 필요',
      '본 화면의 계산은 학습설계 지원용이며 대학 공식 졸업사정·수강신청 결과가 아님',
    ];

    // Unified Longitudinal Timeline (UI08)
    const timeline: TimelineEvent[] = [];
    for (const pl of curriculumPlans) {
      timeline.push({
        id: `plan-${pl.id}`,
        date: (pl.updatedAt || pl.createdAt || '').slice(0, 10) || '최근',
        kind: 'plan',
        actor: '학생',
        title: `교육과정 설계안 저장: ${pl.planName}`,
        detail: `${pl.degreeType} · ${pl.totalCredits}학점 (${pl.tracks.length}개 트랙)`,
        statusLabel: '초안',
      });
    }
    for (const rec of aiRecommendations) {
      const mdCount = rec.recommendations?.microDegrees?.length || 0;
      timeline.push({
        id: `prop-${rec.id}`,
        date: (rec.createdAt || '').slice(0, 10) || '최근',
        kind: 'proposal',
        actor: 'AI',
        title: `AI 상담 제안 생성 (${rec.recommendations?.source || 'AI'})`,
        detail: `모듈 제안 ${mdCount}건 · 성찰 입력 ${rec.recommendations?.reflectionInputUsed ? '포함' : '미포함'}`,
        statusLabel: '원제안',
        snapshotRev: rec.recommendations?.snapshotRev,
      });
    }
    for (const rv of facultyReviews) {
      timeline.push({
        id: `rev-${rv.id}`,
        date: (rv.createdAt || '').slice(0, 10) || '최근',
        kind: 'review',
        actor: '교수자',
        title: `교수자 검토 [${DECISION_LABELS[rv.decisionType]}]`,
        detail: rv.sharedSummary || rv.rationale || '판단 사유 기록됨',
        statusLabel: rv.effectiveValidity === 'stale' ? '재검토 필요' : rv.isSharedWithStudent ? '학생 공유됨' : '내부 기록',
        snapshotRev: rv.boundSnapshotRev || undefined,
        isStale: rv.effectiveValidity === 'stale',
      });
    }
    for (const cr of counselingRecords) {
      timeline.push({
        id: `cns-${cr.id}`,
        date: cr.requestedDate || (cr.createdAt || '').slice(0, 10) || '최근',
        kind: 'counseling',
        actor: cr.dataSource === 'student' ? '학생' : '교수자',
        title: `상담: ${cr.title}`,
        detail: cr.content,
        statusLabel: cr.status,
      });
    }
    for (const fu of followUps) {
      timeline.push({
        id: `fu-${fu.id}`,
        date: fu.dueDate || (fu.createdAt || '').slice(0, 10) || '최근',
        kind: 'followup',
        actor: fu.ownerRole === 'faculty' ? '교수자' : fu.ownerRole === 'joint' ? '공동' : '학생',
        title: `합의 후속 과제: ${fu.taskTitle}`,
        detail: fu.note || (fu.dueDate ? `목표 기한: ${fu.dueDate}` : '이행 점검 중'),
        statusLabel: FOLLOWUP_LABELS[fu.status],
      });
    }
    for (const rf of reflections) {
      if (rf.visibleContent) {
        timeline.push({
          id: `ref-${rf.id}`,
          date: (rf.createdAt || '').slice(0, 10) || '최근',
          kind: 'reflection',
          actor: '학생',
          title: '학생 공유 성찰',
          detail: rf.visibleContent,
          statusLabel: rf.eligibleForAi ? '교수공유·AI허용' : '교수공유·AI비허용',
        });
      }
    }
    timeline.sort((a, b) => b.date.localeCompare(a.date));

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
      aiRecommendations,
      facultyReviews,
      followUps,
      reflections,
      timeline,
      studentSnapshotRev,
      hasStaleReview,
      missingRulesNotice,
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
            : '초기 학기 수강 중으로 첫 학기 성적 산출 전입니다.',
        assignmentQuality:
          curriculumPlans.length > 0 || cartItems.length > 0
            ? `학생 직접 입력: 교육과정 설계안 ${curriculumPlans.length}건, 모듈 보관함/신청 ${cartItems.length}건.`
            : profile?.interests
              ? `관심 분야: ${profile.interests}`
              : '학생 직접 설계안 미등록 (미작성은 학업 위험이 아닙니다).',
        networkIntimacy: profile?.aptitude
          ? `학생 적성 프로필: ${profile.aptitude}`
          : `${department} ${grade}학년 동기 그룹 (${cohortPeers.length}명 연계).`,
        overallSentiment:
          status === 'Warning' ? 'Concern' : gpa >= 3.5 || completedModulesCount > 0 ? 'Positive' : 'Neutral',
      },
    };
  });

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
    aiRecommendations: rawAiRecs.length,
    facultyReviews: rawReviews.length,
    followUps: rawFollowUps.length,
    reflections: rawReflections.length,
  };

  const revisionSeed = JSON.stringify({
    tableCounts,
    sampleIds: students
      .slice(0, 5)
      .map((s) => [
        s.id,
        s.gpa,
        s.creditsEarned,
        s.lastConsultation,
        s.counselingRecords?.length || 0,
        s.facultyReviews?.length || 0,
        s.followUps?.length || 0,
      ]),
    counselingTail: rows.counselingRecords.slice(0, 20).map((c) => [c.id, c.status, c.requested_date]),
    reviewTail: rawReviews.slice(0, 20).map((r) => [r.id, r.decision_type, r.validity]),
    followUpTail: rawFollowUps.slice(0, 20).map((f) => [f.id, f.status]),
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
    aiRecommendations,
    facultyReviews,
    followUps,
    reflections,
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
    fetchAllRows(supabase, 'student_ai_recommendations'),
    fetchAllRows(supabase, 'faculty_reviews'),
    fetchAllRows(supabase, 'student_follow_ups'),
    fetchAllRows(supabase, 'student_reflections'),
  ]);

  if (students.length === 0) {
    throw new SupabaseDataError(
      'Supabase의 students 테이블에 학사 데이터가 없습니다. SQL 시드를 실행한 뒤 다시 동기화해 주세요.'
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
    aiRecommendations,
    facultyReviews,
    followUps,
    reflections,
  });
}
