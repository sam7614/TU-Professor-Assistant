import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AcademicCatalog,
  AiRecommendationRecord,
  CounselingRecord,
  FacultyDecisionType,
  FacultyReviewRecord,
  FollowUpRecord,
  FollowUpStatus,
  Student,
} from '../types';

const STORAGE_URL_KEY = 'tu_supabase_url_override';
const STORAGE_ANON_KEY = 'tu_supabase_anon_override';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export interface SupabaseConfigInfo {
  url: string;
  anonKey: string;
  source: 'env' | 'runtime' | 'meta' | 'none';
}

export function getSupabaseConfig(): SupabaseConfigInfo {
  if (typeof window !== 'undefined') {
    const rtUrl = (window.localStorage.getItem(STORAGE_URL_KEY) || '').trim();
    const rtKey = (window.localStorage.getItem(STORAGE_ANON_KEY) || '').trim();
    if (rtUrl && rtKey) {
      return { url: rtUrl, anonKey: rtKey, source: 'runtime' };
    }
  }

  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (envUrl && envKey && !envUrl.includes('your-project-ref')) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  if (typeof document !== 'undefined') {
    const metaUrl = (
      document.querySelector('meta[name="tu-supabase-url"]')?.getAttribute('content') || ''
    ).trim();
    const metaKey = (
      document.querySelector('meta[name="tu-supabase-publishable-key"]')?.getAttribute('content') || ''
    ).trim();
    if (metaUrl && metaKey && !metaUrl.includes('your-project-ref')) {
      return { url: metaUrl, anonKey: metaKey, source: 'meta' };
    }
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export function saveRuntimeSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_URL_KEY, url.trim().replace(/\/$/, ''));
  window.localStorage.setItem(STORAGE_ANON_KEY, anonKey.trim());
  cachedClient = null;
  cachedSignature = '';
}

export function clearRuntimeSupabaseConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_URL_KEY);
  window.localStorage.removeItem(STORAGE_ANON_KEY);
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  const sig = `${url}::${anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  cachedSignature = sig;
  return cachedClient;
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; studentCount?: number; error?: string }> {
  const cleanUrl = url.trim().replace(/\/$/, '');
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) {
    return { ok: false, error: 'Project URL과 API Key를 모두 입력해 주세요.' };
  }
  try {
    const parsed = new URL(cleanUrl);
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return { ok: false, error: '올바른 http/https Supabase URL 형식이 아닙니다.' };
    }
  } catch {
    return { ok: false, error: '올바른 Supabase URL 형식이 아닙니다.' };
  }

  try {
    const client = createClient(cleanUrl, cleanKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { count, error } = await client
      .from('students')
      .select('student_no', { count: 'exact', head: true });
    if (error) {
      return { ok: false, error: `Supabase 조회 실패: ${error.message}` };
    }
    return { ok: true, studentCount: count ?? 0 };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Supabase 연결 테스트에 실패했습니다.',
    };
  }
}

export async function createProfessorCounselingRecord(
  studentNo: string,
  title: string,
  content: string,
  status: '접수' | '진행중' | '완료' = '완료'
): Promise<CounselingRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다. 먼저 Supabase 연결을 설정해 주세요.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('student_counseling_records')
    .insert({
      student_no: studentNo,
      title: title.trim() || '교수 상담 기록',
      content: content.trim(),
      status,
      requested_date: today,
      data_source: 'sis_live',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`상담 기록 저장 실패: ${error?.message || '알 수 없는 오류'}`);
  }

  return {
    id: String(data.id),
    studentNo: String(data.student_no),
    title: String(data.title),
    content: String(data.content),
    status: (data.status as CounselingRecord['status']) || '완료',
    requestedDate: String(data.requested_date || today),
    dataSource: String(data.data_source || 'sis_live'),
    createdAt: data.created_at ? String(data.created_at) : undefined,
  };
}

export async function updateProfessorCounselingStatus(
  recordId: string,
  status: '접수' | '진행중' | '완료'
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다.');
  }
  const { error } = await supabase
    .from('student_counseling_records')
    .update({ status })
    .eq('id', recordId);

  if (error) {
    throw new Error(`상담 상태 변경 실패: ${error.message}`);
  }
}

/**
 * T3-P04 & UI05: 허용된 입력(공유=Y && AI=Y 성찰만 포함) 기반 구조화 AI 제안 생성 및 저장
 */
export async function generateGroundedProposal(
  student: Student,
  catalog: AcademicCatalog
): Promise<AiRecommendationRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다.');
  }

  const eligibleReflections = (student.reflections || []).filter((r) => r.eligibleForAi && r.visibleContent);
  const deptModules = catalog.modules.filter((m) => m.departmentName === student.department);
  const completedModNames = new Set(
    (student.moduleProgressList || []).filter((m) => m.status === 'completed').map((m) => m.moduleName)
  );
  const candidateModules = deptModules
    .filter((m) => !completedModNames.has(m.moduleName))
    .slice(0, 2);

  const evidence = [
    `기준 스냅샷: ${student.studentSnapshotRev || 'latest'} (${student.department} ${student.grade}학년, 이수 ${student.creditsEarned}/${student.totalCredits}학점, 평점 ${student.gradedCredits ? student.gpa.toFixed(2) : '미산출'})`,
    `현재 주력 모듈: ${student.module} (진도 ${student.progress}%)`,
    student.profile?.careerGoal ? `학생 희망 진로: ${student.profile.careerGoal}` : '학생 희망 진로 미입력',
    eligibleReflections.length > 0
      ? `허용된 학생 성찰 ${eligibleReflections.length}건(공유=허용 ∧ AI=허용) 반영`
      : '학생 성찰 입력 미포함 (비공개·미작성·AI비허용 성찰은 T3-P06 원칙에 따라 제외)',
  ];

  const missingInfo = [
    '차기 학기 개설 여부 및 분반 시간표 충돌 미확인',
    '선수과목 이수 요건 및 중복·대체 학점 인정 규정 미확인',
    '공식 수강신청·졸업사정은 대학 학사포털에서 별도 확인 필요',
  ];

  const microDegrees = [
    {
      title: `[현재안 유지] ${student.module}`,
      dept: student.department,
      reason: `현재 진행률 ${student.progress}%를 이어가며 잔여 교과목을 안정적으로 이수하는 기본 대안입니다.`,
      matchType: 'Normal',
      tags: ['현재안 유지', '안정 경로'],
      missingInfo: ['잔여 과목 차기 학기 개설 여부 확인 필요'],
    },
    ...candidateModules.map((m) => ({
      title: `[대안 제안] ${m.moduleName}`,
      dept: m.departmentName,
      reason: `${student.careerGoal} 진로와 연계 가능한 ${m.moduleType} 모듈(${m.totalCredits}학점)입니다. ${m.description || ''}`.trim(),
      matchType: 'Strong',
      tags: m.tags.slice(0, 3),
      missingInfo: ['기존 이수과목과의 중복 학점 인정 여부 확인 필요'],
    })),
  ];

  const payload = {
    student_no: student.studentId,
    profile_snapshot: {
      major: student.department,
      grade: student.grade,
      careerGoal: student.careerGoal,
      snapshotRev: student.studentSnapshotRev || '',
      reflectionInputUsed: eligibleReflections.length > 0,
    },
    recommendations: {
      microDegrees,
      doubleMajors: [],
      minors: [],
      evidence,
      missingInfo,
      reflectionInputUsed: eligibleReflections.length > 0,
      source: 'rule-assisted',
      snapshotRev: student.studentSnapshotRev || '',
    },
  };

  const { data, error } = await supabase
    .from('student_ai_recommendations')
    .insert(payload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`AI 제안 저장 실패 (수동 검토 전환 가능): ${error?.message || '알 수 없는 오류'}`);
  }

  return {
    id: String(data.id),
    studentNo: String(data.student_no),
    profileSnapshot: (data.profile_snapshot || {}) as Record<string, unknown>,
    recommendations: (data.recommendations || {}) as AiRecommendationRecord['recommendations'],
    createdAt: String(data.created_at || new Date().toISOString()),
  };
}

/**
 * T3-P04 & UI05/UI06: 교수자 독립 검토 판단 저장 (채택/수정/기각/보류/수동검토)
 */
export async function createFacultyReviewRecord(input: {
  studentNo: string;
  proposalId?: string | null;
  decisionType: FacultyDecisionType;
  rationale: string;
  sharedSummary: string;
  isSharedWithStudent: boolean;
  boundSnapshotRev: string;
  reviewerName?: string;
}): Promise<FacultyReviewRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다.');
  }

  const { data, error } = await supabase
    .from('faculty_reviews')
    .insert({
      student_no: input.studentNo,
      proposal_id: input.proposalId || null,
      reviewer_name: input.reviewerName || '담당 지도교수',
      decision_type: input.decisionType,
      rationale: input.rationale.trim(),
      shared_summary: input.sharedSummary.trim(),
      is_shared_with_student: input.isSharedWithStudent,
      bound_snapshot_rev: input.boundSnapshotRev,
      validity: 'valid',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(
      `교수 검토 저장 실패 (Supabase에 faculty_reviews 테이블이 없다면 hitl_migration.sql을 먼저 실행해 주세요): ${error?.message || ''}`
    );
  }

  return {
    id: String(data.id),
    studentNo: String(data.student_no),
    proposalId: data.proposal_id ? String(data.proposal_id) : null,
    reviewerName: String(data.reviewer_name || '담당 지도교수'),
    decisionType: data.decision_type as FacultyDecisionType,
    rationale: String(data.rationale || ''),
    sharedSummary: String(data.shared_summary || ''),
    isSharedWithStudent: data.is_shared_with_student === true,
    boundSnapshotRev: String(data.bound_snapshot_rev || ''),
    validity: 'valid',
    effectiveValidity: 'valid',
    staleReason: null,
    createdAt: String(data.created_at || new Date().toISOString()),
    updatedAt: data.updated_at ? String(data.updated_at) : undefined,
  };
}

/**
 * T3-P03 & UI06: 합의된 후속 과제(Follow-up) 등록 및 이행 상태 갱신
 */
export async function createFollowUpTask(input: {
  studentNo: string;
  taskTitle: string;
  dueDate?: string | null;
  ownerRole?: 'student' | 'faculty' | 'joint';
  note?: string;
  reviewId?: string | null;
}): Promise<FollowUpRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다.');
  }

  const { data, error } = await supabase
    .from('student_follow_ups')
    .insert({
      student_no: input.studentNo,
      review_id: input.reviewId || null,
      task_title: input.taskTitle.trim(),
      due_date: input.dueDate || null,
      status: 'planned',
      owner_role: input.ownerRole || 'student',
      note: (input.note || '').trim(),
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(
      `후속 과제 저장 실패 (student_follow_ups 테이블 생성 여부를 확인하세요): ${error?.message || ''}`
    );
  }

  return {
    id: String(data.id),
    studentNo: String(data.student_no),
    reviewId: data.review_id ? String(data.review_id) : null,
    counselingId: data.counseling_id ? String(data.counseling_id) : null,
    taskTitle: String(data.task_title),
    dueDate: data.due_date ? String(data.due_date) : null,
    status: (data.status as FollowUpStatus) || 'planned',
    ownerRole: (data.owner_role as FollowUpRecord['ownerRole']) || 'student',
    note: String(data.note || ''),
    createdAt: String(data.created_at || new Date().toISOString()),
  };
}

export async function updateFollowUpTaskStatus(
  taskId: string,
  status: FollowUpStatus
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase에 연결되어 있지 않습니다.');
  }
  const { error } = await supabase
    .from('student_follow_ups')
    .update({ status })
    .eq('id', taskId);
  if (error) {
    throw new Error(`후속 과제 상태 변경 실패: ${error.message}`);
  }
}
