import React, { useMemo, useState } from 'react';
import { Database } from 'lucide-react';
import { useStudentData } from '../StudentData';

export default function ModuleAnalytics() {
  const { students, catalog, openConfigModal } = useStudentData();
  const [department, setDepartment] = useState('All');
  const [moduleType, setModuleType] = useState('All');
  const [query, setQuery] = useState('');

  // Fallback module list derived from student_module_progress if academic_modules master is empty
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
            colorClass: 'bg-blue-100 text-blue-800',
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

  if (moduleList.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-sm">
        <Database className="mx-auto text-emerald-600 mb-3" size={28} />
        <h2 className="text-lg font-bold text-slate-900">연동된 모듈 교육과정 데이터가 없습니다</h2>
        <p className="text-sm text-slate-500 mt-1">
          Supabase의 <code>academic_modules</code> 및 <code>student_module_progress</code> 테이블을 연결하면
          학과별 모듈 통계가 표시됩니다.
        </p>
        <button
          type="button"
          onClick={openConfigModal}
          className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
        >
          Supabase 연결 설정
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900">동명대학교 모듈 교육과정 · 이수 통계</h2>
      <p className="mt-1.5 text-sm text-slate-600">
        Supabase 학사 편제 DB 연동 · {departments.length}개 학과 · {moduleList.length}개 모듈 · 교과목{' '}
        {catalog.courses.length}개 · 학생 {students.length}명 기준 집계
      </p>

      <div className="my-5 flex flex-wrap gap-3">
        <select
          aria-label="교육과정 학과"
          className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm"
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
          className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm"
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

        <input
          aria-label="교육과정 검색"
          className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm min-w-[220px]"
          placeholder="모듈명, 학과, 교과목 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <p className="mb-3 text-xs text-slate-500">표시 모듈 {rows.length}개</p>

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="whitespace-nowrap p-3.5">단과대학 / 학과</th>
              <th className="whitespace-nowrap p-3.5">모듈명 / 유형</th>
              <th className="whitespace-nowrap p-3.5">구성 교과목</th>
              <th className="whitespace-nowrap p-3.5">학점</th>
              <th className="whitespace-nowrap p-3.5">진행중</th>
              <th className="whitespace-nowrap p-3.5">이수완료</th>
              <th className="whitespace-nowrap p-3.5">추천</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((m) => (
              <tr key={m.moduleId} className="hover:bg-slate-50/70">
                <td className="p-3.5 align-top">
                  <span className="block text-xs text-slate-500">{m.college}</span>
                  <span className="font-semibold text-slate-900">{m.departmentName}</span>
                </td>
                <td className="p-3.5 align-top max-w-xs">
                  <div className="font-bold text-blue-900">{m.moduleName}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {m.moduleId} · {m.moduleType}
                  </div>
                  {m.description && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{m.description}</p>
                  )}
                </td>
                <td className="p-3.5 align-top max-w-sm">
                  <div className="flex flex-wrap gap-1">
                    {m.courseNames.map((name, i) => (
                      <span
                        key={`${name}-${i}`}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="p-3.5 align-top font-semibold whitespace-nowrap">{m.totalCredits}학점</td>
                <td className="p-3.5 align-top font-bold text-blue-600">{m.inProgress}명</td>
                <td className="p-3.5 align-top font-bold text-emerald-600">{m.completed}명</td>
                <td className="p-3.5 align-top text-slate-500">{m.recommended}명</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
