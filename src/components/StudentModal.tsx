import React, { useRef, useState } from 'react';
import { CounselingRecord, Student } from '../types';
import { useStudentData } from '../StudentData';
import {
  X,
  Printer,
  Bot,
  Calendar,
  Send,
  CheckCircle2,
  TrendingUp,
  FileText,
  Network,
  AlertCircle,
  BookOpen,
  Layers,
  ShoppingBag,
} from 'lucide-react';

interface StudentModalProps {
  student: Student;
  onClose: () => void;
  onPrint: () => void;
}

const DEGREE_LABELS: Record<string, string> = {
  self_module: '자기설계 모듈',
  double: '복수전공',
  minor: '부전공',
  self_major: '자기설계전공',
  saved: '관심 모듈',
};

const StudentModal: React.FC<StudentModalProps> = ({ student, onClose, onPrint }) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const { addCounseling, updateCounselingStatus, canWrite } = useStudentData();

  const [rightTab, setRightTab] = useState<'counseling' | 'enrollments' | 'plans'>('counseling');
  const [titleInput, setTitleInput] = useState('');
  const [contentInput, setContentInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
      onClose();
    }
  };

  const handleSaveCounseling = async () => {
    if (!contentInput.trim()) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      await addCounseling(
        student.studentId,
        titleInput.trim() || '교수 지도 상담 기록',
        contentInput.trim(),
        '완료'
      );
      setTitleInput('');
      setContentInput('');
      setSaveFeedback({ ok: true, text: '상담 기록이 Supabase에 저장되었습니다.' });
    } catch (err) {
      setSaveFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '상담 기록 저장 중 오류가 발생했습니다.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangeStatus = async (
    recordId: string,
    nextStatus: CounselingRecord['status']
  ) => {
    try {
      await updateCounselingStatus(student.studentId, recordId, nextStatus);
      setSaveFeedback({ ok: true, text: `상담 상태가 '${nextStatus}'(으)로 변경되었습니다.` });
    } catch (err) {
      setSaveFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '상태 변경에 실패했습니다.',
      });
    }
  };

  const enrollments = student.enrollments || [];
  const moduleProgressList = student.moduleProgressList || [];
  const counselingRecords = student.counselingRecords || [];
  const curriculumPlans = student.curriculumPlans || [];
  const cartItems = student.cartItems || [];

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex justify-center items-center p-4 backdrop-blur-sm transition-opacity print:hidden"
      onClick={handleBackdropClick}
    >
      <div
        ref={modalRef}
        className="bg-white w-full max-w-6xl h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row animate-[fadeIn_0.3s_ease-out]"
      >
        {/* Left Panel: Academic Profile & Module Progress */}
        <div className="w-full md:w-1/3 bg-gray-50 border-r border-gray-100 p-6 overflow-y-auto custom-scrollbar">
          <div className="text-center mb-6">
            <div
              className={`w-20 h-20 ${student.avatarColor} rounded-full mx-auto mb-3 flex items-center justify-center text-2xl font-bold text-gray-700 shadow-inner`}
            >
              {student.name.charAt(0)}
            </div>
            <h2 className="text-xl font-bold text-gray-900">{student.name}</h2>
            <p className="text-gray-500 text-xs mt-1">
              {student.studentId} · {student.college} · {student.department}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className="px-2.5 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full border border-blue-200">
                {student.grade}학년 ({student.admissionYear || '-'}학번)
              </span>
              <span className="px-2.5 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full border border-green-200">
                {student.enrollmentStatus || '재학'}
              </span>
            </div>
          </div>

          <div className="space-y-5">
            {/* Academic Summary */}
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
              <h4 className="font-bold text-gray-800 mb-3 text-sm">학업 성취 요약 (Supabase)</h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-[11px] text-gray-500 mb-0.5">누적 평점</p>
                  <p className="text-lg font-bold text-blue-600">
                    {student.gradedCredits ? student.gpa.toFixed(2) : '-'}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-[11px] text-gray-500 mb-0.5">이수 학점</p>
                  <p className="text-lg font-bold text-gray-800">
                    {student.creditsEarned}
                    <span className="text-[10px] text-gray-400">/{student.totalCredits}</span>
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-[11px] text-gray-500 mb-0.5">수강 중</p>
                  <p className="text-lg font-bold text-emerald-600">{student.takingCredits ?? 0}</p>
                </div>
              </div>
              <div className="mt-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600">졸업 목표 학점 달성률</span>
                  <span className="font-bold text-blue-600">{student.generalProgress}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-blue-600 h-full rounded-full"
                    style={{ width: `${student.generalProgress}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Student Profile (2차 입력) */}
            {student.profile && (
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm space-y-2 text-xs">
                <h4 className="font-bold text-gray-800 text-sm">학생 진로 · 흥미 프로필</h4>
                <div>
                  <span className="font-semibold text-gray-500">희망 진로: </span>
                  <span className="text-gray-900 font-semibold">{student.profile.careerGoal || '-'}</span>
                </div>
                {student.profile.interests && (
                  <div>
                    <span className="font-semibold text-gray-500">관심 분야: </span>
                    <span className="text-gray-700">{student.profile.interests}</span>
                  </div>
                )}
                {student.profile.aptitude && (
                  <div>
                    <span className="font-semibold text-gray-500">적성/강점: </span>
                    <span className="text-gray-700">{student.profile.aptitude}</span>
                  </div>
                )}
                {student.profile.memo && (
                  <div>
                    <span className="font-semibold text-gray-500">학생 메모: </span>
                    <span className="text-gray-700">{student.profile.memo}</span>
                  </div>
                )}
              </div>
            )}

            {/* Module Progress List */}
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
              <h4 className="font-bold text-gray-800 mb-3 text-sm">
                모듈 이수 현황 ({moduleProgressList.length}건)
              </h4>
              {moduleProgressList.length === 0 ? (
                <p className="text-xs text-gray-400">등록된 모듈 이수 현황이 없습니다.</p>
              ) : (
                <div className="space-y-3">
                  {moduleProgressList.map((mod, idx) => (
                    <div
                      key={`${mod.moduleName}-${idx}`}
                      className="border border-gray-100 rounded-lg p-3 bg-gray-50/60"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold text-gray-900">{mod.moduleName}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            mod.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : mod.status === 'in_progress'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {mod.status === 'completed'
                            ? '이수완료'
                            : mod.status === 'in_progress'
                              ? '진행중'
                              : '추천'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {(mod.subjects || []).map((sub, sIdx) => (
                          <span
                            key={`${sub.name}-${sIdx}`}
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${
                              sub.status === 'completed'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : sub.status === 'taking'
                                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                                  : 'bg-white border-gray-200 text-gray-500'
                            }`}
                          >
                            {sub.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Print Button */}
            <button
              onClick={onPrint}
              className="w-full py-3 bg-gray-900 text-white rounded-xl hover:bg-gray-800 flex justify-center items-center gap-2 text-sm font-semibold transition shadow-md active:scale-[0.98]"
            >
              <Printer size={16} />
              상담 자료 출력 (PDF)
            </button>
          </div>
        </div>

        {/* Right Panel: Counseling / Enrollments / Student Plans */}
        <div className="w-full md:w-2/3 flex flex-col bg-white">
          <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-white sticky top-0 z-20">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRightTab('counseling')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  rightTab === 'counseling'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Bot size={14} />
                상담 브리핑 · 기록 ({counselingRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('enrollments')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  rightTab === 'enrollments'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <BookOpen size={14} />
                수강·이수 교과목 ({enrollments.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('plans')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  rightTab === 'plans'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Layers size={14} />
                학생 설계안 · 신청 ({curriculumPlans.length + cartItems.length})
              </button>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-full transition"
              aria-label="닫기"
            >
              <X size={22} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar bg-gray-50/50 p-6">
            {rightTab === 'counseling' && (
              <div className="space-y-6">
                {/* Briefing Card */}
                <div className="bg-white rounded-xl border border-indigo-100 shadow-sm overflow-hidden">
                  <div className="bg-indigo-50/50 px-4 py-3 border-b border-indigo-100 flex items-center gap-2">
                    <div className="bg-indigo-100 p-1.5 rounded-lg text-indigo-600">
                      <Bot size={16} />
                    </div>
                    <h4 className="font-bold text-indigo-900 text-sm">학사 데이터 기반 상담 브리핑</h4>
                  </div>

                  <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <div className="flex items-center gap-2 mb-1.5">
                        <CheckCircle2 size={14} className="text-green-600" />
                        <span className="text-xs font-bold text-gray-700">수강 현황</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        {student.aiSummary.attendanceAnalysis}
                      </p>
                    </div>

                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <div className="flex items-center gap-2 mb-1.5">
                        <TrendingUp size={14} className="text-blue-600" />
                        <span className="text-xs font-bold text-gray-700">학업 성취 추이</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        {student.aiSummary.academicTrend}
                      </p>
                    </div>

                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <div className="flex items-center gap-2 mb-1.5">
                        <FileText size={14} className="text-amber-600" />
                        <span className="text-xs font-bold text-gray-700">학생 자기설계 · 관심</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        {student.aiSummary.assignmentQuality}
                      </p>
                    </div>

                    <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Network size={14} className="text-purple-600" />
                        <span className="text-xs font-bold text-gray-700">적성 및 학습 특성</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        {student.aiSummary.networkIntimacy}
                      </p>
                    </div>
                  </div>

                  {student.status === 'Warning' && (
                    <div className="bg-red-50 px-4 py-2 border-t border-red-100 flex items-center gap-2">
                      <AlertCircle size={14} className="text-red-600" />
                      <span className="text-xs font-medium text-red-700">
                        주의: 평점 또는 학점 이수 진도가 낮아 면담 지도가 권장됩니다.
                      </span>
                    </div>
                  )}
                </div>

                {/* Counseling History */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-gray-800">
                      상담 신청 및 지도 기록 ({counselingRecords.length}건)
                    </h4>
                    {saveFeedback && (
                      <span
                        className={`text-xs font-semibold ${
                          saveFeedback.ok ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {saveFeedback.text}
                      </span>
                    )}
                  </div>

                  {counselingRecords.length === 0 ? (
                    <div className="bg-white rounded-xl border border-gray-200 p-6 text-center text-xs text-gray-400">
                      아직 등록된 상담 기록이 없습니다. 아래에서 새 상담 기록을 남길 수 있습니다.
                    </div>
                  ) : (
                    counselingRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-900">{rec.title}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-gray-100 text-gray-500">
                              {rec.dataSource === 'student' ? '학생 신청' : '학사/교수 기록'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <Calendar size={12} />
                              {rec.requestedDate}
                            </span>
                            <select
                              aria-label="상담 상태 변경"
                              value={rec.status}
                              disabled={!canWrite}
                              onChange={(e) =>
                                void handleChangeStatus(
                                  rec.id,
                                  e.target.value as CounselingRecord['status']
                                )
                              }
                              className={`text-xs font-bold px-2 py-1 rounded-lg border ${
                                rec.status === '완료'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : rec.status === '진행중'
                                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                                    : 'bg-amber-50 border-amber-200 text-amber-700'
                              }`}
                            >
                              <option value="접수">접수</option>
                              <option value="진행중">진행중</option>
                              <option value="완료">완료</option>
                            </select>
                          </div>
                        </div>
                        <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                          {rec.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {rightTab === 'enrollments' && (
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                  <h4 className="font-bold text-sm text-gray-900">
                    학기별 수강 · 이수 교과목 ({enrollments.length}건)
                  </h4>
                  <span className="text-xs text-gray-500">Supabase student_enrollments</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-gray-50 text-gray-500">
                      <tr>
                        <th className="p-3">학기</th>
                        <th className="p-3">과목코드 / 과목명</th>
                        <th className="p-3">구분</th>
                        <th className="p-3">학점</th>
                        <th className="p-3">연계 모듈</th>
                        <th className="p-3">상태 / 성적</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {enrollments.map((enr, idx) => (
                        <tr key={`${enr.semester}-${enr.courseCode}-${idx}`} className="hover:bg-gray-50">
                          <td className="p-3 font-mono text-gray-600 whitespace-nowrap">{enr.semester}</td>
                          <td className="p-3">
                            <div className="font-semibold text-gray-900">{enr.courseName}</div>
                            <div className="text-[10px] text-gray-400 font-mono">{enr.courseCode}</div>
                          </td>
                          <td className="p-3 whitespace-nowrap text-gray-600">
                            {enr.subCategory || enr.category}
                          </td>
                          <td className="p-3 font-semibold">{enr.credits}</td>
                          <td className="p-3 text-gray-600">{enr.moduleName}</td>
                          <td className="p-3 whitespace-nowrap">
                            {enr.status === 'completed' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                                이수 {enr.gradeLetter ? `(${enr.gradeLetter} / ${enr.gradePoint})` : ''}
                              </span>
                            ) : enr.status === 'taking' ? (
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                                수강중
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">계획</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {enrollments.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-gray-400">
                            등록된 수강·이수 교과목 내역이 없습니다.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {rightTab === 'plans' && (
              <div className="space-y-5">
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <h4 className="font-bold text-sm text-gray-900 mb-3 flex items-center gap-2">
                    <Layers size={15} className="text-blue-600" />
                    학생 자기설계 교육과정안 ({curriculumPlans.length}건)
                  </h4>
                  {curriculumPlans.length === 0 ? (
                    <p className="text-xs text-gray-400 py-3">저장된 자기설계 교육과정안이 없습니다.</p>
                  ) : (
                    <div className="space-y-3">
                      {curriculumPlans.map((plan) => (
                        <div key={plan.id} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-xs text-gray-900">{plan.planName}</span>
                            <span className="text-[11px] font-semibold text-blue-700">
                              {DEGREE_LABELS[plan.degreeType] || plan.degreeType} · {plan.totalCredits}학점
                            </span>
                          </div>
                          <div className="mt-2 space-y-1">
                            {(plan.tracks || []).map((t, i) => (
                              <p key={i} className="text-[11px] text-gray-600">
                                • <strong>{t.title}</strong>:{' '}
                                {(t.subjects || []).map((s) => s.name).join(', ') || '과목 없음'}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <h4 className="font-bold text-sm text-gray-900 mb-3 flex items-center gap-2">
                    <ShoppingBag size={15} className="text-emerald-600" />
                    모듈 보관함 · 신청 내역 ({cartItems.length}건)
                  </h4>
                  {cartItems.length === 0 ? (
                    <p className="text-xs text-gray-400 py-3">보관함 또는 신청 내역이 없습니다.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {cartItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-gray-100 bg-gray-50 p-3 flex justify-between items-start gap-3"
                        >
                          <div>
                            <div className="text-xs font-bold text-gray-900">{item.title}</div>
                            <p className="text-[11px] text-gray-600 mt-0.5">{item.description}</p>
                            {item.subjects.length > 0 && (
                              <p className="text-[10px] text-gray-500 mt-1">
                                교과목: {item.subjects.join(', ')}
                              </p>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              item.applicationStatus === 'applied'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-gray-200 text-gray-600'
                            }`}
                          >
                            {item.applicationStatus === 'applied' ? '신청완료' : '보관중'} ({item.credits}학점)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Counseling Write Footer */}
          {rightTab === 'counseling' && (
            <div className="p-4 border-t border-gray-100 bg-white space-y-2">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="상담 제목 (예: 2026-1학기 진로 및 모듈 이수 지도)"
                disabled={!canWrite || saving}
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-gray-50 focus:bg-white disabled:opacity-50"
              />
              <div className="flex gap-2">
                <textarea
                  value={contentInput}
                  onChange={(e) => setContentInput(e.target.value)}
                  placeholder={
                    canWrite
                      ? '교수 상담 내용을 입력하면 Supabase에 즉시 저장됩니다...'
                      : 'Supabase 연결 설정 후 상담 기록 저장이 활성화됩니다.'
                  }
                  disabled={!canWrite || saving}
                  className="flex-1 border border-gray-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none h-14 bg-gray-50 focus:bg-white disabled:opacity-50"
                ></textarea>
                <button
                  type="button"
                  onClick={() => void handleSaveCounseling()}
                  disabled={!canWrite || saving || !contentInput.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-5 font-bold transition shadow-sm flex items-center justify-center disabled:opacity-40"
                  aria-label="상담 기록 저장"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentModal;
