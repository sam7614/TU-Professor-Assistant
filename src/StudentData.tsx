import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  Settings2,
  AlertCircle,
  X,
  Unlink,
  GraduationCap,
  Building2,
  Users,
  BookOpen,
  MessageSquare,
  ArrowRight,
  Layers,
} from 'lucide-react';
import type {
  AcademicCatalog,
  AiRecommendationRecord,
  ChartData,
  CounselingRecord,
  FacultyDecisionType,
  FacultyReviewRecord,
  FollowUpRecord,
  FollowUpStatus,
  NetworkLink,
  NetworkNode,
  Student,
} from './types';
import {
  clearRuntimeSupabaseConfig,
  createFacultyReviewRecord,
  createFollowUpTask,
  createProfessorCounselingRecord,
  generateGroundedProposal,
  getSupabaseClient,
  getSupabaseConfig,
  saveRuntimeSupabaseConfig,
  testSupabaseConnection,
  updateFollowUpTaskStatus,
  updateProfessorCounselingStatus,
} from './services/supabaseClient';
import {
  fetchSupabaseAcademicSnapshot,
  SupabaseDataError,
  type SupabaseAcademicSnapshot,
} from '../server/supabase-source';

export const SYNC_INTERVAL_MS = 60000;
const SESSION_DEPT_KEY = 'tu_professor_active_department_v1';

// Warm Learning Commons palette
const CHART_PALETTE = ['#147c70', '#c7502e', '#6953a4', '#a16a24', '#342923', '#0f9f8f'];

const EMPTY_CATALOG: AcademicCatalog = {
  departments: [],
  courses: [],
  modules: [],
};

type SyncSource = 'supabase' | 'supabase-api' | 'unconfigured';

export interface DepartmentSummary {
  departmentName: string;
  college: string;
  description: string;
  studentCount: number;
  moduleCount: number;
  avgProgress: number;
  openCounselingCount: number;
}

type SyncState = {
  source: SyncSource;
  supabaseHost: string | null;
  loading: boolean;
  error: string | null;
  lastChecked: string | null;
  lastApplied: string | null;
  revision: string | null;
  totalRows: number | null;
  tableCounts: SupabaseAcademicSnapshot['tableCounts'] | null;
};

type DataValue = SyncState & {
  allStudents: Student[];
  students: Student[];
  catalog: AcademicCatalog;
  departmentSummaries: DepartmentSummary[];
  activeDepartment: string | null;
  setActiveDepartment: (dept: string) => void;
  openDepartmentSelector: () => void;
  chartData: ChartData[];
  networkNodes: NetworkNode[];
  networkLinks: NetworkLink[];
  canWrite: boolean;
  refresh: () => Promise<void>;
  openConfigModal: () => void;
  addCounseling: (
    studentNo: string,
    title: string,
    content: string,
    status?: '접수' | '진행중' | '완료'
  ) => Promise<CounselingRecord>;
  updateCounselingStatus: (
    studentNo: string,
    recordId: string,
    status: '접수' | '진행중' | '완료'
  ) => Promise<void>;
  generateProposal: (student: Student) => Promise<AiRecommendationRecord>;
  addFacultyReview: (input: {
    studentNo: string;
    proposalId?: string | null;
    decisionType: FacultyDecisionType;
    rationale: string;
    sharedSummary: string;
    isSharedWithStudent: boolean;
    boundSnapshotRev: string;
  }) => Promise<FacultyReviewRecord>;
  addFollowUp: (input: {
    studentNo: string;
    taskTitle: string;
    dueDate?: string | null;
    ownerRole?: 'student' | 'faculty' | 'joint';
    note?: string;
    reviewId?: string | null;
  }) => Promise<FollowUpRecord>;
  updateFollowUpStatus: (
    studentNo: string,
    taskId: string,
    status: FollowUpStatus
  ) => Promise<void>;
};

const Context = createContext<DataValue | null>(null);

function extractHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

function readInitialDepartment(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.sessionStorage.getItem(SESSION_DEPT_KEY);
    return saved && saved.trim() ? saved.trim() : null;
  } catch {
    return null;
  }
}

