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
} from 'lucide-react';
import type {
  AcademicCatalog,
  ChartData,
  CounselingRecord,
  NetworkLink,
  NetworkNode,
  Student,
} from './types';
import {
  clearRuntimeSupabaseConfig,
  createProfessorCounselingRecord,
  getSupabaseClient,
  getSupabaseConfig,
  saveRuntimeSupabaseConfig,
  testSupabaseConnection,
  updateProfessorCounselingStatus,
} from './services/supabaseClient';
import {
  fetchSupabaseAcademicSnapshot,
  SupabaseDataError,
  type SupabaseAcademicSnapshot,
} from '../server/supabase-source';

export const SYNC_INTERVAL_MS = 60000;

const CHART_PALETTE = ['#2563eb', '#9333ea', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#6366f1'];

const EMPTY_CATALOG: AcademicCatalog = {
  departments: [],
  courses: [],
  modules: [],
};

type SyncSource = 'supabase' | 'supabase-api' | 'unconfigured';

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
  students: Student[];
  catalog: AcademicCatalog;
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
};

const Context = createContext<DataValue | null>(null);

function extractHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export function StudentDataProvider({ children }: { children: React.ReactNode }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalog>(EMPTY_CATALOG);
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

  const applySnapshot = useCallback(
    (
      snapshot: SupabaseAcademicSnapshot,
      source: 'supabase' | 'supabase-api',
      supabaseHost: string | null
    ) => {
      const changed = revisionRef.current !== snapshot.revision;
      if (changed || students.length === 0) {
        setStudents(snapshot.students);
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
    [students.length]
  );

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    const id = ++requestId.current;
    const controller = new AbortController();
    inflight.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 25000);
    setSync((state) => ({ ...state, loading: true }));

    try {
      // 1순위: 클라이언트 Supabase 직접 연결 (VITE_SUPABASE_* 또는 브라우저 설정 모달)
      const client = getSupabaseClient();
      const cfg = getSupabaseConfig();
      if (client && cfg.url) {
        const snapshot = await fetchSupabaseAcademicSnapshot(client);
        if (id !== requestId.current) return;
        applySnapshot(snapshot, 'supabase', extractHost(cfg.url));
        return;
      }

      // 2순위: 서버 환경변수(Vercel / 로컬 .env)로 연결된 /api/students 엔드포인트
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
      setStudents((prev) =>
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
      setStudents((prev) =>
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

  const views = useMemo(() => {
    const deptCounts = new Map<string, number>();
    for (const s of students) {
      const key = s.department || '미지정';
      deptCounts.set(key, (deptCounts.get(key) || 0) + 1);
    }
    const chartData: ChartData[] = Array.from(deptCounts.entries()).map(([name, count], idx) => ({
      name: name.length > 8 ? `${name.slice(0, 7)}…` : name,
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
      students,
      catalog,
      ...views,
      canWrite,
      refresh,
      openConfigModal: () => setIsConfigOpen(true),
      addCounseling,
      updateCounselingStatus,
    }),
    [sync, students, catalog, views, canWrite, refresh, addCounseling, updateCounselingStatus]
  );

  return (
    <Context.Provider value={value}>
      {children}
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
            setStudents([]);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <Database size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Supabase 학사 DB 연결 설정</h3>
              <p className="text-xs text-slate-500">학생용 웹앱과 동일한 Supabase 프로젝트를 연결합니다</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="닫기"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="rounded-xl bg-blue-50 border border-blue-100 p-3.5 text-xs text-blue-900 space-y-1">
            <p className="font-bold">연결 방법 (2가지 중 선택)</p>
            <p>1. 아래 입력칸에 <strong>Project URL</strong>과 <strong>Anon/Publishable Key</strong>를 입력해 바로 연결 (현재 브라우저 저장)</p>
            <p>
              2. 프로젝트 루트의 <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200">.env.local</code> 또는 Vercel 환경변수에{' '}
              <code className="bg-white px-1 py-0.5 rounded border border-blue-200">VITE_SUPABASE_URL</code>,{' '}
              <code className="bg-white px-1 py-0.5 rounded border border-blue-200">VITE_SUPABASE_ANON_KEY</code> 설정
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Supabase Project URL</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xxxxxxxxxxxx.supabase.co"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Supabase Anon / Publishable Key
            </label>
            <input
              type="password"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="sb_publishable_... 또는 eyJhbGciOi..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {feedback && (
            <div
              role="alert"
              className={`rounded-xl p-3 text-xs flex items-start gap-2 border ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.ok ? <CheckCircle2 size={15} className="shrink-0 mt-0.5" /> : <AlertCircle size={15} className="shrink-0 mt-0.5" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={testing}
              className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 font-bold text-sm transition disabled:opacity-50"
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
                className="rounded-xl border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 px-4 py-2.5 text-xs font-semibold text-slate-600 flex items-center gap-1.5 transition"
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

  return (
    <section
      className={`mb-5 rounded-2xl border p-4 text-sm transition-colors ${
        isConnected
          ? 'border-emerald-200 bg-white shadow-sm'
          : 'border-amber-200 bg-amber-50/70 shadow-sm'
      }`}
      aria-label="Supabase 학사 데이터 동기화"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-xl mt-0.5 ${
              isConnected ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-100 text-amber-700'
            }`}
          >
            <Database size={18} />
          </div>
          <div>
            <p className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
              <span>
                Supabase 학사 DB ·{' '}
                {isConnected ? (
                  <span className="text-emerald-700">실시간 연결됨</span>
                ) : (
                  <span className="text-amber-800">연결 필요</span>
                )}
              </span>
              {isConnected && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  학생 {data.students.length}명
                </span>
              )}
              {data.tableCounts && (
                <span className="text-xs font-normal text-slate-500">
                  학과 {data.tableCounts.departments} · 교과목 {data.tableCounts.courses} · 모듈{' '}
                  {data.tableCounts.modules} · 수강내역 {data.tableCounts.enrollments.toLocaleString()}건 · 상담{' '}
                  {data.tableCounts.counselingRecords}건
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {isConnected
                ? `연결 호스트: ${data.supabaseHost || 'Supabase'} · 화면이 열려 있으면 60초마다 자동 동기화됩니다${
                    data.canWrite ? ' · 상담 기록 실시간 저장 가능' : ''
                  }`
                : '기존 구글시트 대신 선생님 Supabase의 학사 데이터(students, student_enrollments, academic_modules 등)를 연결합니다. 우측 [Supabase 연결 설정]을 눌러 URL과 Key를 입력하세요.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={data.openConfigModal}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 transition ${
              isConnected
                ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
            }`}
          >
            <Settings2 size={14} />
            Supabase 연결 설정
          </button>
          <button
            type="button"
            onClick={() => void data.refresh()}
            disabled={data.loading}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50 transition"
          >
            <RefreshCw size={14} className={data.loading ? 'animate-spin' : ''} />
            {data.loading ? '동기화 중…' : '지금 동기화'}
          </button>
        </div>
      </div>

      {isConnected && (
        <p className="mt-2.5 text-[11px] text-slate-500" aria-live="polite">
          최근 확인: {data.lastChecked ? new Date(data.lastChecked).toLocaleString('ko-KR') : '아직 없음'} ·
          마지막 반영: {data.lastApplied ? new Date(data.lastApplied).toLocaleString('ko-KR') : '아직 없음'}
        </p>
      )}

      {data.error && (
        <p role="alert" className="mt-2.5 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          {data.error}
        </p>
      )}
    </section>
  );
}
