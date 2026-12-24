import React, { useEffect, useMemo, useState } from 'react';
import { Database, Search } from 'lucide-react';
import { useStudentData } from '../StudentData';

export default function ModuleAnalytics() {
  const { students, catalog, activeDepartment, openConfigModal } = useStudentData();
  const [department, setDepartment] = useState(
    activeDepartment && activeDepartment !== 'ALL' ? activeDepartment : 'All'
  );
  const [moduleType, setModuleType] = useState('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setDepartment(activeDepartment && activeDepartment !== 'ALL' ? activeDepartment : 'All');
  }, [activeDepartment]);

  const moduleList = useMemo(() => {
    if (catalog.modules.length > 0) return catalog.modules;
    const derived = new Map<
      string,
      {
        moduleId: string;
        deptCode: string;
        departmentName: string;
        college: string;
        moduleName: string;
        moduleType: string;
        totalCredits: number;
        description: string;
        tags: string[];
        industryTrend: string;
        hiringPlan: string;
        colorClass: string;
        courseCodes: string[];
        courseNames: string[];
      }
    >();
    for (const s of students) {
      for (const mp of s.moduleProgressList || []) {
        const key = `${mp.department}::${mp.moduleName}`;
        if (!derived.has(key)) {
          derived.set(key, {
            moduleId: key,
            deptCode: '',
            departmentName: mp.department || s.department,
            college: s.college || '동명대학교',
            moduleName: mp.moduleName,
            moduleType: mp.moduleType || '전공심화',
            totalCredits: (mp.subjects?.length || 4) * 3,
            description: '',
            tags: [],
            industryTrend: '',
            hiringPlan: '',
            colorClass: '',
            courseCodes: [],
            courseNames: (mp.subjects || []).map((sub) => sub.name),
          });
        }
      }
    }
    return Array.from(derived.values());
  }, [catalog.modules, students]);

  const departments = useMemo(
    () => Array.from(new Set(moduleList.map((m) => m.departmentName).filter(Boolean))),
    [moduleList]
  );
  const moduleTypes = useMemo(
    () => Array.from(new Set(moduleList.map((m) => m.moduleType).filter(Boolean))),
    [moduleList]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return moduleList
      .filter(
        (m) =>
          (department === 'All' || m.departmentName === department) &&
          (moduleType === 'All' || m.moduleType === moduleType) &&
          (!q ||
            `${m.moduleName} ${m.departmentName} ${m.courseNames.join(' ')} ${m.tags.join(' ')}`
              .toLowerCase()
              .includes(q))
      )
      .map((m) => {
        let completed = 0;
        let inProgress = 0;
        let recommended = 0;
        for (const s of students) {
          const match = (s.moduleProgressList || []).find(
            (mp) =>
              mp.moduleName === m.moduleName &&
              (!mp.department || mp.department === m.departmentName)
          );
          if (!match) continue;
          if (match.status === 'completed') completed++;
          else if (match.status === 'in_progress') inProgress++;
          else recommended++;
        }
        return { ...m, completed, inProgress, recommended, activeCount: completed + inProgress };
      });
  }, [moduleList, students, department, moduleType, query]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        inProgress: acc.inProgress + r.inProgress,
        completed: acc.completed + r.completed,
        recommended: acc.recommended + r.recommended,
      }),
      { inProgress: 0, completed: 0, recommended: 0 }
    );
  }, [rows]);

  if (moduleList.length === 0) {
    return (
      <div className="lc-panel p-10 text-center">
        <Database className="mx-auto text-[#0d645b] mb-3" size={28} />
        <h2 className="text-lg font-extrabold text-[var(--text)]">
          연동된 모듈 교육과정 데이터가 없습니다
        </h2>
        <p className="text-sm text-[var(--muted)] mt-1">
          Supabase의 <code>academic_modules</code> 및 <code>student_module_progress</code> 테이블을
          연결하면 학과별 모듈 통계가 표시됩니다.
        </p>
        <button type="button" onClick={openConfigModal} className="lc-btn lc-btn-accent mt-4">
          Supabase 연결 설정
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-[fadeIn_0.3s_ease-out]">
      {/* Page Heading */}
      <div className="lc-page-heading">
        <div>
          <p className="lc-kicker">동명대학교 2026 학사 편제 · Supabase 마스터 DB</p>
          <h1 className="lc-title">모듈 교육과정 · 이수 통계</h1>
          <p className="lc-subtitle">
            {departments.length}개 학과 · {moduleList.length}개 모듈 · 교과목{' '}
            {catalog.courses.length}개 · 학생 {students.length}명 기준 집계
          </p>
        </div>
      </div>

      {/* 3-Column Stage Summary Cards (matching .completion-summary) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="lc-panel p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#147c70]" />
            이수 진행 중 (학생-모듈)
          </div>
          <div className="text-3xl font-extrabold text-[var(--text)] mt-1">
            {totals.inProgress}
            <span className="text-sm font-bold text-[var(--muted)] ml-1">건</span>
          </div>
          <p className="text-xs text-[var(--muted)] mt-1">현재 표시 중인 {rows.length}개 모듈 합계</p>
        </div>
        <div className="lc-panel p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#148565]" />
            이수 완료 누적
          </div>
          <div className="text-3xl font-extrabold text-[#0f6848] mt-1">
            {totals.completed}
            <span className="text-sm font-bold text-[var(--muted)] ml-1">건</span>
          </div>
          <p className="text-xs text-[var(--muted)] mt-1">모듈 필수·선택 교과목 충족 완료</p>
        </div>
        <div className="lc-panel p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c7502e]" />
            추천 탐색 모듈
          </div>
          <div className="text-3xl font-extrabold text-[#c7502e] mt-1">
            {totals.recommended}
            <span className="text-sm font-bold text-[var(--muted)] ml-1">건</span>
          </div>
          <p className="text-xs text-[var(--muted)] mt-1">차기 학기 연계 권장 대상</p>
        </div>
      </div>

      {/* Filters */}
      <div className="lc-panel p-4 flex flex-wrap items-center gap-3">
        <select
          aria-label="교육과정 학과"
          className="lc-select h-10 px-3 font-semibold"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        >
          <option value="All">전체 학과</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="모듈 유형"
          className="lc-select h-10 px-3 font-semibold"
          value={moduleType}
          onChange={(e) => setModuleType(e.target.value)}
        >
          <option value="All">전체 유형</option>
          {moduleTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[220px]">
          <input
            aria-label="교육과정 검색"
            className="lc-input w-full h-10 pl-9 pr-3"
            placeholder="모듈명, 학과, 교과목 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Modules Table */}
      <div className="lc-panel overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="lc-table">
            <thead>
              <tr>
                <th className="pl-5">단과대학 / 학과</th>
                <th>모듈명 / 유형</th>
                <th>구성 교과목</th>
                <th>학점</th>
                <th>진행중</th>
                <th>이수완료</th>
                <th className="pr-5">추천</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.moduleId}>
                  <td className="pl-5 align-top">
                    <span className="block text-[11px] text-[var(--muted)]">{m.college}</span>
                    <span className="font-extrabold text-[var(--text)]">{m.departmentName}</span>
                  </td>
                  <td className="align-top max-w-xs">
                    <div className="font-extrabold text-[#0d645b]">{m.moduleName}</div>
                    <div className="text-[11px] text-[var(--muted)] mt-0.5">
                      {m.moduleId} · {m.moduleType}
                    </div>
                    {m.description && (
                      <p className="text-xs text-[var(--muted)] mt-1 line-clamp-2">
                        {m.description}
                      </p>
                    )}
                  </td>
                  <td className="align-top max-w-sm">
                    <div className="flex flex-wrap gap-1">
                      {m.courseNames.map((name, i) => (
                        <span
                          key={`${name}-${i}`}
                          className="px-2 py-0.5 rounded-full bg-[#fffaf3] border border-[var(--line)] text-[var(--text)] text-[11px] font-medium"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="align-top font-extrabold whitespace-nowrap">{m.totalCredits}학점</td>
                  <td className="align-top font-extrabold text-[#147c70]">{m.inProgress}명</td>
                  <td className="align-top font-extrabold text-[#148565]">{m.completed}명</td>
                  <td className="pr-5 align-top text-[var(--muted)] font-semibold">
                    {m.recommended}명
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