export function StudentDataProvider({ children }: { children: React.ReactNode }) {
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalog>(EMPTY_CATALOG);
  const [activeDepartment, setActiveDepartmentState] = useState<string | null>(readInitialDepartment);
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [sync, setSync] = useState<SyncState>({
    source: 'unconfigured',
    supabaseHost: null,
    loading: false,
    error: null,
    lastChecked: null,
    lastApplied: null,
    revision: null,
    totalRows: null,
    tableCounts: null,
  });

  const requestId = useRef(0);
  const inflight = useRef<AbortController | null>(null);
  const revisionRef = useRef<string | null>(null);

  const setActiveDepartment = useCallback((dept: string) => {
    setActiveDepartmentState(dept);
    setIsDeptModalOpen(false);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(SESSION_DEPT_KEY, dept);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const applySnapshot = useCallback(
    (
      snapshot: SupabaseAcademicSnapshot,
      source: 'supabase' | 'supabase-api',
      supabaseHost: string | null
    ) => {
      const changed = revisionRef.current !== snapshot.revision;
      if (changed || allStudents.length === 0) {
        setAllStudents(snapshot.students);
        setCatalog(snapshot.catalog);
        revisionRef.current = snapshot.revision;
      }
      setSync((state) => ({
        ...state,
        source,
        supabaseHost,
        loading: false,
        error: null,
        lastChecked: snapshot.fetchedAt,
        lastApplied: changed || !state.lastApplied ? snapshot.fetchedAt : state.lastApplied,
        revision: snapshot.revision,
        totalRows: snapshot.totalRows,
        tableCounts: snapshot.tableCounts,
      }));
    },
    [allStudents.length]
  );

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    const id = ++requestId.current;
    const controller = new AbortController();
    inflight.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 25000);
    setSync((state) => ({ ...state, loading: true }));

    try {
      const client = getSupabaseClient();
      const cfg = getSupabaseConfig();
      if (client && cfg.url) {
        const snapshot = await fetchSupabaseAcademicSnapshot(client);
        if (id !== requestId.current) return;
        applySnapshot(snapshot, 'supabase', extractHost(cfg.url));
        return;
      }

      const response = await fetch('/api/students', {
        cache: 'no-store',
        signal: controller.signal,
      });
      const payload = await response.json();
      if (response.status === 503 && payload?.configured === false) {
        if (id !== requestId.current) return;
        setSync((state) => ({
          ...state,
          source: 'unconfigured',
          supabaseHost: null,
          loading: false,
          error: null,
          lastChecked: new Date().toISOString(),
        }));
        return;
      }
      if (!response.ok) {
        throw new Error(payload?.error || 'Supabase 학사 데이터 동기화에 실패했습니다.');
      }
      if (payload.source !== 'supabase' || !Array.isArray(payload.students)) {
        throw new Error('Supabase API 응답 형식을 확인하지 못했습니다.');
      }
      if (id !== requestId.current) return;
      applySnapshot(payload as SupabaseAcademicSnapshot, 'supabase-api', payload.supabaseHost || null);
    } catch (error) {
      if (id !== requestId.current) return;
      const message =
        error instanceof SupabaseDataError
          ? error.message
          : error instanceof Error && error.name !== 'AbortError'
            ? error.message
            : 'Supabase 동기화가 시간 내 완료되지 않았습니다.';
      setSync((state) => ({
        ...state,
        loading: false,
        error: message,
        lastChecked: new Date().toISOString(),
      }));
    } finally {
      window.clearTimeout(timer);
      if (id === requestId.current) inflight.current = null;
    }
  }, [applySnapshot]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, SYNC_INTERVAL_MS);
    const visible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', visible);
      requestId.current++;
      inflight.current?.abort();
      inflight.current = null;
    };
  }, [refresh]);

  const addCounseling = useCallback(
    async (
      studentNo: string,
      title: string,
      content: string,
      status: '접수' | '진행중' | '완료' = '완료'
    ) => {
      const created = await createProfessorCounselingRecord(studentNo, title, content, status);
      setAllStudents((prev) =>
        prev.map((s) => {
          if (s.studentId !== studentNo) return s;
          const nextRecords = [created, ...(s.counselingRecords || [])];
          const hasOpen = nextRecords.some((c) => c.status === '접수');
          const hasProg = nextRecords.some((c) => c.status === '진행중');
          const nextStatus: Student['status'] = hasOpen
            ? 'Request'
            : hasProg
              ? 'Waiting'
              : s.status === 'Request' || s.status === 'Waiting'
                ? 'Good'
                : s.status;
          return {
            ...s,
            counselingRecords: nextRecords,
            lastConsultation: created.requestedDate,
            status: nextStatus,
          };
        })
      );
      return created;
    },
    []
  );

  const updateCounselingStatus = useCallback(
    async (studentNo: string, recordId: string, status: '접수' | '진행중' | '완료') => {
      await updateProfessorCounselingStatus(recordId, status);
      setAllStudents((prev) =>
        prev.map((s) => {
          if (s.studentId !== studentNo) return s;
          const nextRecords = (s.counselingRecords || []).map((r) =>
            r.id === recordId ? { ...r, status } : r
          );
          const hasOpen = nextRecords.some((c) => c.status === '접수');
          const hasProg = nextRecords.some((c) => c.status === '진행중');
          const nextStatus: Student['status'] = hasOpen
            ? 'Request'
            : hasProg
              ? 'Waiting'
              : s.status === 'Request' || s.status === 'Waiting'
                ? 'Good'
                : s.status;
          return { ...s, counselingRecords: nextRecords, status: nextStatus };
        })
      );
    },
    []
  );

  const generateProposal = useCallback(
    async (student: Student) => {
      const created = await generateGroundedProposal(student, catalog);
      setAllStudents((prev) =>
        prev.map((s) =>
          s.studentId === student.studentId
            ? {
                ...s,
                aiRecommendations: [created, ...(s.aiRecommendations || [])],
                timeline: [
                  {
                    id: `prop-${created.id}`,
                    date: created.createdAt.slice(0, 10),
                    kind: 'proposal',
                    actor: 'AI',
                    title: 'AI 상담 제안 생성 (rule-assisted)',
                    detail: `모듈 제안 ${created.recommendations?.microDegrees?.length || 0}건 · 성찰 입력 ${
                      created.recommendations?.reflectionInputUsed ? '포함' : '미포함'
                    }`,
                    statusLabel: '원제안',
                    snapshotRev: created.recommendations?.snapshotRev,
                  },
                  ...(s.timeline || []),
                ],
              }
            : s
        )
      );
      return created;
    },
    [catalog]
  );

  const addFacultyReview = useCallback(
    async (input: {
      studentNo: string;
      proposalId?: string | null;
      decisionType: FacultyDecisionType;
      rationale: string;
      sharedSummary: string;
      isSharedWithStudent: boolean;
      boundSnapshotRev: string;
    }) => {
      const created = await createFacultyReviewRecord(input);
      const labelMap: Record<FacultyDecisionType, string> = {
        adopted: '채택',
        modified: '수정',
        rejected: '기각',
        deferred: '보류',
        manual: '수동검토',
      };
      setAllStudents((prev) =>
        prev.map((s) => {
          if (s.studentId !== input.studentNo) return s;
          const nextReviews = [created, ...(s.facultyReviews || [])];
          return {
            ...s,
            facultyReviews: nextReviews,
            hasStaleReview: nextReviews.some((r) => r.effectiveValidity === 'stale'),
            timeline: [
              {
                id: `rev-${created.id}`,
                date: created.createdAt.slice(0, 10),
                kind: 'review',
                actor: '교수자',
                title: `교수자 검토 [${labelMap[created.decisionType]}]`,
                detail: created.sharedSummary || created.rationale || '판단 사유 기록됨',
                statusLabel: created.isSharedWithStudent ? '학생 공유됨' : '내부 기록',
                snapshotRev: created.boundSnapshotRev || undefined,
              },
              ...(s.timeline || []),
            ],
          };
        })
      );
      return created;
    },
    []
  );

  const addFollowUp = useCallback(
    async (input: {
      studentNo: string;
      taskTitle: string;
      dueDate?: string | null;
      ownerRole?: 'student' | 'faculty' | 'joint';
      note?: string;
      reviewId?: string | null;
    }) => {
      const created = await createFollowUpTask(input);
      setAllStudents((prev) =>
        prev.map((s) =>
          s.studentId === input.studentNo
            ? {
                ...s,
                followUps: [created, ...(s.followUps || [])],
                timeline: [
                  {
                    id: `fu-${created.id}`,
                    date: created.dueDate || created.createdAt.slice(0, 10),
                    kind: 'followup',
                    actor:
                      created.ownerRole === 'faculty'
                        ? '교수자'
                        : created.ownerRole === 'joint'
                          ? '공동'
                          : '학생',
                    title: `합의 후속 과제: ${created.taskTitle}`,
                    detail: created.note || '이행 점검 예정',
                    statusLabel: '예정',
                  },
                  ...(s.timeline || []),
                ],
              }
            : s
        )
      );
      return created;
    },
    []
  );

  const updateFollowUpStatus = useCallback(
    async (studentNo: string, taskId: string, status: FollowUpStatus) => {
      await updateFollowUpTaskStatus(taskId, status);
      setAllStudents((prev) =>
        prev.map((s) =>
          s.studentId === studentNo
            ? {
                ...s,
                followUps: (s.followUps || []).map((f) =>
                  f.id === taskId ? { ...f, status } : f
                ),
              }
            : s
        )
      );
    },
    []
  );

  // Build department summary cards from live Supabase data
  const departmentSummaries = useMemo<DepartmentSummary[]>(() => {
    const deptNames = Array.from(
      new Set(allStudents.map((s) => s.department).filter(Boolean))
    );
    const metaByName = new Map(catalog.departments.map((d) => [d.departmentName, d]));

    return deptNames.map((deptName) => {
      const cohort = allStudents.filter((s) => s.department === deptName);
      const meta = metaByName.get(deptName);
      const modCount = catalog.modules.filter((m) => m.departmentName === deptName).length;
      const avgProgress = cohort.length
        ? Math.round(cohort.reduce((sum, s) => sum + s.progress, 0) / cohort.length)
        : 0;
      const openCounselingCount = cohort.reduce(
        (sum, s) =>
          sum +
          (s.counselingRecords || []).filter(
            (c) => c.status === '접수' || c.status === '진행중'
          ).length,
        0
      );
      return {
        departmentName: deptName,
        college: meta?.college || cohort[0]?.college || '동명대학교',
        description: meta?.description || `${deptName} 소속 지도 학생 학사·모듈 관리`,
        studentCount: cohort.length,
        moduleCount: modCount,
        avgProgress,
        openCounselingCount,
      };
    });
  }, [allStudents, catalog.departments, catalog.modules]);

  // If saved department no longer exists in loaded dataset, reset to null so user can choose
  useEffect(() => {
    if (
      allStudents.length > 0 &&
      activeDepartment &&
      activeDepartment !== 'ALL' &&
      !departmentSummaries.some((d) => d.departmentName === activeDepartment)
    ) {
      setActiveDepartmentState(null);
    }
  }, [allStudents.length, activeDepartment, departmentSummaries]);

  // Scope students by activeDepartment
  const students = useMemo(() => {
    if (!activeDepartment || activeDepartment === 'ALL') return allStudents;
    return allStudents.filter((s) => s.department === activeDepartment);
  }, [allStudents, activeDepartment]);

  const views = useMemo(() => {
    const deptCounts = new Map<string, number>();
    for (const s of students) {
      const key = s.department || '미지정';
      deptCounts.set(key, (deptCounts.get(key) || 0) + 1);
    }
    const chartData: ChartData[] = Array.from(deptCounts.entries()).map(([name, count], idx) => ({
      name,
      count,
      fill: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));

    const deptOrder = Array.from(deptCounts.keys());
    const networkNodes: NetworkNode[] = students.map((s) => ({
      id: s.id,
      name: s.name,
      val: Math.max(8, Math.round(s.participationScore / 5)),
      group: (deptOrder.indexOf(s.department) % 3) + 1,
      grade: s.grade,
      department: s.department,
    }));

    const groups = new Map<string, Student[]>();
    for (const s of students) {
      const key = `${s.department}::${s.grade}`;
      const group = groups.get(key) || [];
      group.push(s);
      groups.set(key, group);
    }
    const networkLinks: NetworkLink[] = [];
    for (const group of groups.values()) {
      if (group.length > 1) {
        group.forEach((s, i) =>
          networkLinks.push({
            source: s.id,
            target: group[(i + 1) % group.length].id,
            value: 1,
          })
        );
      }
    }

    return { chartData, networkNodes, networkLinks };
  }, [students]);

  const canWrite = sync.source === 'supabase' && Boolean(getSupabaseClient());

  const value = useMemo<DataValue>(
    () => ({
      ...sync,
      allStudents,
      students,
      catalog,
      departmentSummaries,
      activeDepartment,
      setActiveDepartment,
      openDepartmentSelector: () => setIsDeptModalOpen(true),
      ...views,
      canWrite,
      refresh,
      openConfigModal: () => setIsConfigOpen(true),
      addCounseling,
      updateCounselingStatus,
      generateProposal,
      addFacultyReview,
      addFollowUp,
      updateFollowUpStatus,
    }),
    [
      sync,
      allStudents,
      students,
      catalog,
      departmentSummaries,
      activeDepartment,
      setActiveDepartment,
      views,
      canWrite,
      refresh,
      addCounseling,
      updateCounselingStatus,
      generateProposal,
      addFacultyReview,
      addFollowUp,
      updateFollowUpStatus,
    ]
  );

  const showEntryGate =
    !isConfigOpen &&
    allStudents.length > 0 &&
    (activeDepartment === null || isDeptModalOpen);

  return (
    <Context.Provider value={value}>
      {children}
      {showEntryGate && (
        <DepartmentSelectOverlay
          departments={departmentSummaries}
          totalStudents={allStudents.length}
          totalModules={catalog.modules.length}
          currentSelection={activeDepartment}
          closable={activeDepartment !== null}
          onSelect={setActiveDepartment}
          onClose={() => setIsDeptModalOpen(false)}
        />
      )}
      {isConfigOpen && (
        <SupabaseConfigModal
          onClose={() => setIsConfigOpen(false)}
          onSaved={async () => {
            revisionRef.current = null;
            setIsConfigOpen(false);
            await refresh();
          }}
          onCleared={async () => {
            revisionRef.current = null;
            setAllStudents([]);
            setCatalog(EMPTY_CATALOG);
            setIsConfigOpen(false);
            await refresh();
          }}
        />
      )}
    </Context.Provider>
  );
}

