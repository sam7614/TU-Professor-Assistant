import React, { useRef, useState } from 'react';
import {
  CounselingRecord,
  FacultyDecisionType,
  FollowUpStatus,
  Student,
} from '../types';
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
  AlertCircle,
  BookOpen,
  Layers,
  ShoppingBag,
  Sparkles,
  Scale,
  ListChecks,
  History,
  ShieldAlert,
  Lock,
  Eye,
  RefreshCw,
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

const DECISION_META: Record<
  FacultyDecisionType,
  { label: string; badgeClass: string; hint: string }
> = {
  adopted: {
    label: '채택',
    badgeClass: 'lc-badge-success',
    hint: 'AI 제안을 검토 후 타당하다고 판단하여 채택합니다.',
  },
  modified: {
    label: '수정',
    badgeClass: 'lc-badge-teal',
    hint: 'AI 제안을 기반으로 교과·학기·제약 조건을 수정 반영합니다.',
  },
  rejected: {
    label: '기각',
    badgeClass: 'lc-badge-danger',
    hint: '제안이 부적합하여 기각합니다. 기각 원제안은 학생이 직접 확정할 수 없습니다.',
  },
  deferred: {
    label: '보류',
    badgeClass: 'lc-badge-warning',
    hint: '추가 규정·개설 확인이 필요해 판단을 보류합니다. 직접 확정이 차단됩니다.',
  },
  manual: {
    label: '수동 검토',
    badgeClass: '',
    hint: 'AI 제안을 사용하지 않거나 장애 시 교수자가 직접 검토·상담 의견을 기록합니다.',
  },
};

const FOLLOWUP_META: Record<FollowUpStatus, { label: string; badgeClass: string }> = {
  planned: { label: '예정', badgeClass: 'lc-badge-warning' },
  in_progress: { label: '진행중', badgeClass: 'lc-badge-teal' },
  done: { label: '완료', badgeClass: 'lc-badge-success' },
};

