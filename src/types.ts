import React from 'react';
import type { SimulationNodeDatum } from 'd3';

export interface AiSummary {
  attendanceAnalysis: string;
  academicTrend: string;
  assignmentQuality: string;
  networkIntimacy: string;
  overallSentiment: 'Positive' | 'Neutral' | 'Concern';
}

export interface AcademicDepartment {
  deptCode: string;
  departmentName: string;
  college: string;
  deptType: 'major_dept' | 'general_college' | 'extra_center' | string;
  description: string;
}

export interface AcademicCourse {
  courseCode: string;
  courseName: string;
  deptCode: string;
  departmentName: string;
  category: 'major' | 'general' | 'extra' | string;
  subCategory: string;
  credits: number;
  targetYear: number;
  targetSemester: number;
  primaryModuleName: string;
  isActive: boolean;
}

export interface AcademicModule {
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

export interface AcademicCatalog {
  departments: AcademicDepartment[];
  courses: AcademicCourse[];
  modules: AcademicModule[];
}

export interface StudentEnrollmentRecord {
  id?: string;
  studentNo: string;
  semester: string;
  courseCode: string;
  courseName: string;
  category: 'major' | 'general' | 'extra' | string;
  subCategory: string;
  credits: number;
  moduleName: string;
  status: 'completed' | 'taking' | 'planned' | string;
  gradeLetter: string | null;
  gradePoint: number | null;
  dataSource: string;
}

export interface ModuleSubjectStatus {
  name: string;
  status: 'completed' | 'taking' | 'remaining' | string;
}

export interface StudentModuleProgressRecord {
  id?: string;
  studentNo: string;
  moduleName: string;
  department: string;
  moduleType: string;
  status: 'completed' | 'in_progress' | 'recommended' | string;
  completedSemester?: string | null;
  subjects: ModuleSubjectStatus[];
  dataSource: string;
}

export interface StudentProfileRecord {
  major: string;
  interests: string;
  aptitude: string;
  careerGoal: string;
  memo: string;
  updatedAt?: string;
}

export interface CurriculumPlanTrack {
  id?: number | string;
  title: string;
  description?: string;
  subjects: { id?: string; code?: string; name: string; credit?: number; type?: string }[];
}

export interface CurriculumPlanRecord {
  id: string;
  studentNo: string;
  planName: string;
  degreeType: 'self_module' | 'double' | 'minor' | 'self_major' | string;
  tracks: CurriculumPlanTrack[];
  totalCredits: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ModuleCartRecord {
  id: string;
  studentNo: string;
  category: string;
  title: string;
  credits: number;
  description: string;
  subjects: string[];
  applicationStatus: 'saved' | 'applied' | string;
  appliedAt?: string | null;
  createdAt?: string;
}

export interface CounselingRecord {
  id: string;
  studentNo: string;
  title: string;
  content: string;
  status: '접수' | '진행중' | '완료';
  requestedDate: string;
  dataSource: string;
  createdAt?: string;
}

export interface AiProposalItem {
  title: string;
  dept?: string;
  reason: string;
  matchType?: 'Strong' | 'Normal' | string;
  tags?: string[];
  missingInfo?: string[];
}

export interface AiRecommendationRecord {
  id: string;
  studentNo: string;
  profileSnapshot: Record<string, unknown>;
  recommendations: {
    microDegrees?: AiProposalItem[];
    doubleMajors?: AiProposalItem[];
    minors?: AiProposalItem[];
    evidence?: string[];
    missingInfo?: string[];
    reflectionInputUsed?: boolean;
    source?: 'llm' | 'rule-assisted' | 'mock' | string;
    snapshotRev?: string;
  };
  createdAt: string;
}

export type FacultyDecisionType = 'adopted' | 'modified' | 'rejected' | 'deferred' | 'manual';

export interface FacultyReviewRecord {
  id: string;
  studentNo: string;
  proposalId: string | null;
  reviewerName: string;
  decisionType: FacultyDecisionType;
  rationale: string;
  sharedSummary: string;
  isSharedWithStudent: boolean;
  boundSnapshotRev: string;
  validity: 'valid' | 'stale';
  effectiveValidity: 'valid' | 'stale';
  staleReason?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type FollowUpStatus = 'planned' | 'in_progress' | 'done';

export interface FollowUpRecord {
  id: string;
  studentNo: string;
  reviewId?: string | null;
  counselingId?: string | null;
  taskTitle: string;
  dueDate?: string | null;
  status: FollowUpStatus;
  ownerRole: 'student' | 'faculty' | 'joint';
  note: string;
  createdAt: string;
}

export interface StudentReflectionRecord {
  id: string;
  studentNo: string;
  linkedEventType: string;
  linkedEventId?: string | null;
  /** 교수자 공유 허용 && 미회수인 경우에만 원문 포함; 비공개/회수 시 null */
  visibleContent: string | null;
  shareFaculty: boolean;
  allowAi: boolean;
  /** T3-P06 4조합 규칙: shareFaculty && allowAi && !revokedAt 일 때만 true */
  eligibleForAi: boolean;
  revokedAt?: string | null;
  createdAt: string;
}

export interface TimelineEvent {
  id: string;
  date: string;
  kind: 'plan' | 'proposal' | 'review' | 'counseling' | 'followup' | 'reflection';
  actor: '학생' | 'AI' | '교수자' | '공동';
  title: string;
  detail: string;
  statusLabel?: string;
  snapshotRev?: string;
  isStale?: boolean;
}

export interface Student {
  college?: string;
  departmentId?: string;
  moduleId?: string;
  curriculumVersion?: string;
  gradedCredits?: number;
  courseRecords?: { courseRowId: string; status: 'completed' | 'failed' | 'in-progress' | 'planned'; gradePoint: number | null }[];