export function useStudentData() {
  const context = useContext(Context);
  if (!context) throw new Error('StudentDataProvider is required');
  return context;
}

function DepartmentSelectOverlay({
  departments,
  totalStudents,
  totalModules,
  currentSelection,
  closable,
  onSelect,
  onClose,
}: {
  departments: DepartmentSummary[];
  totalStudents: number;
  totalModules: number;
  currentSelection: string | null;
  closable: boolean;
  onSelect: (dept: string) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto print:hidden"
      style={{
        background:
          'radial-gradient(circle at 18% 15%, rgba(255, 245, 230, 0.72) 0%, transparent 45%), radial-gradient(circle at 82% 20%, rgba(20, 124, 112, 0.24) 0%, transparent 45%), rgba(42, 30, 22, 0.56)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
      onClick={(e) => {
        if (closable && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl rounded-[30px] border border-[var(--glass-edge)] bg-[var(--surface)]/95 shadow-2xl overflow-hidden animate-[fadeIn_0.25s_ease-out] my-auto">
        {/* Header */}
        <div
          className="px-6 sm:px-8 py-6 border-b border-[var(--line)] flex items-start justify-between gap-4"
          style={{
            background:
              'linear-gradient(125deg, rgba(226, 238, 225, 0.72), rgba(248, 241, 232, 0.9) 70%)',
          }}
        >
          <div className="flex items-start gap-4">
            <div className="lc-brand-mark w-12 h-12">
              <GraduationCap size={24} />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#0d645b] tracking-tight">
                동명대학교 AI 학습설계 어드바이징 · 교수자 포털
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text)] tracking-tight mt-1">
                담당 학과를 선택해 주세요
              </h2>
              <p className="text-xs sm:text-sm text-[var(--muted)] mt-1.5">
                선택하신 학과의 지도 학생·모듈 이수·상담 워크리스트를 중심으로 화면이 구성됩니다.
                입장 후에도 상단에서 언제든 학과를 전환할 수 있습니다.
              </p>
            </div>
          </div>
          {closable && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-[var(--muted)] hover:bg-black/5 hover:text-[var(--text)]"
              aria-label="닫기"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Department Cards */}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {departments.map((dept) => {
              const isSelected = currentSelection === dept.departmentName;
              return (
                <button
                  key={dept.departmentName}
                  type="button"
                  onClick={() => onSelect(dept.departmentName)}
                  className={`group text-left rounded-[20px] p-5 border transition-all flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-[#fffdfa] border-[#147c70] ring-2 ring-[#147c70]/25 shadow-md'
                      : 'bg-[#fffaf3]/90 border-[var(--line)] hover:border-[#147c70] hover:bg-[#fffdfa] hover:shadow-lg hover:-translate-y-0.5'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="lc-badge lc-badge-teal text-[11px]">
                        <Building2 size={11} />
                        {dept.college}
                      </span>
                      {isSelected && (
                        <span className="text-[11px] font-extrabold text-[#0d645b]">현재 선택</span>
                      )}
                    </div>
                    <h3 className="text-lg font-extrabold text-[var(--text)] group-hover:text-[#0d645b] transition-colors">
                      {dept.departmentName}
                    </h3>
                    <p className="text-xs text-[var(--muted)] mt-1.5 leading-relaxed line-clamp-2">
                      {dept.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[var(--line)]">
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-xl bg-[var(--surface-soft)]/70 py-2 px-1">
                        <span className="flex items-center justify-center gap-0.5 text-[10px] text-[var(--muted)] font-bold">
                          <Users size={10} /> 학생
                        </span>
                        <strong className="text-sm font-extrabold text-[var(--text)]">
                          {dept.studentCount}명
                        </strong>
                      </div>
                      <div className="rounded-xl bg-[var(--surface-soft)]/70 py-2 px-1">
                        <span className="flex items-center justify-center gap-0.5 text-[10px] text-[var(--muted)] font-bold">
                          <BookOpen size={10} /> 모듈
                        </span>
                        <strong className="text-sm font-extrabold text-[#0d645b]">
                          {dept.moduleCount}개
                        </strong>
                      </div>
                      <div className="rounded-xl bg-[var(--surface-soft)]/70 py-2 px-1">
                        <span className="flex items-center justify-center gap-0.5 text-[10px] text-[var(--muted)] font-bold">
                          <MessageSquare size={10} /> 상담
                        </span>
                        <strong className="text-sm font-extrabold text-[#c7502e]">
                          {dept.openCounselingCount}건
                        </strong>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-[var(--muted)] font-semibold">평균 모듈 이수율</span>
                        <span className="font-extrabold text-[#0d645b]">{dept.avgProgress}%</span>
                      </div>
                      <div className="lc-progress h-[6px]">
                        <span style={{ width: `${dept.avgProgress}%`, background: '#147c70' }} />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1 text-xs font-extrabold text-[var(--primary)] group-hover:text-[#0d645b]">
                      <span>이 학과로 입장하기</span>
                      <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* All Departments Mode */}
          <div className="pt-2 border-t border-[var(--line)] flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-[var(--muted)]">
              교육과정 관리자이거나 전체 학과 현황을 함께 비교하시려면 통합 모드로 입장하세요.
            </p>
            <button
              type="button"
              onClick={() => onSelect('ALL')}
              className={`lc-btn px-5 h-10 shrink-0 ${
                currentSelection === 'ALL' ? 'lc-btn-accent' : ''
              }`}
            >
              <Layers size={15} />
              전체 학과 통합 보기 ({totalStudents}명 · {totalModules}개 모듈)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SupabaseConfigModal({
  onClose,
  onSaved,
  onCleared,
}: {
  onClose: () => void;
  onSaved: () => Promise<void>;
  onCleared: () => Promise<void>;
}) {
  const existing = getSupabaseConfig();
  const [url, setUrl] = useState(existing.url);
  const [anonKey, setAnonKey] = useState(existing.anonKey);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSave = async () => {
    setTesting(true);
    setFeedback(null);
    const res = await testSupabaseConnection(url, anonKey);
    setTesting(false);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || '연결에 실패했습니다.' });
      return;
    }
    saveRuntimeSupabaseConfig(url, anonKey);
    setFeedback({
      ok: true,
      text: `연결 성공! students 테이블에서 ${res.studentCount ?? 0}명의 학생을 확인했습니다.`,
    });
    await onSaved();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1410]/55 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-[22px] border border-[var(--glass-edge)] bg-[var(--surface)] shadow-2xl">
        <div className="px-6 py-4 border-b border-[var(--line)] flex items-center justify-between bg-[var(--surface-soft)]/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#147c70]/15 text-[#0d645b] flex items-center justify-center">
              <Database size={18} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--text)]">Supabase 학사 DB 연결 설정</h3>
              <p className="text-xs text-[var(--muted)]">학생용 웹앱과 동일한 Supabase 프로젝트를 연결합니다</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[var(--muted)] hover:bg-black/5 hover:text-[var(--text)]"
            aria-label="닫기"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="rounded-2xl bg-[#e3f5f1]/70 border border-[#bce4dc] p-3.5 text-xs text-[#0d645b] space-y-1">
            <p className="font-bold">연결 방법</p>
            <p>
              1. 아래 입력칸에 <strong>Project URL</strong>과 <strong>Anon / Publishable Key</strong>를 입력해 바로 연결
            </p>
            <p>
              2. 또는 <code className="bg-white/80 px-1.5 py-0.5 rounded">.env.local</code> / Vercel 환경변수에{' '}
              <code className="bg-white/80 px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code>,{' '}
              <code className="bg-white/80 px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code> 설정
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">Supabase Project URL</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xxxxxxxxxxxx.supabase.co"
              className="lc-input w-full px-3.5 py-2.5"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--muted)] mb-1.5">
              Supabase Anon / Publishable Key
            </label>
            <input
              type="password"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="sb_publishable_... 또는 eyJhbGciOi..."
              className="lc-input w-full px-3.5 py-2.5"
            />
          </div>

          {feedback && (
            <div
              role="alert"
              className={`rounded-2xl p-3 text-xs flex items-start gap-2 border ${
                feedback.ok
                  ? 'bg-[#e5f7ef] border-[#c8eddc] text-[#0f6848]'
                  : 'bg-[#ffe9ed] border-[#ffcbd5] text-[#8c2434]'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={testing}
              className="lc-btn lc-btn-accent flex-1 py-2.5"
            >
              {testing ? '연결 확인 중…' : '연결 테스트 및 저장'}
            </button>
            {existing.source === 'runtime' && (
              <button
                type="button"
                onClick={() => {
                  clearRuntimeSupabaseConfig();
                  void onCleared();
                }}
                className="lc-btn lc-btn-secondary px-4"
              >
                <Unlink size={14} />
                연결 해제
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudentSyncPanel() {
  const data = useStudentData();
  const isConnected = data.source === 'supabase' || data.source === 'supabase-api';

  if (isConnected && !data.error) {
    return null;
  }

  return (
    <section className="lc-panel mb-5 p-4 text-sm" aria-label="Supabase 학사 데이터 동기화">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-[#fff3d7] text-[#a16a24] border border-[#f5dda6] flex items-center justify-center shrink-0 mt-0.5">
            <Database size={17} />
          </div>
          <div>
            <p className="font-extrabold text-[var(--text)]">
              Supabase 학사 DB · {isConnected ? '동기화 경고' : '연결 필요'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              {data.error ||
                '우측 [Supabase 연결 설정] 버튼을 눌러 Project URL과 Publishable Key를 입력하면 학사 데이터가 즉시 연동됩니다.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={data.openConfigModal} className="lc-btn lc-btn-accent">
            <Settings2 size={14} />
            Supabase 연결 설정
          </button>
          <button
            type="button"
            onClick={() => void data.refresh()}
            disabled={data.loading}
            className="lc-btn lc-btn-secondary"
          >
            <RefreshCw size={14} className={data.loading ? 'animate-spin' : ''} />
            {data.loading ? '확인 중…' : '다시 확인'}
          </button>
        </div>
      </div>
    </section>
  );
}
