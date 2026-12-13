export const DOCUMENT_CATEGORIES = [
  'Midterm Question Papers',
  'Important Questions',
  'Class Notes',
  'Handwritten Notes',
  'Previous Year Papers',
  'Assignments',
  'Reference Materials',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface User {
  id: string;
  email: string;
  fullName: string;
  collegeName: string;
  courseBranch: string;
  currentSemester: number;
  avatarUrl: string;
  theme: 'light' | 'dark';
  storageUsedBytes: number;
  storageLimitBytes: number;
  createdAt: string;
}

export interface Unit {
  id: string;
  subjectId: string;
  unitNumber: number;
  title: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  semester: number;
  color: string;
  description: string;
  lastAccessedAt: string;
  createdAt: string;
  units: Unit[];
  totalDocs: number;
  completedDocs: number;
  midtermDocs: number;
}

export interface StudyDocument {
  id: string;
  subjectId: string | null;
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  unitId: string | null;
  unitNumber: number | null;
  unitTitle: string | null;
  title: string;
  description: string;
  category: DocumentCategory | string;
  tags: string[];
  fileName: string;
  mimeType: string;
  fileSize: number;
  isBookmarked: boolean;
  isCompleted: boolean;
  inRevisionList: boolean;
  lastViewedAt: string | null;
  createdAt: string;
}

export interface FavoriteCollection {
  id: string;
  name: string;
  color: string;
  documentIds: string[];
}

export interface Exam {
  id: string;
  subjectId: string | null;
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  title: string;
  examDate: string;
  examType: string;
}

export interface DashboardData {
  stats: {
    totalDocuments: number;
    totalSubjects: number;
    totalNotes: number;
    prepProgress: number;
  };
  recentUploads: StudyDocument[];
  recentlyViewed: StudyDocument[];
  recentSubjects: Array<{
    id: string;
    name: string;
    code: string;
    semester: number;
    color: string;
    totalDocs: number;
    totalUnits: number;
    completedUnits: number;
    lastAccessedAt: string;
  }>;
  upcomingExams: Exam[];
}
