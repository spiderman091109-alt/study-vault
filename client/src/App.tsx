import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { api } from './api';
import { loadUserVaultBackup, saveUserVaultBackup } from './firebase';
import type { StudyDocument, Subject } from './types';
import { Layout } from './components/Layout';
import { UploadModal } from './components/UploadModal';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { SubjectDetailPage } from './pages/SubjectDetailPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { SemesterPrepPage } from './pages/SemesterPrepPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { SettingsPage } from './pages/SettingsPage';

function AuthenticatedApp() {
  const { user, loading, refreshUser } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDefaults, setUploadDefaults] = useState<{
    subjectId?: string;
    unitId?: string;
    category?: string;
  }>({});
  const [previewDoc, setPreviewDoc] = useState<StudyDocument | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const restoredForUserRef = useRef<string | null>(null);

  const loadSubjects = useCallback(async () => {
    if (!user) return;
    try {
      const [{ subjects: list }, dash] = await Promise.all([api.subjects.list(), api.dashboard.get()]);
      if (list.length === 0 && dash.upcomingExams.length === 0 && restoredForUserRef.current !== user.email) {
        restoredForUserRef.current = user.email;
        const backup = await loadUserVaultBackup(user.email);
        if (backup && (backup.subjects.length > 0 || backup.exams.length > 0)) {
          for (const s of backup.subjects) {
            await api.subjects.create({
              name: s.name,
              code: s.code,
              semester: s.semester,
              color: s.color,
              description: s.description,
              units: s.units.map((u) => ({ unitNumber: u.unitNumber, title: u.title })),
            });
          }
          for (const ex of backup.exams) {
            await api.dashboard.createExam({
              title: ex.title,
              subjectName: ex.subjectName,
              examDate: ex.examDate,
              examType: ex.examType,
            });
          }
          const refreshed = await api.subjects.list();
          setSubjects(refreshed.subjects);
          setRefreshTrigger((n) => n + 1);
          return;
        }
      }
      restoredForUserRef.current = user.email;
      setSubjects(list);
      if (list.length > 0 || dash.upcomingExams.length > 0) {
        saveUserVaultBackup(user.email, {
          subjects: list.map((s) => ({
            name: s.name,
            code: s.code,
            semester: s.semester,
            color: s.color,
            description: s.description,
            units: s.units.map((u) => ({
              unitNumber: u.unitNumber,
              title: u.title,
              isCompleted: u.isCompleted,
            })),
          })),
          exams: dash.upcomingExams.map((e) => ({
            title: e.title,
            subjectName: e.subjectName,
            examDate: e.examDate,
            examType: e.examType,
          })),
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      // handled by individual pages if needed
    }
  }, [user]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects, refreshTrigger]);

  const bumpRefresh = () => {
    setRefreshTrigger((n) => n + 1);
    refreshUser();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#090E1A]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#8B5CF6] animate-pulse" />
          <p className="text-sm font-medium text-slate-500">Loading STUDYVAULT...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const openUpload = (opts: { subjectId?: string; unitId?: string; category?: string } = {}) => {
    setUploadDefaults(opts);
    setUploadOpen(true);
  };

  return (
    <>
      <Layout onOpenUpload={() => openUpload()} onOpenSearch={() => setSearchOpen(true)}>
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                subjects={subjects}
                refreshTrigger={refreshTrigger}
                onOpenUpload={() => openUpload()}
                onPreviewDoc={(doc) => setPreviewDoc(doc)}
              />
            }
          />
          <Route path="/subjects" element={<SubjectsPage subjects={subjects} onRefresh={bumpRefresh} />} />
          <Route
            path="/subjects/:id"
            element={
              <SubjectDetailPage
                refreshTrigger={refreshTrigger}
                onOpenUploadFor={(subjectId, unitId) => openUpload({ subjectId, unitId })}
                onPreviewDoc={(doc) => setPreviewDoc(doc)}
                onSubjectsChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/documents"
            element={
              <DocumentsPage
                title="All Documents"
                subtitle="Search, sort, preview, and manage all your uploaded study PDFs"
                mode="all"
                subjects={subjects}
                refreshTrigger={refreshTrigger}
                onOpenUpload={(cat) => openUpload({ category: cat })}
                onPreviewDoc={(doc) => setPreviewDoc(doc)}
              />
            }
          />
          <Route
            path="/midterm"
            element={
              <DocumentsPage
                title="Midterm Materials"
                subtitle="All midterm question papers, important questions, and previous year papers"
                mode="midterm"
                subjects={subjects}
                refreshTrigger={refreshTrigger}
                onOpenUpload={(cat) => openUpload({ category: cat || 'Midterm Question Papers' })}
                onPreviewDoc={(doc) => setPreviewDoc(doc)}
              />
            }
          />
          <Route
            path="/semester-prep"
            element={
              <SemesterPrepPage
                subjects={subjects}
                refreshTrigger={refreshTrigger}
                onPreviewDoc={(doc) => setPreviewDoc(doc)}
                onSubjectsChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/bookmarks"
            element={<BookmarksPage refreshTrigger={refreshTrigger} onPreviewDoc={(doc) => setPreviewDoc(doc)} />}
          />
          <Route
            path="/recent"
            element={
              <DocumentsPage
                title="Recent Files"
                subtitle="Documents sorted by your most recent viewing and upload activity"
                mode="recent"
                subjects={subjects}
                refreshTrigger={refreshTrigger}
                onOpenUpload={() => openUpload()}
                onPreviewDoc={(doc) => setPreviewDoc(doc)}
              />
            }
          />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        subjects={subjects}
        defaultSubjectId={uploadDefaults.subjectId}
        defaultUnitId={uploadDefaults.unitId}
        defaultCategory={uploadDefaults.category}
        onUploaded={bumpRefresh}
      />

      <PdfPreviewModal
        doc={previewDoc}
        subjects={subjects}
        onClose={() => {
          setPreviewDoc(null);
          bumpRefresh();
        }}
        onUpdated={(updated) => {
          setPreviewDoc(updated);
          bumpRefresh();
        }}
        onDeleted={() => {
          setPreviewDoc(null);
          bumpRefresh();
        }}
      />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectDoc={(doc) => setPreviewDoc(doc)}
      />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