const StudentModal: React.FC<StudentModalProps> = ({ student, onClose, onPrint }) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const {
    addCounseling,
    updateCounselingStatus,
    generateProposal,
    addFacultyReview,
    addFollowUp,
    updateFollowUpStatus,
    canWrite,
  } = useStudentData();

  const [rightTab, setRightTab] = useState<
    'briefing' | 'review' | 'followups' | 'enrollments' | 'timeline'
  >('briefing');

  // Counseling form state
  const [titleInput, setTitleInput] = useState('');
  const [contentInput, setContentInput] = useState('');
  const [savingCounseling, setSavingCounseling] = useState(false);

  // HITL Proposal & Review form state (UI05)
  const [generatingProposal, setGeneratingProposal] = useState(false);
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(
    student.aiRecommendations?.[0]?.id || null
  );
  const [decisionType, setDecisionType] = useState<FacultyDecisionType>('adopted');
  const [rationaleInput, setRationaleInput] = useState('');
  const [sharedSummaryInput, setSharedSummaryInput] = useState('');
  const [shareWithStudent, setShareWithStudent] = useState(true);
  const [savingReview, setSavingReview] = useState(false);

  // Follow-up form state (UI06)
  const [taskTitleInput, setTaskTitleInput] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskOwner, setTaskOwner] = useState<'student' | 'faculty' | 'joint'>('student');
  const [taskNote, setTaskNote] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
      onClose();
    }
  };

  const enrollments = student.enrollments || [];
  const moduleProgressList = student.moduleProgressList || [];
  const counselingRecords = student.counselingRecords || [];
  const curriculumPlans = student.curriculumPlans || [];
  const cartItems = student.cartItems || [];
  const aiRecommendations = student.aiRecommendations || [];
  const facultyReviews = student.facultyReviews || [];
  const followUps = student.followUps || [];
  const reflections = student.reflections || [];
  const timeline = student.timeline || [];

  const sharedReflections = reflections.filter((r) => r.visibleContent !== null);
  const privateReflectionCount = reflections.filter((r) => !r.shareFaculty && !r.revokedAt).length;
  const revokedReflectionCount = reflections.filter((r) => Boolean(r.revokedAt)).length;
  const aiEligibleReflectionCount = reflections.filter((r) => r.eligibleForAi).length;

  const handleSaveCounseling = async () => {
    if (!contentInput.trim()) return;
    setSavingCounseling(true);
    setFeedback(null);
    try {
      await addCounseling(
        student.studentId,
        titleInput.trim() || '교수 지도 상담 기록',
        contentInput.trim(),
        '완료'
      );
      setTitleInput('');
      setContentInput('');
      setFeedback({ ok: true, text: '상담 기록이 Supabase에 저장되었습니다.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '상담 기록 저장 중 오류가 발생했습니다.',
      });
    } finally {
      setSavingCounseling(false);
    }
  };

  const handleChangeCounselingStatus = async (
    recordId: string,
    nextStatus: CounselingRecord['status']
  ) => {
    try {
      await updateCounselingStatus(student.studentId, recordId, nextStatus);
      setFeedback({ ok: true, text: `상담 상태가 '${nextStatus}'(으)로 변경되었습니다.` });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '상태 변경에 실패했습니다.',
      });
    }
  };

  const handleGenerateProposal = async () => {
    setGeneratingProposal(true);
    setFeedback(null);
    try {
      const created = await generateProposal(student);
      setSelectedProposalId(created.id);
      setDecisionType('adopted');
      setFeedback({
        ok: true,
        text: `허용된 입력(성찰 AI 허용 ${aiEligibleReflectionCount}건 반영) 기반으로 AI 원제안을 생성했습니다.`,
      });
    } catch (err) {
      setDecisionType('manual');
      setSelectedProposalId(null);
      setFeedback({
        ok: false,
        text: `${err instanceof Error ? err.message : 'AI 제안 생성 실패'} — 수동 검토 모드로 자동 전환했습니다.`,
      });
    } finally {
      setGeneratingProposal(false);
    }
  };

  const handleSaveReview = async () => {
    if (!rationaleInput.trim() && !sharedSummaryInput.trim()) {
      setFeedback({ ok: false, text: '판단 사유 또는 학생 공유 요약을 입력해 주세요.' });
      return;
    }
    setSavingReview(true);
    setFeedback(null);
    try {
      await addFacultyReview({
        studentNo: student.studentId,
        proposalId: decisionType === 'manual' ? null : selectedProposalId,
        decisionType,
        rationale: rationaleInput,
        sharedSummary: sharedSummaryInput,
        isSharedWithStudent: shareWithStudent,
        boundSnapshotRev: student.studentSnapshotRev || '',
      });
      setRationaleInput('');
      setSharedSummaryInput('');
      setFeedback({
        ok: true,
        text: `교수자 검토 판단 [${DECISION_META[decisionType].label}]이 Supabase에 분리 저장되었습니다 (기준 ${student.studentSnapshotRev}).`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '검토 판단 저장 중 오류가 발생했습니다.',
      });
    } finally {
      setSavingReview(false);
    }
  };

  const handleAddFollowUp = async () => {
    if (!taskTitleInput.trim()) return;
    setSavingFollowUp(true);
    setFeedback(null);
    try {
      await addFollowUp({
        studentNo: student.studentId,
        taskTitle: taskTitleInput,
        dueDate: taskDueDate || null,
        ownerRole: taskOwner,
        note: taskNote,
        reviewId: facultyReviews[0]?.id || null,
      });
      setTaskTitleInput('');
      setTaskDueDate('');
      setTaskNote('');
      setFeedback({ ok: true, text: '합의 후속 과제가 Supabase에 등록되었습니다.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '후속 과제 등록에 실패했습니다.',
      });
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleChangeFollowUpStatus = async (taskId: string, nextStatus: FollowUpStatus) => {
    try {
      await updateFollowUpStatus(student.studentId, taskId, nextStatus);
      setFeedback({ ok: true, text: `후속 과제 상태가 '${FOLLOWUP_META[nextStatus].label}'(으)로 갱신되었습니다.` });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : '후속 과제 상태 변경에 실패했습니다.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 bg-[#1b1410]/55 z-50 flex justify-center items-center p-3 sm:p-4 backdrop-blur-sm transition-opacity print:hidden"
      onClick={handleBackdropClick}
    >
      <div
        ref={modalRef}
        className="w-full max-w-6xl h-[92vh] rounded-[24px] border border-[var(--glass-edge)] bg-[var(--surface)] shadow-2xl overflow-hidden flex flex-col md:flex-row animate-[fadeIn_0.25s_ease-out]"
      >
        {/* Left Panel: Academic Summary & Module Progress */}
        <div className="w-full md:w-[33%] bg-[var(--surface-soft)]/70 border-r border-[var(--line)] overflow-y-auto custom-scrollbar flex flex-col">
          <div
            className="p-5 border-b border-[var(--line)] text-center"
            style={{ background: 'linear-gradient(115deg, rgba(226, 238, 225, 0.75), transparent 85%)' }}
          >
            <div className="w-[68px] h-[68px] rounded-full mx-auto mb-2.5 flex items-center justify-center text-2xl font-extrabold text-white shadow-md bg-gradient-to-br from-[#43887c] to-[#14483f] border border-white/50">
              {student.name.charAt(0)}
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text)]">{student.name}</h2>
            <p className="text-[var(--muted)] text-xs mt-1">
              {student.studentId} · {student.college} · {student.department}
            </p>
            <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
              <span className="lc-badge lc-badge-teal">
                {student.grade}학년 ({student.admissionYear || '-'}학번)
              </span>
              <span className="lc-badge lc-badge-success">{student.enrollmentStatus || '재학'}</span>
              {student.studentSnapshotRev && (
                <span className="lc-badge font-mono text-[10.5px]" title="입력 기준 리비전 (T3-P01)">
                  {student.studentSnapshotRev}
                </span>
              )}
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Academic Summary */}
            <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
              <h4 className="font-extrabold text-[var(--text)] mb-2.5 text-sm">학업 성취 요약 (결정적 계산 A1)</h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[var(--surface-soft)]/70 rounded-xl p-2 border border-[var(--line)]">
                  <p className="text-[10.5px] text-[var(--muted)] font-semibold">누적 평점</p>
                  <p className="text-base font-extrabold text-[#0d645b]">
                    {student.gradedCredits ? student.gpa.toFixed(2) : '-'}
                  </p>
                </div>
                <div className="bg-[var(--surface-soft)]/70 rounded-xl p-2 border border-[var(--line)]">
                  <p className="text-[10.5px] text-[var(--muted)] font-semibold">이수 학점</p>
                  <p className="text-base font-extrabold text-[var(--text)]">
                    {student.creditsEarned}
                    <span className="text-[10px] text-[var(--muted)]">/{student.totalCredits}</span>
                  </p>
                </div>
                <div className="bg-[var(--surface-soft)]/70 rounded-xl p-2 border border-[var(--line)]">
                  <p className="text-[10.5px] text-[var(--muted)] font-semibold">수강 중</p>
                  <p className="text-base font-extrabold text-[#c7502e]">{student.takingCredits ?? 0}</p>
                </div>
              </div>
              <div className="mt-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--muted)] font-semibold">목표 학점 달성률</span>
                  <span className="font-extrabold text-[#0d645b]">{student.generalProgress}%</span>
                </div>
                <div className="lc-progress">
                  <span style={{ width: `${student.generalProgress}%`, background: '#147c70' }} />
                </div>
              </div>
            </div>

            {/* Profile */}
            {student.profile && (
              <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 space-y-1.5 text-xs">
                <h4 className="font-extrabold text-[var(--text)] text-sm">학생 목표 · 진로 프로필</h4>
                <div>
                  <span className="font-bold text-[var(--muted)]">희망 진로: </span>
                  <span className="text-[var(--text)] font-extrabold">{student.profile.careerGoal || '-'}</span>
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
              </div>
            )}

            {/* Module Progress */}
            <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
              <h4 className="font-extrabold text-[var(--text)] mb-2.5 text-sm">
                모듈 이수 현황 ({moduleProgressList.length}건)
              </h4>
              <div className="space-y-2">
                {moduleProgressList.map((mod, idx) => (
                  <div
                    key={`${mod.moduleName}-${idx}`}
                    className="border border-[var(--line)] rounded-xl p-2.5 bg-[var(--surface-soft)]/50"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-extrabold text-[var(--text)]">{mod.moduleName}</span>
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
            </div>

            <button onClick={onPrint} className="lc-btn w-full py-2.5">
              <Printer size={15} />
              상담 기초자료 출력 (PDF)
            </button>
          </div>
        </div>

        {/* Right Panel: 5-Tab HITL Advising Workspace */}
        <div className="w-full md:w-[67%] flex flex-col bg-[var(--surface)]">
          <div className="px-4 py-3 border-b border-[var(--line)] flex justify-between items-center bg-[#fffaf3]/80 sticky top-0 z-20 gap-2">
            <div className="lc-segment flex-wrap">
              <button
                type="button"
                onClick={() => setRightTab('briefing')}
                className={`lc-segment-btn flex items-center gap-1 text-xs ${
                  rightTab === 'briefing' ? 'is-active' : ''
                }`}
              >
                <Bot size={13} />
                상담·성찰 ({counselingRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('review')}
                className={`lc-segment-btn flex items-center gap-1 text-xs ${
                  rightTab === 'review' ? 'is-active' : ''
                }`}
              >
                <Scale size={13} />
                AI 제안 검토 ({facultyReviews.length})
                {student.hasStaleReview && (
                  <span className="w-2 h-2 rounded-full bg-[#c7502e]" title="재검토 필요" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setRightTab('followups')}
                className={`lc-segment-btn flex items-center gap-1 text-xs ${
                  rightTab === 'followups' ? 'is-active' : ''
                }`}
              >
                <ListChecks size={13} />
                후속 과제 ({followUps.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('enrollments')}
                className={`lc-segment-btn flex items-center gap-1 text-xs ${
                  rightTab === 'enrollments' ? 'is-active' : ''
                }`}
              >
                <BookOpen size={13} />
                수강·설계 ({enrollments.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('timeline')}
                className={`lc-segment-btn flex items-center gap-1 text-xs ${
                  rightTab === 'timeline' ? 'is-active' : ''
                }`}
              >
                <History size={13} />
                타임라인 ({timeline.length})
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full text-[var(--muted)] hover:bg-black/5 hover:text-[var(--text)] transition shrink-0"
              aria-label="닫기"
            >
              <X size={20} />
            </button>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`mx-5 mt-3 rounded-xl px-3.5 py-2 text-xs font-bold flex items-center justify-between border ${
                feedback.ok
                  ? 'bg-[#e5f7ef] border-[#c8eddc] text-[#0f6848]'
                  : 'bg-[#ffe9ed] border-[#ffcbd5] text-[#8c2434]'
              }`}
            >
              <span>{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)} className="ml-3 opacity-70 hover:opacity-100">
                <X size={13} />
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
            {/* TAB 1: UI04 Counseling Prep + Reflections (T3-P06) + Counseling Log */}
            {rightTab === 'briefing' && (
              <>
                {/* Official Scope & Missing Rules Notice (T3-P01 / T3-P05) */}
                <div className="rounded-2xl bg-[#fff3d7]/70 border border-[#f5dda6] p-3.5 text-xs text-[#6f450b]">
                  <div className="font-extrabold flex items-center gap-1.5 mb-1">
                    <ShieldAlert size={14} className="text-[#a16a24]" />
                    판단 근거 범위 및 미확인 규정 고지 (T3-P01)
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-[11.5px]">
                    {(student.missingRulesNotice || []).map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>

                {/* Academic Briefing */}
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--line)] bg-[#e3f5f1]/55 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-[#147c70] text-white flex items-center justify-center">
                        <Bot size={14} />
                      </div>
                      <h4 className="font-extrabold text-[#0d645b] text-sm">상담 준비 브리핑 (UI04)</h4>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--muted)]">
                      {student.studentSnapshotRev}
                    </span>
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
                  </div>
                </div>

                {/* Student Reflections with T3-P06 4-Combination Consent Enforcement */}
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-extrabold text-sm text-[var(--text)] flex items-center gap-1.5">
                      <Eye size={15} className="text-[#147c70]" />
                      학생 공유 성찰 (T3-P06 독립 동의 통제)
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="lc-badge lc-badge-teal text-[10.5px]">
                        교수 공유 {sharedReflections.length}건
                      </span>
                      <span className="lc-badge text-[10.5px]">
                        AI 허용 {aiEligibleReflectionCount}건
                      </span>
                      {privateReflectionCount > 0 && (
                        <span className="lc-badge text-[10.5px]">
                          <Lock size={10} /> 비공개 {privateReflectionCount}건 (원문 차단)
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[11.5px] text-[var(--muted)] bg-[var(--surface-soft)]/70 rounded-xl px-3 py-2 border border-[var(--line)]">
                    학생 성찰은 선택 작성·기본 비공개입니다. <strong>미작성 또는 비공개를 학업 위험이나 실패로 해석하지 않으며</strong>,
                    교수 공유와 AI 입력 허용은 독립적으로 통제됩니다 (`공유=허용 ∧ AI=허용`인 경우에만 AI 제안 입력에 포함).
                  </p>

                  {revokedReflectionCount > 0 && (
                    <div className="rounded-xl bg-[#ffe9ed] border border-[#ffcbd5] px-3 py-2 text-xs text-[#8c2434] font-semibold flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      학생이 성찰 공유/AI 허용을 회수한 건({revokedReflectionCount}건)이 있어 원문이 차단되었으며, 기존 파생 검토는 재검토(stale)로 표시됩니다.
                    </div>
                  )}

                  {sharedReflections.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] text-center py-2">
                      현재 교수자에게 공유된 학생 성찰이 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {sharedReflections.map((rf) => (
                        <div
                          key={rf.id}
                          className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]/45 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <span className="text-[11px] text-[var(--muted)] font-mono">
                              {rf.createdAt.slice(0, 10)}
                            </span>
                            <div className="flex gap-1.5">
                              <span className="lc-badge lc-badge-success text-[10px] py-0.5">
                                교수 공유: 허용
                              </span>
                              <span
                                className={`lc-badge text-[10px] py-0.5 ${
                                  rf.eligibleForAi ? 'lc-badge-teal' : ''
                                }`}
                              >
                                AI 입력: {rf.eligibleForAi ? '허용' : '비허용 (차단)'}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-[var(--text)] leading-relaxed whitespace-pre-wrap">
                            {rf.visibleContent}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Counseling History */}
                <div className="space-y-3">
                  <h4 className="font-extrabold text-sm text-[var(--text)]">
                    상담 신청 및 지도 기록 ({counselingRecords.length}건)
                  </h4>
                  {counselingRecords.length === 0 ? (
                    <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
                      등록된 상담 기록이 없습니다. 아래에서 새 상담 내용을 기록할 수 있습니다.
                    </div>
                  ) : (
                    counselingRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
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
                                void handleChangeCounselingStatus(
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
              </>
            )}

            {/* TAB 2: UI05 AI Proposal Review & Separate Faculty Decision (T3-P04 & T3-P05) */}
            {rightTab === 'review' && (
              <div className="space-y-5">
                {/* Action Bar */}
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-extrabold text-sm text-[var(--text)] flex items-center gap-1.5">
                      <Scale size={16} className="text-[#147c70]" />
                      AI 원제안 검토 및 교수자 독립 판단 (UI05 · T3-P04)
                    </h4>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      AI 원제안은 읽기 전용으로 보존되며, 교수자의 채택·수정·기각·보류·수동 판단이 별도 기록됩니다.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleGenerateProposal()}
                      disabled={!canWrite || generatingProposal}
                      className="lc-btn lc-btn-accent text-xs"
                    >
                      <Sparkles size={14} />
                      {generatingProposal ? '제안 생성 중…' : '허용 입력 기반 AI 제안 생성'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDecisionType('manual');
                        setSelectedProposalId(null);
                      }}
                      className="lc-btn lc-btn-secondary text-xs"
                    >
                      AI 없이 수동 검토 전환
                    </button>
                  </div>
                </div>

                {/* Read-only AI Proposals List */}
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-extrabold text-[var(--text)]">
                      AI 원제안 목록 ({aiRecommendations.length}건 · 덮어쓰기 불가)
                    </h5>
                    <span className="text-[11px] text-[var(--muted)]">
                      성찰 AI 입력 허용: {aiEligibleReflectionCount}건
                    </span>
                  </div>

                  {aiRecommendations.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] py-3 text-center">
                      아직 생성된 AI 제안이 없습니다. 상단 <strong>[허용 입력 기반 AI 제안 생성]</strong>을 누르거나
                      바로 아래에서 <strong>수동 검토</strong>를 기록할 수 있습니다.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {aiRecommendations.map((prop) => {
                        const isPicked = selectedProposalId === prop.id && decisionType !== 'manual';
                        const mdList = prop.recommendations?.microDegrees || [];
                        const evList = prop.recommendations?.evidence || [];
                        const missList = prop.recommendations?.missingInfo || [];
                        return (
                          <div
                            key={prop.id}
                            onClick={() => {
                              setSelectedProposalId(prop.id);
                              if (decisionType === 'manual') setDecisionType('adopted');
                            }}
                            className={`rounded-xl border p-3.5 cursor-pointer transition ${
                              isPicked
                                ? 'bg-[#e3f5f1]/55 border-[#147c70] ring-1 ring-[#147c70]'
                                : 'bg-[var(--surface-soft)]/50 border-[var(--line)] hover:border-[var(--primary)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <span className="text-xs font-extrabold text-[#0d645b]">
                                AI 원제안 · {prop.createdAt.slice(0, 10)}
                              </span>
                              <div className="flex gap-1.5">
                                {prop.recommendations?.snapshotRev && (
                                  <span className="lc-badge font-mono text-[10px]">
                                    {prop.recommendations.snapshotRev}
                                  </span>
                                )}
                                <span className="lc-badge text-[10px]">
                                  성찰 입력 {prop.recommendations?.reflectionInputUsed ? '포함' : '미포함'}
                                </span>
                              </div>
                            </div>

                            {/* Comparison Cards: Keep Current vs Alternatives (T3-P02) */}
                            {mdList.length > 0 && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2.5">
                                {mdList.map((item, i) => (
                                  <div
                                    key={i}
                                    className="rounded-lg bg-[#fffaf3] border border-[var(--line)] p-2.5 text-xs"
                                  >
                                    <div className="font-extrabold text-[var(--text)]">{item.title}</div>
                                    <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                                      {item.reason}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {evList.length > 0 && (
                              <div className="text-[11px] text-[var(--text)] mb-1.5">
                                <strong className="text-[#0d645b]">제안 근거:</strong>{' '}
                                {evList.join(' · ')}
                              </div>
                            )}
                            {missList.length > 0 && (
                              <div className="text-[11px] text-[#81520f]">
                                <strong>부족·미확인 정보:</strong> {missList.join(' · ')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Faculty Review Decision Form */}
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-sm font-extrabold text-[var(--text)]">교수자 검토 판단 기록</h5>
                    <span className="text-[11px] font-mono text-[var(--muted)]">
                      바인딩 기준: {student.studentSnapshotRev}
                    </span>
                  </div>

                  {/* 5 Decision Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {(['adopted', 'modified', 'rejected', 'deferred', 'manual'] as FacultyDecisionType[]).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            setDecisionType(type);
                            if (type === 'manual') setSelectedProposalId(null);
                          }}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition ${
                            decisionType === type
                              ? 'bg-[var(--primary)] text-[#fffaf2] border-[var(--primary)] shadow-sm'
                              : 'bg-[var(--surface-soft)]/70 text-[var(--text)] border-[var(--line)] hover:border-[var(--primary)]'
                          }`}
                        >
                          {DECISION_META[type].label}
                        </button>
                      )
                    )}
                  </div>

                  <p className="text-[11.5px] text-[var(--muted)] bg-[var(--surface-soft)]/60 rounded-xl px-3 py-2">
                    {DECISION_META[decisionType].hint}
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-[var(--muted)] mb-1">
                      교수자 판단 사유 (내부 검토 기록)
                    </label>
                    <textarea
                      value={rationaleInput}
                      onChange={(e) => setRationaleInput(e.target.value)}
                      disabled={!canWrite || savingReview}
                      placeholder="채택·수정·기각·보류·수동 검토에 대한 교육적 판단 사유를 기록하세요..."
                      className="lc-textarea w-full p-3 text-xs h-16 min-h-0"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--muted)] mb-1">
                      학생 공유 요약 (상담 공유용 · 학생 화면에 노출)
                    </label>
                    <textarea
                      value={sharedSummaryInput}
                      onChange={(e) => setSharedSummaryInput(e.target.value)}
                      disabled={!canWrite || savingReview}
                      placeholder="학생과 공유할 핵심 상담 요약 및 권고 사항을 입력하세요..."
                      className="lc-textarea w-full p-3 text-xs h-16 min-h-0"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-xs font-bold text-[var(--text)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shareWithStudent}
                        onChange={(e) => setShareWithStudent(e.target.checked)}
                        className="rounded"
                      />
                      학생에게 검토 요약 공유 발행 (학생의 확정 계획은 자동 변경되지 않음)
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleSaveReview()}
                      disabled={!canWrite || savingReview}
                      className="lc-btn lc-btn-accent px-5"
                    >
                      {savingReview ? '저장 중…' : '검토 판단 저장'}
                    </button>
                  </div>
                </div>

                {/* Review History with Stale Badge (T3-P05 / RV05) */}
                <div className="space-y-2.5">
                  <h5 className="text-xs font-extrabold text-[var(--text)]">
                    교수자 검토 판단 이력 ({facultyReviews.length}건)
                  </h5>
                  {facultyReviews.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] text-center py-4 rounded-2xl bg-[#fffaf3] border border-[var(--line)]">
                      아직 저장된 교수자 검토 판단 이력이 없습니다.
                    </p>
                  ) : (
                    facultyReviews.map((rv) => (
                      <div
                        key={rv.id}
                        className={`rounded-2xl border p-4 ${
                          rv.effectiveValidity === 'stale'
                            ? 'bg-[#fff3d7]/55 border-[#f5dda6]'
                            : 'bg-[#fffaf3] border-[var(--line)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`lc-badge ${DECISION_META[rv.decisionType].badgeClass}`}>
                              {DECISION_META[rv.decisionType].label}
                            </span>
                            {rv.isSharedWithStudent && (
                              <span className="lc-badge lc-badge-teal text-[10px]">학생 공유됨</span>
                            )}
                            {rv.effectiveValidity === 'stale' && (
                              <span className="lc-badge lc-badge-danger text-[10px]">
                                <RefreshCw size={10} /> 재검토 필요 (stale)
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-[var(--muted)]">
                            {rv.createdAt.slice(0, 10)} · {rv.boundSnapshotRev || '-'}
                          </span>
                        </div>
                        {rv.staleReason && (
                          <p className="text-[11px] text-[#8c2434] font-bold mb-1.5">
                            ⚠ {rv.staleReason}
                          </p>
                        )}
                        {rv.rationale && (
                          <p className="text-xs text-[var(--text)]">
                            <strong className="text-[var(--muted)]">판단 사유:</strong> {rv.rationale}
                          </p>
                        )}
                        {rv.sharedSummary && (
                          <p className="text-xs text-[#0d645b] mt-1">
                            <strong>학생 공유 요약:</strong> {rv.sharedSummary}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: UI06 Follow-up Tasks Checklist (T3-P03) */}
            {rightTab === 'followups' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 space-y-3">
                  <h4 className="font-extrabold text-sm text-[var(--text)] flex items-center gap-1.5">
                    <ListChecks size={16} className="text-[#147c70]" />
                    상담 합의 후속 과제 등록 (UI06 · T3-P03)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={taskTitleInput}
                      onChange={(e) => setTaskTitleInput(e.target.value)}
                      placeholder="합의 과제명 (예: 차기 학기 선수과목 개설 확인)"
                      disabled={!canWrite || savingFollowUp}
                      className="lc-input md:col-span-2 px-3 py-2 text-xs"
                    />
                    <input
                      type="date"
                      value={taskDueDate}
                      onChange={(e) => setTaskDueDate(e.target.value)}
                      disabled={!canWrite || savingFollowUp}
                      aria-label="목표 기한"
                      className="lc-input px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="담당 주체"
                      value={taskOwner}
                      onChange={(e) => setTaskOwner(e.target.value as typeof taskOwner)}
                      className="lc-select px-3 py-2 text-xs font-bold"
                    >
                      <option value="student">담당: 학생</option>
                      <option value="faculty">담당: 교수자</option>
                      <option value="joint">담당: 학생·교수 공동</option>
                    </select>
                    <input
                      type="text"
                      value={taskNote}
                      onChange={(e) => setTaskNote(e.target.value)}
                      placeholder="세부 확인 메모 (선택)"
                      disabled={!canWrite || savingFollowUp}
                      className="lc-input flex-1 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddFollowUp()}
                      disabled={!canWrite || savingFollowUp || !taskTitleInput.trim()}
                      className="lc-btn lc-btn-accent px-4 text-xs"
                    >
                      과제 추가
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h5 className="text-xs font-extrabold text-[var(--text)]">
                    이행 점검 목록 ({followUps.length}건)
                  </h5>
                  {followUps.length === 0 ? (
                    <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
                      등록된 합의 후속 과제가 없습니다.
                    </div>
                  ) : (
                    followUps.map((fu) => (
                      <div
                        key={fu.id}
                        className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-extrabold ${
                                fu.status === 'done'
                                  ? 'line-through text-[var(--muted)]'
                                  : 'text-[var(--text)]'
                              }`}
                            >
                              {fu.taskTitle}
                            </span>
                            <span className="lc-badge text-[10px]">
                              {fu.ownerRole === 'faculty'
                                ? '교수자'
                                : fu.ownerRole === 'joint'
                                  ? '공동'
                                  : '학생'}
                            </span>
                            {fu.dueDate && (
                              <span className="text-[11px] text-[var(--muted)] font-mono">
                                ~{fu.dueDate}
                              </span>
                            )}
                          </div>
                          {fu.note && (
                            <p className="text-xs text-[var(--muted)] mt-1">{fu.note}</p>
                          )}
                        </div>
                        <select
                          aria-label="후속 과제 상태 변경"
                          value={fu.status}
                          disabled={!canWrite}
                          onChange={(e) =>
                            void handleChangeFollowUpStatus(fu.id, e.target.value as FollowUpStatus)
                          }
                          className={`text-xs font-extrabold px-3 py-1.5 rounded-full border ${
                            fu.status === 'done'
                              ? 'bg-[#e5f7ef] border-[#c8eddc] text-[#0f6848]'
                              : fu.status === 'in_progress'
                                ? 'bg-[#e3f5f1] border-[#bce4dc] text-[#0d645b]'
                                : 'bg-[#fff3d7] border-[#f5dda6] text-[#81520f]'
                          }`}
                        >
                          <option value="planned">예정</option>
                          <option value="in_progress">진행중</option>
                          <option value="done">완료</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: Enrollments + Plans + Cart */}
            {rightTab === 'enrollments' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] overflow-hidden">
                  <div className="p-4 border-b border-[var(--line)] flex justify-between items-center">
                    <h4 className="font-extrabold text-sm text-[var(--text)]">
                      학기별 수강 · 이수 교과목 ({enrollments.length}건)
                    </h4>
                    <span className="text-xs text-[var(--muted)]">Read-Only 학사 원장</span>
                  </div>
                  <div className="overflow-x-auto max-h-80 custom-scrollbar">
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
                                  이수 {enr.gradeLetter ? `(${enr.gradeLetter})` : ''}
                                </span>
                              ) : enr.status === 'taking' ? (
                                <span className="lc-badge lc-badge-teal text-[10.5px]">수강중</span>
                              ) : (
                                <span className="lc-badge text-[10.5px]">계획</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
                    <h4 className="font-extrabold text-sm text-[var(--text)] mb-2.5 flex items-center gap-1.5">
                      <Layers size={15} className="text-[#147c70]" />
                      학생 자기설계안 ({curriculumPlans.length}건)
                    </h4>
                    {curriculumPlans.length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">저장된 설계안이 없습니다.</p>
                    ) : (
                      <div className="space-y-2">
                        {curriculumPlans.map((plan) => (
                          <div
                            key={plan.id}
                            className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]/50 p-2.5 text-xs"
                          >
                            <div className="font-extrabold text-[var(--text)]">{plan.planName}</div>
                            <div className="text-[11px] text-[#0d645b] mt-0.5">
                              {DEGREE_LABELS[plan.degreeType] || plan.degreeType} · {plan.totalCredits}학점
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-4">
                    <h4 className="font-extrabold text-sm text-[var(--text)] mb-2.5 flex items-center gap-1.5">
                      <ShoppingBag size={15} className="text-[#c7502e]" />
                      모듈 보관함 · 신청 ({cartItems.length}건)
                    </h4>
                    {cartItems.length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">보관함/신청 내역이 없습니다.</p>
                    ) : (
                      <div className="space-y-2">
                        {cartItems.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]/50 p-2.5 flex justify-between items-center gap-2 text-xs"
                          >
                            <span className="font-bold text-[var(--text)] truncate">{item.title}</span>
                            <span className="lc-badge text-[10px] shrink-0">
                              {item.applicationStatus === 'applied' ? '신청완료' : '보관중'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: UI08 Unified Longitudinal Timeline (T3-P03 & T3-P05) */}
            {rightTab === 'timeline' && (
              <div className="rounded-2xl bg-[#fffaf3] border border-[var(--line)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h4 className="font-extrabold text-sm text-[var(--text)] flex items-center gap-1.5">
                      <History size={16} className="text-[#147c70]" />
                      종단 어드바이징 타임라인 (UI08)
                    </h4>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      설계·AI 제안·교수 검토·상담·후속 과제·공유 성찰을 입력 기준(`rev`)과 함께 추적합니다.
                    </p>
                  </div>
                  <span className="lc-badge font-mono text-[10.5px]">
                    현재 기준: {student.studentSnapshotRev}
                  </span>
                </div>

                {timeline.length === 0 ? (
                  <p className="text-xs text-[var(--muted)] text-center py-8">
                    표시할 종단 이력이 아직 없습니다.
                  </p>
                ) : (
                  <ol className="relative border-l-2 border-[var(--line-strong)] ml-3 space-y-4">
                    {timeline.map((ev) => (
                      <li key={ev.id} className="pl-5 relative">
                        <span
                          className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full border-2 border-[#fffaf3] ${
                            ev.isStale
                              ? 'bg-[#b92e3e]'
                              : ev.kind === 'review'
                                ? 'bg-[#147c70]'
                                : ev.kind === 'proposal'
                                  ? 'bg-[#6953a4]'
                                  : ev.kind === 'followup'
                                    ? 'bg-[#c7502e]'
                                    : 'bg-[#342923]'
                          }`}
                        />
                        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)]/45 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="lc-badge text-[10px] py-0.5">{ev.actor}</span>
                              <strong className="text-xs text-[var(--text)]">{ev.title}</strong>
                              {ev.statusLabel && (
                                <span
                                  className={`lc-badge text-[10px] py-0.5 ${
                                    ev.isStale ? 'lc-badge-danger' : 'lc-badge-teal'
                                  }`}
                                >
                                  {ev.statusLabel}
                                </span>
                              )}
                            </div>
                            <span className="text-[10.5px] font-mono text-[var(--muted)]">
                              {ev.date} {ev.snapshotRev ? `· ${ev.snapshotRev}` : ''}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted)] leading-relaxed">{ev.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>

          {/* Counseling Quick Write Footer on Tab 1 */}
          {rightTab === 'briefing' && (
            <div className="p-4 border-t border-[var(--line)] bg-[#fffaf3]/90 space-y-2">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="상담 제목 (예: 2026-1학기 진로 및 모듈 이수 지도)"
                disabled={!canWrite || savingCounseling}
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
                  disabled={!canWrite || savingCounseling}
                  className="lc-textarea flex-1 p-3 text-xs h-14 min-h-0 resize-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveCounseling()}
                  disabled={!canWrite || savingCounseling || !contentInput.trim()}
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
