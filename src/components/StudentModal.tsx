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
      className="fixed inset-0 bg-[#1b1410]/55 z-50 flex justify-center items-center p-4 backdrop-blur-sm transition-opacity print:hidden"
      onClick={handleBackdropClick}
    >
      <div
        ref={modalRef}
        className="w-full max-w-6xl h-[90vh] rounded-[24px] border border-[var(--glass-edge)] bg-[var(--surface)] shadow-2xl overflow-hidden flex flex-col md:flex-row animate-[fadeIn_0.25s_ease-out]"
      >
        {/* Left Panel: Soft Sage Profile Header + Academic Stats */}
        <div className="w-full md:w-[35%] bg-[var(--surface-soft)]/70 border-r border-[var(--line)] overflow-y-auto custom-scrollbar flex flex-col">
          <div
            className="p-6 border-b border-[var(--line)] text-center"
            style={{ background: 'linear-gradient(115deg, rgba(226, 238, 225, 0.75), transparent 85%)' }}
          >
            <div className="w-18 h-18 w-[72px] h-[72px] rounded-full mx-auto mb-3 flex items-center justify-center text-2xl font-extrabold text-white shadow-md bg-gradient-to-br from-[#43887c] to-[#14483f] border border-white/50">
              {student.name.charAt(0)}
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text)]">{student.name}</h2>
            <p className="text-[var(--muted)] text-xs mt-1">
              {student.studentId} · {student.college} · {student.department}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className="lc-badge lc-badge-teal">
                {student.grade}학년 ({student.admissionYear || '-'}학번)
              </span>
              <span className="lc-badge lc-badge-success">{student.enrollmentStatus || '재학'}</span>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Academic Summary */}
            <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
              <h4 className="font-extrabold text-[var(--text)] mb-3 text-sm">학업 성취 요약</h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[var(--surface-soft)]/70 rounded-xl p-2.5 border border-[var(--line)]">
                  <p className="text-[11px] text-[var(--muted)] mb-0.5 font-semibold">누적 평점</p>
                  <p className="text-lg font-extrabold text-[#0d645b]">
                    {student.gradedCredits ? student.gpa.toFixed(2) : '-'}
                  </p>
                </div>
                <div className="bg-[var(--surface-soft)]/70 rounded-xl p-2.5 border border-[var(--line)]">
                  <p className="text-[11px] text-[var(--muted)] mb-0.5 font-semibold">이수 학점</p>
                  <p className="text-lg font-extrabold text-[var(--text)]">
                    {student.creditsEarned}
                    <span className="text-[10px] text-[var(--muted)]">/{student.totalCredits}</span>
                  </p>
                </div>
                <div className="bg-[var(--surface-soft)]/70 rounded-xl p-2.5 border border-[var(--line)]">
                  <p className="text-[11px] text-[var(--muted)] mb-0.5 font-semibold">수강 중</p>
                  <p className="text-lg font-extrabold text-[#c7502e]">
                    {student.takingCredits ?? 0}
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--muted)] font-semibold">졸업 목표 학점 달성률</span>
                  <span className="font-extrabold text-[#0d645b]">{student.generalProgress}%</span>
                </div>
                <div className="lc-progress">
                  <span style={{ width: `${student.generalProgress}%`, background: '#147c70' }} />
                </div>
              </div>
            </div>

            {/* Student Profile */}
            {student.profile && (
              <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 space-y-2 text-xs">
                <h4 className="font-extrabold text-[var(--text)] text-sm">학생 진로 · 흥미 프로필</h4>
                <div>
                  <span className="font-bold text-[var(--muted)]">희망 진로: </span>
                  <span className="text-[var(--text)] font-extrabold">
                    {student.profile.careerGoal || '-'}
                  </span>
                </div>
                {student.profile.interests && (
                  <div>
                    <span className="font-bold text-[var(--muted)]">관심 분야: </span>
                    <span className="text-[var(--text)]">{student.profile.interests}</span>
                  </div>
                )}
                {student.profile.aptitude && (
                  <div>
                    <span className="font-bold text-[var(--muted)]">적성/강점: </span>
                    <span className="text-[var(--text)]">{student.profile.aptitude}</span>
                  </div>
                )}
                {student.profile.memo && (
                  <div>
                    <span className="font-bold text-[var(--muted)]">학생 메모: </span>
                    <span className="text-[var(--text)]">{student.profile.memo}</span>
                  </div>
                )}
              </div>
            )}

            {/* Module Progress List */}
            <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
              <h4 className="font-extrabold text-[var(--text)] mb-3 text-sm">
                모듈 이수 현황 ({moduleProgressList.length}건)
              </h4>
              {moduleProgressList.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">등록된 모듈 이수 현황이 없습니다.</p>
              ) : (
                <div className="space-y-2.5">
                  {moduleProgressList.map((mod, idx) => (
                    <div
                      key={`${mod.moduleName}-${idx}`}
                      className="border border-[var(--line)] rounded-xl p-3 bg-[var(--surface-soft)]/50"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-extrabold text-[var(--text)]">
                          {mod.moduleName}
                        </span>
                        <span
                          className={`lc-badge text-[10px] py-0.5 px-2 ${
                            mod.status === 'completed'
                              ? 'lc-badge-success'
                              : mod.status === 'in_progress'
                                ? 'lc-badge-teal'
                                : ''
                          }`}
                        >
                          {mod.status === 'completed'
                            ? '이수완료'
                            : mod.status === 'in_progress'
                              ? '진행중'
                              : '추천'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(mod.subjects || []).map((sub, sIdx) => (
                          <span
                            key={`${sub.name}-${sIdx}`}
                            className={`text-[10px] px-1.5 py-0.5 rounded-md border ${
                              sub.status === 'completed'
                                ? 'bg-[#e5f7ef] border-[#c8eddc] text-[#0f6848]'
                                : sub.status === 'taking'
                                  ? 'bg-[#e3f5f1] border-[#bce4dc] text-[#0d645b]'
                                  : 'bg-[#fffaf3] border-[var(--line)] text-[var(--muted)]'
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

            <button onClick={onPrint} className="lc-btn w-full py-2.5">
              <Printer size={15} />
              상담 자료 출력 (PDF)
            </button>
          </div>
        </div>

        {/* Right Panel */}
        <div className="w-full md:w-[65%] flex flex-col bg-[var(--surface)]">
          <div className="p-4 border-b border-[var(--line)] flex justify-between items-center bg-[#fffaf3]/75 sticky top-0 z-20 gap-2">
            <div className="lc-segment flex-wrap">
              <button
                type="button"
                onClick={() => setRightTab('counseling')}
                className={`lc-segment-btn flex items-center gap-1.5 ${
                  rightTab === 'counseling' ? 'is-active' : ''
                }`}
              >
                <Bot size={13} />
                상담 브리핑 · 기록 ({counselingRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('enrollments')}
                className={`lc-segment-btn flex items-center gap-1.5 ${
                  rightTab === 'enrollments' ? 'is-active' : ''
                }`}
              >
                <BookOpen size={13} />
                수강·이수 교과목 ({enrollments.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('plans')}
                className={`lc-segment-btn flex items-center gap-1.5 ${
                  rightTab === 'plans' ? 'is-active' : ''
                }`}
              >
                <Layers size={13} />
                학생 설계안 · 신청 ({curriculumPlans.length + cartItems.length})
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full text-[var(--muted)] hover:bg-black/5 hover:text-[var(--text)] transition"
              aria-label="닫기"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
            {rightTab === 'counseling' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--line)] bg-[#e3f5f1]/55 flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#147c70] text-white flex items-center justify-center">
                      <Bot size={14} />
                    </div>
                    <h4 className="font-extrabold text-[#0d645b] text-sm">
                      학사 데이터 기반 상담 브리핑
                    </h4>
                  </div>

                  <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="bg-[var(--surface-soft)]/55 p-3 rounded-xl border border-[var(--line)]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <CheckCircle2 size={14} className="text-[#148565]" />
                        <span className="text-xs font-extrabold text-[var(--text)]">수강 현황</span>
                      </div>
                      <p className="text-xs text-[var(--muted)] leading-relaxed">
                        {student.aiSummary.attendanceAnalysis}
                      </p>
                    </div>
                    <div className="bg-[var(--surface-soft)]/55 p-3 rounded-xl border border-[var(--line)]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <TrendingUp size={14} className="text-[#147c70]" />
                        <span className="text-xs font-extrabold text-[var(--text)]">학업 성취 추이</span>
                      </div>
                      <p className="text-xs text-[var(--muted)] leading-relaxed">
                        {student.aiSummary.academicTrend}
                      </p>
                    </div>
                    <div className="bg-[var(--surface-soft)]/55 p-3 rounded-xl border border-[var(--line)]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <FileText size={14} className="text-[#c7502e]" />
                        <span className="text-xs font-extrabold text-[var(--text)]">학생 자기설계 · 관심</span>
                      </div>
                      <p className="text-xs text-[var(--muted)] leading-relaxed">
                        {student.aiSummary.assignmentQuality}
                      </p>
                    </div>
                    <div className="bg-[var(--surface-soft)]/55 p-3 rounded-xl border border-[var(--line)]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Network size={14} className="text-[#6953a4]" />
                        <span className="text-xs font-extrabold text-[var(--text)]">적성 및 학습 특성</span>
                      </div>
                      <p className="text-xs text-[var(--muted)] leading-relaxed">
                        {student.aiSummary.networkIntimacy}
                      </p>
                    </div>
                  </div>

                  {student.status === 'Warning' && (
                    <div className="bg-[#ffe9ed] px-4 py-2 border-t border-[#ffcbd5] flex items-center gap-2">
                      <AlertCircle size={14} className="text-[#b92e3e]" />
                      <span className="text-xs font-bold text-[#8c2434]">
                        주의: 평점 또는 학점 이수 진도가 낮아 면담 지도가 권장됩니다.
                      </span>
                    </div>
                  )}
                </div>

                {/* Counseling History */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-sm text-[var(--text)]">
                      상담 신청 및 지도 기록 ({counselingRecords.length}건)
                    </h4>
                    {saveFeedback && (
                      <span
                        className={`text-xs font-bold ${
                          saveFeedback.ok ? 'text-[#0f6848]' : 'text-[#b92e3e]'
                        }`}
                      >
                        {saveFeedback.text}
                      </span>
                    )}
                  </div>

                  {counselingRecords.length === 0 ? (
                    <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
                      아직 등록된 상담 기록이 없습니다. 아래에서 새 상담 기록을 남길 수 있습니다.
                    </div>
                  ) : (
                    counselingRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-[var(--text)]">
                              {rec.title}
                            </span>
                            <span className="lc-badge text-[10px] py-0.5">
                              {rec.dataSource === 'student' ? '학생 신청' : '학사/교수 기록'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[var(--muted)] flex items-center gap-1">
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
                              className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${
                                rec.status === '완료'
                                  ? 'bg-[#e5f7ef] border-[#c8eddc] text-[#0f6848]'
                                  : rec.status === '진행중'
                                    ? 'bg-[#e3f5f1] border-[#bce4dc] text-[#0d645b]'
                                    : 'bg-[#fff3d7] border-[#f5dda6] text-[#81520f]'
                              }`}
                            >
                              <option value="접수">접수</option>
                              <option value="진행중">진행중</option>
                              <option value="완료">완료</option>
                            </select>
                          </div>
                        </div>
                        <p className="text-xs text-[var(--muted)] leading-relaxed whitespace-pre-wrap">
                          {rec.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {rightTab === 'enrollments' && (
              <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] overflow-hidden">
                <div className="p-4 border-b border-[var(--line)] flex justify-between items-center">
                  <h4 className="font-extrabold text-sm text-[var(--text)]">
                    학기별 수강 · 이수 교과목 ({enrollments.length}건)
                  </h4>
                  <span className="text-xs text-[var(--muted)]">Supabase student_enrollments</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="lc-table text-xs">
                    <thead>
                      <tr>
                        <th>학기</th>
                        <th>과목코드 / 과목명</th>
                        <th>구분</th>
                        <th>학점</th>
                        <th>연계 모듈</th>
                        <th>상태 / 성적</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrollments.map((enr, idx) => (
                        <tr key={`${enr.semester}-${enr.courseCode}-${idx}`}>
                          <td className="font-mono text-[var(--muted)] whitespace-nowrap">
                            {enr.semester}
                          </td>
                          <td>
                            <div className="font-bold text-[var(--text)]">{enr.courseName}</div>
                            <div className="text-[10px] text-[var(--muted)] font-mono">
                              {enr.courseCode}
                            </div>
                          </td>
                          <td className="whitespace-nowrap text-[var(--muted)]">
                            {enr.subCategory || enr.category}
                          </td>
                          <td className="font-extrabold">{enr.credits}</td>
                          <td className="text-[var(--muted)]">{enr.moduleName}</td>
                          <td className="whitespace-nowrap">
                            {enr.status === 'completed' ? (
                              <span className="lc-badge lc-badge-success text-[10.5px]">
                                이수 {enr.gradeLetter ? `(${enr.gradeLetter} / ${enr.gradePoint})` : ''}
                              </span>
                            ) : enr.status === 'taking' ? (
                              <span className="lc-badge lc-badge-teal text-[10.5px]">수강중</span>
                            ) : (
                              <span className="lc-badge text-[10.5px]">계획</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {enrollments.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-[var(--muted)]">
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
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
                  <h4 className="font-extrabold text-sm text-[var(--text)] mb-3 flex items-center gap-2">
                    <Layers size={15} className="text-[#147c70]" />
                    학생 자기설계 교육과정안 ({curriculumPlans.length}건)
                  </h4>
                  {curriculumPlans.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] py-3">
                      저장된 자기설계 교육과정안이 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {curriculumPlans.map((plan) => (
                        <div
                          key={plan.id}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-extrabold text-xs text-[var(--text)]">
                              {plan.planName}
                            </span>
                            <span className="lc-badge lc-badge-teal text-[10.5px]">
                              {DEGREE_LABELS[plan.degreeType] || plan.degreeType} ·{' '}
                              {plan.totalCredits}학점
                            </span>
                          </div>
                          <div className="mt-2 space-y-1">
                            {(plan.tracks || []).map((t, i) => (
                              <p key={i} className="text-[11px] text-[var(--muted)]">
                                • <strong className="text-[var(--text)]">{t.title}</strong>:{' '}
                                {(t.subjects || []).map((s) => s.name).join(', ') || '과목 없음'}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
                  <h4 className="font-extrabold text-sm text-[var(--text)] mb-3 flex items-center gap-2">
                    <ShoppingBag size={15} className="text-[#c7502e]" />
                    모듈 보관함 · 신청 내역 ({cartItems.length}건)
                  </h4>
                  {cartItems.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] py-3">
                      보관함 또는 신청 내역이 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {cartItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3 flex justify-between items-start gap-3"
                        >
                          <div>
                            <div className="text-xs font-extrabold text-[var(--text)]">
                              {item.title}
                            </div>
                            <p className="text-[11px] text-[var(--muted)] mt-0.5">
                              {item.description}
                            </p>
                            {item.subjects.length > 0 && (
                              <p className="text-[10px] text-[var(--muted)] mt-1">
                                교과목: {item.subjects.join(', ')}
                              </p>
                            )}
                          </div>
                          <span
                            className={`lc-badge text-[10px] shrink-0 ${
                              item.applicationStatus === 'applied' ? 'lc-badge-success' : ''
                            }`}
                          >
                            {item.applicationStatus === 'applied' ? '신청완료' : '보관중'} (
                            {item.credits}학점)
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
            <div className="p-4 border-t border-[var(--line)] bg-[#fffaf3]/90 space-y-2">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="상담 제목 (예: 2026-1학기 진로 및 모듈 이수 지도)"
                disabled={!canWrite || saving}
                className="lc-input w-full px-3.5 py-2 text-xs"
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
                  className="lc-textarea flex-1 p-3 text-xs h-14 min-h-0 resize-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveCounseling()}
                  disabled={!canWrite || saving || !contentInput.trim()}
                  className="lc-btn lc-btn-accent px-5"
                  aria-label="상담 기록 저장"
                >
                  <Send size={15} />
                  저장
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