  // Supabase 학사 연동 확장 필드
  admissionYear?: number;
  enrollmentStatus?: string;
  takingCredits?: number;
  dataSource?: string;
  sisSyncedAt?: string;
  enrollments?: StudentEnrollmentRecord[];
  moduleProgressList?: StudentModuleProgressRecord[];
  profile?: StudentProfileRecord;
  curriculumPlans?: CurriculumPlanRecord[];
  cartItems?: ModuleCartRecord[];
  counselingRecords?: CounselingRecord[];
  aiRecommendations?: AiRecommendationRecord[];
  facultyReviews?: FacultyReviewRecord[];
  followUps?: FollowUpRecord[];
  reflections?: StudentReflectionRecord[];
  timeline?: TimelineEvent[];
  studentSnapshotRev?: string;
  hasStaleReview?: boolean;
  missingRulesNotice?: string[];

  id: string;
  name: string;
  studentId: string;
  department: string;
  grade: number;
  module: string;
  progress: number;
  lastConsultation: string | null;
  status: 'Good' | 'Warning' | 'Request' | 'Waiting';
  gpa: number;
  creditsEarned: number;
  totalCredits: number;
  generalProgress: number;
  avatarColor: string;
  analysis: string;
  email: string;
  phone: string;

  // Analytics Fields
  attendance: number;
  midtermScore: number;
  finalScore: number;
  assignmentScore: number;
  projectScore: number;
  participationScore: number;
  socialScore: number;
  careerGoal: string;
  peerGroup: string[];
  consultationTopics: string[];

  // AI Detailed Analysis
  aiSummary: AiSummary;
}

export interface StatMetric {
  label: string;
  value: string | number;
  unit?: string;
  trend?: string;
  trendUp?: boolean;
  colorClass: string;
  icon: React.ReactNode;
}

export interface ChartData {
  name: string;
  count: number;
  fill: string;
}

export interface Message {
  id: number | string;
  sender: string;
  content: string;
  time: string;
  isMe: boolean;
  type: 'message' | 'system';
}

// Network Visualization Types
export interface NetworkNode extends SimulationNodeDatum {
  id: string;
  name: string;
  val: number;
  group: number;
  grade: number;
  department?: string;
}

export interface NetworkLink {
  source: string;
  target: string;
  value: number;
}

export interface CompanyInfo {
  keyRole: string;
  coreIndustry: string;
  mainProducts: string;
}

export interface EmploymentInterview {
  id: string;
  name: string;
  studentId: string;
  module: string;
  company: string;
  role: string;
  interviewQuote: string;
  avatarUrl: string;
  companyInfo: CompanyInfo;
}
