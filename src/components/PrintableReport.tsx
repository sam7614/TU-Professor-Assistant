import React from 'react';
import { Student } from '../types';

interface PrintableReportProps {
  student: Student;
}

const DECISION_LABELS: Record<string, string> = {
  adopted: '채택',
  modified: '수정',
  rejected: '기각',
  deferred: '보류',
  manual: '수동 검토',
};

const PrintableReport: React.FC<PrintableReportProps> = ({ student }) => {
  const latestReview = student.facultyReviews?.[0];
  const followUps = student.followUps || [];

  return (
    <div className="hidden print:block fixed inset-0 z-[9999] bg-white p-8 text-black">
      <div className="border-b-2 border-black pb-4 mb-6">
        <h1 className="text-2xl font-bold text-center">학생 학습설계 상담 기초자료</h1>
        <p className="text-center text-gray-600 text-xs mt-1.5">
          동명대학교 AI 학습설계 어시스턴트 · 기준 스냅샷 {student.studentSnapshotRev || '-'} ·
          공식 수강신청·졸업판정이 아님 (T3-P01)
        </p>
      </div>

      <div className="flex justify-between mb-6 text-sm">
        <div className="w-1/2 pr-4">
          <table className="w-full text-left">
            <tbody>
              <tr>
                <th className="py-1.5 w-24 align-top">성명 / 학번</th>
                <td>
                  {student.name} ({student.studentId})
                </td>
              </tr>
              <tr>
                <th className="py-1.5 align-top">소속 / 학년</th>
                <td>
                  {student.college} {student.department} · {student.grade}학년 ({student.enrollmentStatus || '재학'})
                </td>
              </tr>
              <tr>
                <th className="py-1.5 align-top">주력 모듈</th>
                <td>
                  {student.module} ({student.progress}%)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="w-1/2 pl-4">
          <table className="w-full text-left">
            <tbody>
              <tr>
                <th className="py-1.5 w-24 align-top">희망 진로</th>
                <td>{student.careerGoal}</td>
              </tr>
              <tr>
                <th className="py-1.5 align-top">이수 / 평점</th>
                <td>
                  {student.creditsEarned}/{student.totalCredits}학점 (수강중 {student.takingCredits ?? 0}) · GPA{' '}
                  {student.gradedCredits ? student.gpa.toFixed(2) : '미산출'}
                </td>
              </tr>
              <tr>
                <th className="py-1.5 align-top">출력일자</th>
                <td>{new Date().toLocaleDateString('ko-KR')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-base font-bold border-b border-gray-400 mb-2 pb-1">
          1. 모듈 이수 현황 및 종합 요약
        </h3>
        <p className="text-xs leading-relaxed mb-2">{student.analysis}</p>
        {(student.moduleProgressList || []).length > 0 && (
          <ul className="text-xs text-gray-800 space-y-1">
            {(student.moduleProgressList || []).map((m, idx) => (
              <li key={idx}>
                • {m.moduleName} ({m.moduleType}) —{' '}
                {m.status === 'completed' ? '이수완료' : m.status === 'in_progress' ? '진행중' : '추천'}
              </li>
            ))}
          </ul>
        )}
      </div>

      {latestReview && (
        <div className="mb-6">
          <h3 className="text-base font-bold border-b border-gray-400 mb-2 pb-1">
            2. 최근 교수자 검토 판단 (T3-P04)
          </h3>
          <div className="border border-gray-300 p-3 rounded text-xs space-y-1">
            <p>
              <strong>판단 구분:</strong> {DECISION_LABELS[latestReview.decisionType] || latestReview.decisionType} (
              {latestReview.createdAt.slice(0, 10)} · {latestReview.boundSnapshotRev || '-'})
              {latestReview.effectiveValidity === 'stale' ? ' [재검토 필요]' : ''}
            </p>
            {latestReview.sharedSummary && (
              <p>
                <strong>공유 요약:</strong> {latestReview.sharedSummary}
              </p>
            )}
          </div>
        </div>
      )}

      {followUps.length > 0 && (
        <div className="mb-6">
          <h3 className="text-base font-bold border-b border-gray-400 mb-2 pb-1">
            3. 합의 후속 과제 (Follow-up · T3-P03)
          </h3>
          <ul className="text-xs space-y-1">
            {followUps.map((f) => (
              <li key={f.id}>
                • [{f.status === 'done' ? '완료' : f.status === 'in_progress' ? '진행중' : '예정'}] {f.taskTitle}{' '}
                {f.dueDate ? `(기한: ${f.dueDate})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-6">
        <h3 className="text-base font-bold border-b border-gray-400 mb-2 pb-1">
          상담 이력 및 금일 지도 기록
        </h3>
        {(student.counselingRecords || []).slice(0, 3).map((c) => (
          <div key={c.id} className="border border-gray-200 p-2 rounded mb-1.5 text-xs">
            <strong>
              [{c.requestedDate} · {c.status}] {c.title}
            </strong>
            <p className="mt-0.5 text-gray-700">{c.content}</p>
          </div>
        ))}
        <div className="border border-gray-300 p-3 h-24 rounded mt-2">
          <p className="text-gray-400 text-xs">(금일 면담 내용 및 지도 사항 기록)</p>
        </div>
      </div>

      <p className="text-[11px] text-gray-600 mb-8">
        * 미확인 규정(차기 학기 개설·시간표 충돌·선수과목·중복 학점 인정) 및 공식 신청은 대학 학사포털에서 확인해야 합니다.
      </p>

      <div className="flex justify-around text-sm">
        <div>학생 서명: ________________ (인)</div>
        <div>교수 서명: ________________ (인)</div>
      </div>
    </div>
  );
};

export default PrintableReport;
