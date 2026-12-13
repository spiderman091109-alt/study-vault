import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Files,
  BookOpen,
  NotebookPen,
  Sparkles,
  Upload,
  Calendar,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import type { DashboardData, StudyDocument, Subject } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CardSkeleton } from '../components/Skeleton';

interface DashboardPageProps {
  subjects: Subject[];
  refreshTrigger: number;
  onOpenUpload: () => void;
  onPreviewDoc?: (doc: StudyDocument) => void;
}

export function DashboardPage({ subjects, refreshTrigger, onOpenUpload }: DashboardPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [showExamForm, setShowExamForm] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examSubjectName, setExamSubjectName] = useState('');

  const loadDashboard = async () => {
    try {
      const res = await api.dashboard.get();
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [refreshTrigger]);

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    try {
      const matchedSubject = subjects.find(
        (s) => s.name.toLowerCase() === examSubjectName.trim().toLowerCase()
      );
      await api.dashboard.createExam({
        title: examTitle.trim(),
        examDate,
        subjectId: matchedSubject ? matchedSubject.id : null,
        subjectName: examSubjectName.trim(),
        examType: 'Semester',
      });
      setExamTitle('');
      setExamDate('');
      setExamSubjectName('');
      setShowExamForm(false);
      showToast('Exam added to schedule');
      loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add exam', 'error');
    }
  };

  const handleDeleteExam = async (id: string) => {
    try {
      await api.dashboard.deleteExam(id);
      loadDashboard();
    } catch {
      showToast('Could not remove exam', 'error');
    }
  };

  const daysUntil = (dateStr: string) => {
    const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return 'Completed';
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    return `In ${diff} days`;
  };

  const statCards = data
    ? [
        {
          label: 'Total Uploaded Documents',
          value: data.stats.totalDocuments,
          icon: Files,
          bgTint: 'bg-blue-50 dark:bg-blue-950/40 text-[#3B82F6]',
        },
        {
          label: 'Total Subjects',
          value: data.stats.totalSubjects,
          icon: BookOpen,
          bgTint: 'bg-purple-50 dark:bg-purple-950/40 text-[#8B5CF6]',
        },
        {
          label: 'Total Notes',
          value: data.stats.totalNotes,
          icon: NotebookPen,
          bgTint: 'bg-cyan-50 dark:bg-cyan-950/40 text-[#06B6D4]',
        },
      ]
    : [];

  return (
    <div className="space-y-7">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#172554] via-[#3B82F6] to-[#8B5CF6] animate-gradient p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-cyan-400/20 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              Semester {user?.currentSemester || 1}
              {user?.courseBranch ? ` • ${user.courseBranch}` : ''}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.fullName || 'Student'}!
            </h1>
            <p className="text-blue-100 text-sm mt-1.5 max-w-xl">
              Your midterm papers, handwritten notes, and unit materials are organized and ready for semester
              preparation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-[#172554] font-bold text-sm shadow-lg hover:bg-blue-50 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#3B82F6]" />
              Quick Upload PDF
            </button>
            <Link
              to="/semester-prep"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-semibold text-sm transition-all"
            >
              <Sparkles className="w-4 h-4 text-cyan-300" />
              Semester Prep Mode
            </Link>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      {loading ? (
        <CardSkeleton count={3} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {statCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                whileHover={{ y: -3 }}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 leading-snug">
                    {card.label}
                  </span>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.bgTint}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <div className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                  <AnimatedNumber value={card.value} />
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Upcoming Examinations */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#8B5CF6]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Upcoming Exams</h2>
          </div>
          <button
            onClick={() => setShowExamForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#3B82F6] transition-colors cursor-pointer"
            title="Add exam"
          >
            <Plus className="w-4 h-4" />
            Add Exam
          </button>
        </div>

        {showExamForm && (
          <form
            onSubmit={handleAddExam}
            className="mb-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Exam Title</label>
              <input
                required
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g., Physics Final"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Subject (Manual)</label>
              <input
                type="text"
                list="exam-subjects-list"
                value={examSubjectName}
                onChange={(e) => setExamSubjectName(e.target.value)}
                placeholder="Type subject name..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <datalist id="exam-subjects-list">
                {subjects.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Exam Date</label>
              <input
                required
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <button
              type="submit"
              className="py-2 px-4 rounded-lg bg-[#3B82F6] text-white text-xs font-semibold hover:bg-blue-600 cursor-pointer"
            >
              Save Exam
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data && data.upcomingExams.length > 0 ? (
            data.upcomingExams.map((exam) => (
              <div
                key={exam.id}
                className="flex items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{exam.title}</p>
                    {exam.subjectName && exam.subjectName !== 'General' && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#3B82F6] shrink-0">
                        {exam.subjectName}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {exam.examDate} •{' '}
                    <span className="font-semibold text-[#8B5CF6]">{daysUntil(exam.examDate)}</span>
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteExam(exam.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition-colors"
                  title="Remove exam"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400 py-8 text-center md:col-span-2">
              No upcoming exams scheduled. Click "+ Add Exam" to add one.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
