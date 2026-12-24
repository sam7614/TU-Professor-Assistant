import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  MessageSquare,
  Search,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  Clock,
  Database,
  Download,
  ArrowUpRight,
} from 'lucide-react';
import { useStudentData } from '../StudentData';
import { CounselingRecord, Student } from '../types';

interface DashboardProps {
  onOpenStudentModal: (student: Student) => void;
  onViewAllStudents?: () => void;
}

const STAGE_COLORS = ['#147c70', '#c7502e', '#6953a4', '#a16a24'];

const Dashboard: React.FC<DashboardProps> = ({ onOpenStudentModal, onViewAllStudents }) => {
  const {
    allStudents: ALL_STUDENTS,
    students: scopedStudents,
    activeDepartment,
    setActiveDepartment,
    tableCounts,
    openConfigModal,
  } = useStudentData();
  const selectedDept = activeDepartment || 'ALL';
  const [filterMode, setFilterMode] = useState<'all' | 'near-complete' | 'warning' | 'counseling'>('all');
  const [journeyMode, setJourneyMode] = useState<'dept' | 'grade'>(
    selectedDept !== 'ALL' ? 'grade' : 'dept'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setJourneyMode(selectedDept !== 'ALL' ? 'grade' : 'dept');
  }, [selectedDept]);

  const departments = useMemo(
    () => Array.from(new Set(ALL_STUDENTS.map((s) => s.department).filter(Boolean))),
    [ALL_STUDENTS]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.module.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterMode === 'near-complete') return s.progress >= 70;
      if (filterMode === 'warning') return s.status === 'Warning' || s.progress < 30;
      if (filterMode === 'counseling') return s.status === 'Request' || s.status === 'Waiting';
      return true;
    });
  }, [scopedStudents, searchQuery, filterMode]);

  const displayStudents = filteredStudents.slice(0, 8);

  const avgProgress = scopedStudents.length
    ? Math.round(scopedStudents.reduce((sum, s) => sum + s.progress, 0) / scopedStudents.length)
    : 0;

  const avgGpa = useMemo(() => {
    const graded = scopedStudents.filter((s) => (s.gradedCredits || 0) > 0);
    if (graded.length === 0) return 0;
    return Math.round((graded.reduce((sum, s) => sum + s.gpa, 0) / graded.length) * 100) / 100;
  }, [scopedStudents]);

  const completedModulesTotal = useMemo(
    () =>
      scopedStudents.reduce(
        (sum, s) =>
          sum + (s.moduleProgressList || []).filter((m) => m.status === 'completed').length,
        0
      ),
    [scopedStudents]
  );

  const warningCount = scopedStudents.filter(
    (s) => s.status === 'Warning' || s.progress < 30
  ).length;

  const pendingCounselingStudents = scopedStudents.filter(
    (s) => s.status === 'Request' || s.status === 'Waiting'
  ).length;

  // Journey stage breakdown (by department or by grade)
  const journeyStages = useMemo(() => {
    if (journeyMode === 'dept') {
      return departments.map((dept, idx) => {
        const list = ALL_STUDENTS.filter((s) => s.department === dept);
        const rate = list.length
          ? Math.round(list.reduce((sum, s) => sum + s.progress, 0) / list.length)
          : 0;
        const graded = list.filter((s) => (s.gradedCredits || 0) > 0);
        const deptGpa = graded.length
          ? (graded.reduce((sum, s) => sum + s.gpa, 0) / graded.length).toFixed(2)
          : '-';
        return {
          key: dept,
          label: dept,
          rate,
          count: list.length,
          meta: `${list.length}명 · 평균 GPA ${deptGpa}`,
          color: STAGE_COLORS[idx % STAGE_COLORS.length],
          clickableDept: dept,
        };
      });
    }
    return [1, 2, 3, 4].map((grade, idx) => {
      const list = scopedStudents.filter((s) => s.grade === grade);
      const rate = list.length
        ? Math.round(list.reduce((sum, s) => sum + s.progress, 0) / list.length)
        : 0;
      const avgCredits = list.length
        ? Math.round(list.reduce((sum, s) => sum + s.creditsEarned, 0) / list.length)
        : 0;
      return {
        key: `grade-${grade}`,
        label: `${grade}학년`,
        rate,
        count: list.length,
        meta: `${list.length}명 · 평균 이수 ${avgCredits}학점`,
        color: STAGE_COLORS[idx % STAGE_COLORS.length],
        clickableDept: null as string | null,
      };
    });
  }, [journeyMode, departments, ALL_STUDENTS, scopedStudents]);

  // Stacked vertical chart columns (Grade 1~4 stacked by progress tier)
  const chartColumns = useMemo(() => {
    const cols = [1, 2, 3, 4].map((grade) => {
      const list = scopedStudents.filter((s) => s.grade === grade);
      const completed = list.filter((s) => s.progress >= 70).length;
      const active = list.filter((s) => s.progress >= 30 && s.progress < 70).length;
      const initial = list.filter((s) => s.progress < 30).length;
      return {
        label: `${grade}학년`,
        total: list.length,
        completed,
        active,
        initial,
      };
    });
    const maxTotal = Math.max(1, ...cols.map((c) => c.total));
    return { cols, maxTotal };
  }, [scopedStudents]);

  const recentCounseling = useMemo(() => {
    const items: { record: CounselingRecord; student: Student }[] = [];
    for (const student of scopedStudents) {
      for (const record of student.counselingRecords || []) {
        items.push({ record, student });
      }
    }
    items.sort((a, b) => {
      const priority = (status: CounselingRecord['status']) =>
        status === '접수' ? 0 : status === '진행중' ? 1 : 2;
      const diff = priority(a.record.status) - priority(b.record.status);
      if (diff !== 0) return diff;
      return (b.record.requestedDate || '').localeCompare(a.record.requestedDate || '');
    });
    return items.slice(0, 6);
  }, [scopedStudents]);

  const handleQuickCsv = () => {
    const headers = ['학번', '이름', '학과', '학년', '주력모듈', '모듈진도(%)', '이수학점', '평점', '상태'];
    const esc = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const rows = scopedStudents.map((s) =>
      [s.studentId, s.name, s.department, s.grade, s.module, s.progress, s.creditsEarned, s.gpa, s.status]
        .map(esc)
        .join(',')
    );
    const blob = new Blob(['\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tu-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (ALL_STUDENTS.length === 0) {
    return (
      <div className="lc-panel p-10 text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-[#e3f5f1] text-[#0d645b] border border-[#bce4dc] flex items-center justify-center mb-4">
          <Database size={26} />
        </div>
        <h2 className="text-xl font-extrabold text-[var(--text)]">Supabase 학사 데이터를 연결해 주세요</h2>
        <p className="text-sm text-[var(--muted)] mt-2 max-w-lg mx-auto leading-relaxed">
          상단 <strong>[Supabase 연결]</strong> 버튼에서 Project URL과 Publishable Key를 입력하면
          학생 학적·수강내역·모듈 이수·상담 기록이 즉시 표시됩니다.
        </p>
        <button type="button" onClick={openConfigModal} className="lc-btn lc-btn-accent mt-6 px-6 py-2.5">
          Supabase 연결 설정 열기
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-[fadeIn_0.3s_ease-out]">
      {/* Page Heading & Quick Scope Tools */}
      <div className="lc-page-heading">
        <div>
          <p className="lc-kicker">
            동명대학교 {selectedDept === 'ALL' ? '전체 학과 통합' : selectedDept} · 2026-1학기
          </p>
          <h1 className="lc-title">
            {selectedDept === 'ALL' ? '교수자 운영 대시보드' : `${selectedDept} 운영 대시보드`}
          </h1>
          <p className="lc-subtitle">
            Supabase 학사 DB 실시간 연동 · 지도 학생 {scopedStudents.length}명 · 수강내역{' '}
            {(tableCounts?.enrollments ?? 0).toLocaleString()}건 · 모듈 {tableCounts?.modules ?? 0}개
          </p>
        </div>

        <div className="grid grid-cols-[minmax(150px,1fr)_auto_auto] items-center gap-2 p-2.5 rounded-[18px] border border-[var(--glass-edge)] bg-[#fff7eb]/70 min-w-[280px] max-w-full">
          <label className="col-span-3 text-[11px] font-extrabold text-[var(--muted)] ml-1">
            담당 학과 전환 · 빠른 내보내기
          </label>
          <select
            aria-label="대시보드 학과 필터"
            value={selectedDept}
            onChange={(e) => setActiveDepartment(e.target.value)}
            className="lc-select h-10 px-3 font-semibold"
          >
            <option value="ALL">전체 학과 ({ALL_STUDENTS.length}명)</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleQuickCsv}
            className="lc-btn lc-btn-secondary h-10 w-10 p-0"
            title="CSV 다운로드"
            aria-label="CSV 다운로드"
          >
            <Download size={16} />
          </button>
          <button
            type="button"
            onClick={onViewAllStudents}
            className="lc-btn h-10 px-4 whitespace-nowrap"
          >
            전체 명단
            <ArrowUpRight size={14} />
          </button>
        </div>
      </div>

      {/* 3-Column Operations Overview */}
      <section className="grid grid-cols-1 xl:grid-cols-[1.12fr_1fr_1.06fr] gap-4">
        {/* Col 1: 2x2 Summary KPI Grid (Hero Teal + 3 Warm Glass Tiles) */}
        <div className="lc-panel p-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`lc-stat lc-stat-hero ${filterMode === 'all' ? 'is-active' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold text-white/90">
              <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                <Users size={15} />
              </span>
              총 지도 학생
            </span>
            <strong className="text-[clamp(26px,2.4vw,38px)] font-extrabold leading-none tracking-tight">
              {scopedStudents.length}
              <small className="text-sm font-bold ml-1 opacity-85">명</small>
            </strong>
            <span className="text-[11px] text-white/80">
              {selectedDept === 'ALL' ? `${departments.length}개 학과 전체` : selectedDept}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode(filterMode === 'near-complete' ? 'all' : 'near-complete')}
            className={`lc-stat ${filterMode === 'near-complete' ? 'is-active' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]">
              <span className="w-7 h-7 rounded-full bg-[#e5f7ef] text-[#148565] flex items-center justify-center">
                <TrendingUp size={15} />
              </span>
              평균 모듈 이수율
            </span>
            <strong className="text-[clamp(26px,2.4vw,38px)] font-extrabold leading-none tracking-tight text-[var(--text)]">
              {avgProgress}
              <small className="text-sm font-bold ml-0.5 text-[var(--muted)]">%</small>
            </strong>
            <div className="flex items-center gap-2">
              <div className="lc-progress flex-1">
                <span style={{ width: `${avgProgress}%`, background: '#148565' }} />
              </div>
              <small className="text-[10.5px] font-bold text-[var(--muted)]">70%+ 보기</small>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode(filterMode === 'warning' ? 'all' : 'warning')}
            className={`lc-stat ${filterMode === 'warning' ? 'is-active' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]">
              <span className="w-7 h-7 rounded-full bg-[#ffe9ed] text-[#b92e3e] flex items-center justify-center">
                <AlertCircle size={15} />
              </span>
              집중 관리 대상
            </span>
            <strong className="text-[clamp(26px,2.4vw,38px)] font-extrabold leading-none tracking-tight text-[#b92e3e]">
              {warningCount}
              <small className="text-sm font-bold ml-1 text-[var(--muted)]">명</small>
            </strong>
            <span className="text-[11px] text-[var(--muted)]">평점·진도 점검 필요</span>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode(filterMode === 'counseling' ? 'all' : 'counseling')}
            className={`lc-stat ${filterMode === 'counseling' ? 'is-active' : ''}`}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]">
              <span className="w-7 h-7 rounded-full bg-[#fff3d7] text-[#c7502e] flex items-center justify-center">
                <Clock size={15} />
              </span>
              상담 접수 · 진행
            </span>
            <strong className="text-[clamp(26px,2.4vw,38px)] font-extrabold leading-none tracking-tight text-[#c7502e]">
              {pendingCounselingStudents}
              <small className="text-sm font-bold ml-1 text-[var(--muted)]">명</small>
            </strong>
            <span className="text-[11px] text-[var(--muted)]">클릭하여 대상 필터</span>
          </button>
        </div>

        {/* Col 2: Academic Stage / Module Progress Journey Panel */}
        <div className="lc-panel flex flex-col overflow-hidden">
          <div className="lc-panel-header py-3.5">
            <div>
              <h2 className="lc-panel-title">이수 단계 · 학과별 진도</h2>
              <p className="lc-panel-subtitle">항목 클릭 시 해당 범위로 전환</p>
            </div>
            <div className="lc-segment">
              <button
                type="button"
                onClick={() => setJourneyMode('dept')}
                className={`lc-segment-btn ${journeyMode === 'dept' ? 'is-active' : ''}`}
              >
                학과별
              </button>
              <button
                type="button"
                onClick={() => setJourneyMode('grade')}
                className={`lc-segment-btn ${journeyMode === 'grade' ? 'is-active' : ''}`}
              >
                학년별
              </button>
            </div>
          </div>

          <div className="p-3 space-y-2 flex-1">
            {journeyStages.map((stage) => (
              <button
                key={stage.key}
                type="button"
                onClick={() => {
                  if (stage.clickableDept) {
                    setActiveDepartment(
                      selectedDept === stage.clickableDept ? 'ALL' : stage.clickableDept
                    );
                  }
                }}
                className={`w-full text-left p-2.5 rounded-xl transition border ${
                  stage.clickableDept && selectedDept === stage.clickableDept
                    ? 'bg-[#fffdfa] border-[var(--primary)] shadow-sm'
                    : 'bg-[#fffaf3]/60 border-transparent hover:bg-[#fffdfa] hover:border-[var(--line)]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <span className="text-[13px] font-extrabold text-[var(--text)] truncate">
                    {stage.label}
                  </span>
                  <span className="text-base font-extrabold shrink-0" style={{ color: stage.color }}>
                    {stage.rate}%
                  </span>
                </div>
                <div className="lc-progress h-[6px]">
                  <span style={{ width: `${stage.rate}%`, background: stage.color }} />
                </div>
                <p className="text-[11px] text-[var(--muted)] mt-1">{stage.meta}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 px-4 py-3 border-t border-[var(--line)] bg-[#fffaf3]/40">
            <div>
              <span className="block text-[11px] font-extrabold text-[var(--muted)]">평균 누적 평점</span>
              <strong className="text-sm font-extrabold text-[var(--text)]">
                {avgGpa > 0 ? `${avgGpa.toFixed(2)} / 4.50` : '미산출'}
              </strong>
            </div>
            <div>
              <span className="block text-[11px] font-extrabold text-[var(--muted)]">모듈 이수 완료</span>
              <strong className="text-sm font-extrabold text-[#0d645b]">
                {completedModulesTotal}건
              </strong>
            </div>
          </div>
        </div>

        {/* Col 3: Warm Stacked Column Distribution Panel */}
        <div className="lc-panel flex flex-col">
          <div className="lc-panel-header py-3.5">
            <div>
              <h2 className="lc-panel-title">학년별 모듈 이수 분포</h2>
              <p className="lc-panel-subtitle">진도 구간별 학생 수 누적</p>
            </div>
          </div>

          <div className="flex-1 flex flex-col gap-3 m-2.5 p-3.5 rounded-[15px] bg-[#fffaf3]/65">
            <div className="flex flex-wrap justify-end gap-3 text-[11px] font-semibold text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#147c70]" />
                우수 (70%+)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#c7502e]" />
                진행중 (30~69%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-[3px]"
                  style={{
                    background:
                      'repeating-linear-gradient(135deg, #d3b295 0 3px, #edd9c5 3px 6px)',
                  }}
                />
                초기 (30% 미만)
              </span>
            </div>

            <div className="flex-1 grid grid-cols-4 gap-3 items-end min-h-[168px] pt-3 px-2 border-b border-[var(--line)]">
              {chartColumns.cols.map((col, idx) => {
                const hCompleted = Math.round((col.completed / chartColumns.maxTotal) * 140);
                const hActive = Math.round((col.active / chartColumns.maxTotal) * 140);
                const hInitial = Math.round((col.initial / chartColumns.maxTotal) * 140);
                return (
                  <div key={col.label} className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-extrabold text-[var(--muted)]">
                      {col.total}명
                    </span>
                    <div
                      className="lc-bar-rise w-8 sm:w-9 rounded-t-lg overflow-hidden flex flex-col justify-end shadow-sm"
                      style={{ animationDelay: `${idx * 65}ms` }}
                      title={`${col.label}: 우수 ${col.completed}명, 진행 ${col.active}명, 초기 ${col.initial}명`}
                    >
                      {hInitial > 0 && (
                        <div
                          style={{
                            height: `${Math.max(6, hInitial)}px`,
                            background:
                              'repeating-linear-gradient(135deg, #d3b295 0 3px, #edd9c5 3px 6px)',
                          }}
                        />
                      )}
                      {hActive > 0 && (
                        <div
                          style={{ height: `${Math.max(6, hActive)}px`, background: '#c7502e' }}
                        />
                      )}
                      {hCompleted > 0 && (
                        <div
                          style={{ height: `${Math.max(6, hCompleted)}px`, background: '#147c70' }}
                        />
                      )}
                    </div>
                    <span className="text-xs font-bold text-[var(--text)] pb-1">{col.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center text-[11px] text-[var(--muted)]">
              <span>전체 {scopedStudents.length}명 기준</span>
              <span className="font-bold text-[#0d645b]">
                70%+ 우수 {scopedStudents.filter((s) => s.progress >= 70).length}명
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom 2-Column Operations Workspace: Student Table + Counseling Worklist */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Left: Operations Student Table */}
        <div className="xl:col-span-2 lc-panel overflow-hidden flex flex-col">
          <div className="lc-panel-header">
            <div>
              <h2 className="lc-panel-title">학생별 모듈 이수 현황</h2>
              <p className="lc-panel-subtitle">
                행 클릭 시 수강 교과목·자기설계안·실시간 상담 기록 모달이 열립니다
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="이름·학번 검색"
                  className="lc-input pl-8 pr-3 py-1.5 w-44"
                />
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                />
              </div>
              <select
                aria-label="학생 현황 필터"
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as typeof filterMode)}
                className="lc-select py-1.5 px-3 font-semibold"
              >
                <option value="all">전체 보기</option>
                <option value="near-complete">우수 (70%+)</option>
                <option value="warning">집중 관리</option>
                <option value="counseling">상담 요청·진행</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto flex-1 custom-scrollbar">
            <table className="lc-table">
              <thead>
                <tr>
                  <th className="pl-5">학생 / 학번</th>
                  <th>학과 · 학년</th>
                  <th>주력 모듈</th>
                  <th>모듈 진도</th>
                  <th>최근 상담</th>
                  <th>상태</th>
                  <th className="text-center pr-5">열기</th>
                </tr>
              </thead>
              <tbody>
                {displayStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="cursor-pointer group"
                    onClick={() => onOpenStudentModal(student)}
                  >
                    <td className="pl-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#e3f5f1] border border-[#bce4dc] text-[#0d645b] flex items-center justify-center text-xs font-extrabold shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-extrabold text-[var(--text)] group-hover:text-[#0d645b] transition-colors">
                            {student.name}
                          </div>
                          <div className="text-[11px] text-[var(--muted)] font-mono">
                            {student.studentId}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-bold text-[var(--text)]">{student.department}</div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {student.grade}학년 · GPA {student.gradedCredits ? student.gpa.toFixed(2) : '-'}
                      </div>
                    </td>
                    <td>
                      <span className="lc-badge lc-badge-teal">{student.module}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5 min-w-[116px]">
                        <div className="lc-progress flex-1 h-[7px]">
                          <span
                            style={{
                              width: `${student.progress}%`,
                              background:
                                student.progress < 30
                                  ? '#b92e3e'
                                  : student.progress < 65
                                    ? '#c7502e'
                                    : '#147c70',
                            }}
                          />
                        </div>
                        <span className="text-xs font-extrabold w-8 text-right text-[var(--text)]">
                          {student.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="text-xs text-[var(--muted)]">{student.lastConsultation || '-'}</td>
                    <td>
                      {student.status === 'Good' && (
                        <span className="lc-badge lc-badge-success">양호</span>
                      )}
                      {student.status === 'Warning' && (
                        <span className="lc-badge lc-badge-danger">상담필요</span>
                      )}
                      {student.status === 'Waiting' && (
                        <span className="lc-badge lc-badge-teal">상담진행</span>
                      )}
                      {student.status === 'Request' && (
                        <span className="lc-badge lc-badge-warning">상담요청</span>
                      )}
                    </td>
                    <td className="pr-5 text-center">
                      <span className="inline-flex p-1.5 rounded-full text-[var(--muted)] group-hover:bg-[var(--primary-soft)] group-hover:text-[var(--primary)] transition">
                        <ChevronRight size={16} />
                      </span>
                    </td>
                  </tr>
                ))}
                {displayStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-[var(--muted)] text-sm">
                      조건에 해당하는 학생이 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="p-3.5 border-t border-[var(--line)] bg-[#fffaf3]/40 text-center">
            <button
              type="button"
              onClick={onViewAllStudents}
              className="text-xs font-extrabold text-[var(--primary)] hover:text-[#147c70] transition"
            >
              전체 학생 명단 보기 ({filteredStudents.length}명) →
            </button>
          </div>
        </div>

        {/* Right: Live Counseling Worklist */}
        <div className="lc-panel flex flex-col overflow-hidden">
          <div className="lc-panel-header">
            <div>
              <h2 className="lc-panel-title">상담 요청 · 지도 워크리스트</h2>
              <p className="lc-panel-subtitle">Supabase 실시간 상담 큐</p>
            </div>
            <span className="lc-badge lc-badge-teal">{recentCounseling.length}건</span>
          </div>

          <div className="p-3.5 space-y-2.5 flex-1 overflow-y-auto custom-scrollbar">
            {recentCounseling.length === 0 ? (
              <p className="text-xs text-[var(--muted)] py-8 text-center">등록된 상담 이력이 없습니다.</p>
            ) : (
              recentCounseling.map(({ record, student }) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => onOpenStudentModal(student)}
                  className="w-full text-left p-3 rounded-[14px] bg-[#fffaf3]/85 border border-[var(--line)] hover:border-[var(--primary)] hover:bg-[#fffdfa] transition flex gap-3 items-start"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      record.status === '접수'
                        ? 'bg-[#fff3d7] text-[#a16a24]'
                        : record.status === '진행중'
                          ? 'bg-[#e3f5f1] text-[#0d645b]'
                          : 'bg-[#e5f7ef] text-[#0f6848]'
                    }`}
                  >
                    <MessageSquare size={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs font-extrabold text-[var(--text)] truncate">
                        {student.name} · {student.department}
                      </strong>
                      <span
                        className={`lc-badge text-[10px] py-0.5 px-2 shrink-0 ${
                          record.status === '접수'
                            ? 'lc-badge-warning'
                            : record.status === '진행중'
                              ? 'lc-badge-teal'
                              : 'lc-badge-success'
                        }`}
                      >
                        {record.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[var(--text)] truncate mt-1">
                      {record.title}
                    </p>
                    <p className="text-[11px] text-[var(--muted)] line-clamp-1 mt-0.5">
                      {record.content}
                    </p>
                    <span className="block text-[10px] text-[var(--muted)] mt-1">
                      {record.requestedDate}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
