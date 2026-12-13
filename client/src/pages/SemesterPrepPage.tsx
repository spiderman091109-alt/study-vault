import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  FileSpreadsheet,
  HelpCircle,
  BookOpen,
  ListChecks,
  CheckCircle2,
  Circle,
  Bookmark,
  FileText,
  Download,
} from 'lucide-react';
import { api, getDocumentFileUrl } from '../api';
import type { StudyDocument, Subject } from '../types';
import { useToast } from '../context/ToastContext';

interface SemesterPrepPageProps {
  subjects: Subject[];
  refreshTrigger: number;
  onPreviewDoc: (doc: StudyDocument) => void;
  onSubjectsChanged: () => void;
}

type PrepTab = 'overview' | 'midterms' | 'important' | 'unit-notes' | 'revision-list';

export function SemesterPrepPage({
  subjects,
  refreshTrigger,
  onPreviewDoc,
  onSubjectsChanged,
}: SemesterPrepPageProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<PrepTab>('overview');
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const { documents } = await api.documents.list();
      setDocs(documents);
    } catch {
      showToast('Failed to load preparation library', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
  }, [refreshTrigger]);

  const toggleDocField = async (doc: StudyDocument, field: 'isCompleted' | 'isBookmarked' | 'inRevisionList') => {
    try {
      const { document: updated } = await api.documents.update(doc.id, { [field]: !doc[field] });
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
    } catch {
      showToast('Update failed', 'error');
    }
  };

  const toggleUnit = async (subjectId: string, unitId: string, current: boolean) => {
    try {
      await api.subjects.updateUnit(subjectId, unitId, { isCompleted: !current });
      onSubjectsChanged();
    } catch {
      showToast('Could not update unit status', 'error');
    }
  };

  const filteredBySubject =
    selectedSubjectId === 'all' ? docs : docs.filter((d) => d.subjectId === selectedSubjectId);

  const midtermPapers = filteredBySubject.filter((d) => d.category === 'Midterm Question Papers');
  const importantQuestions = filteredBySubject.filter(
    (d) => d.category === 'Important Questions' || d.category === 'Previous Year Papers'
  );
  const unitNotes = filteredBySubject.filter(
    (d) => d.category === 'Class Notes' || d.category === 'Handwritten Notes'
  );
  const revisionList = filteredBySubject.filter((d) => d.inRevisionList);

  const totalUnits = subjects.reduce((acc, s) => acc + s.units.length, 0);
  const completedUnits = subjects.reduce((acc, s) => acc + s.units.filter((u) => u.isCompleted).length, 0);
  const overallUnitPct = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

  const renderDocRow = (doc: StudyDocument) => (
    <div
      key={doc.id}
      onClick={() => onPreviewDoc(doc)}
      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#3B82F6]/40 cursor-pointer transition-all"
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleDocField(doc, 'isCompleted');
          }}
          className="shrink-0 text-slate-400 hover:text-emerald-500"
          title="Mark topic/document completed"
        >
          {doc.isCompleted ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5" />}
        </button>
        <div className="min-w-0">
          <p
            className={`text-sm font-semibold truncate ${
              doc.isCompleted ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
            }`}
          >
            {doc.title}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {doc.subjectName} {doc.unitNumber ? `• Unit ${doc.unitNumber}` : ''} • {doc.category}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => toggleDocField(doc, 'inRevisionList')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
            doc.inRevisionList
              ? 'bg-purple-50 dark:bg-purple-950/50 text-[#8B5CF6]'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
          }`}
        >
          {doc.inRevisionList ? 'In Revision' : '+ Revision'}
        </button>
        <button
          onClick={() => toggleDocField(doc, 'isBookmarked')}
          className={`p-1.5 rounded-lg ${doc.isBookmarked ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'}`}
        >
          <Bookmark className={`w-4 h-4 ${doc.isBookmarked ? 'fill-current' : ''}`} />
        </button>
        <a
          href={getDocumentFileUrl(doc.id, { download: true })}
          download={doc.fileName}
          className="p-1.5 rounded-lg text-slate-400 hover:text-[#3B82F6]"
        >
          <Download className="w-4 h-4" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#172554] via-[#6366F1] to-[#06B6D4] animate-gradient p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              Smart Semester Preparation Mode
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Automated Semester Revision Library
            </h1>
            <p className="text-blue-100 text-sm mt-1 max-w-2xl">
              All your midterm papers, important questions, and unit-wise notes compiled in one distraction-free
              exam workspace.
            </p>
          </div>

          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3.5 text-center shrink-0">
            <p className="text-xs text-cyan-200 font-semibold uppercase tracking-wider">Syllabus Mastery</p>
            <p className="font-display text-3xl font-extrabold mt-0.5">{overallUnitPct}%</p>
            <p className="text-[11px] text-blue-100">
              {completedUnits} / {totalUnits} Units Completed
            </p>
          </div>
        </div>
      </div>

      {/* Tabs & Subject Filter */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Subject Progress', icon: BookOpen },
            { id: 'midterms', label: `Midterm Papers (${midtermPapers.length})`, icon: FileSpreadsheet },
            { id: 'important', label: `Important Qs (${importantQuestions.length})`, icon: HelpCircle },
            { id: 'unit-notes', label: `Unit Notes (${unitNotes.length})`, icon: FileText },
            { id: 'revision-list', label: `My Revision List (${revisionList.length})`, icon: ListChecks },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as PrepTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#3B82F6] text-white shadow-md shadow-blue-500/20'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        <select
          value={selectedSubjectId}
          onChange={(e) => setSelectedSubjectId(e.target.value)}
          className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="all">Filter: All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} — {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Compiling your revision library...</div>
      ) : tab === 'overview' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {subjects
            .filter((s) => selectedSubjectId === 'all' || s.id === selectedSubjectId)
            .map((subj) => {
              const done = subj.units.filter((u) => u.isCompleted).length;
              const pct = subj.units.length > 0 ? Math.round((done / subj.units.length) * 100) : 0;
              return (
                <motion.div
                  key={subj.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-white"
                        style={{ backgroundColor: subj.color }}
                      >
                        {subj.code}
                      </span>
                      <h3 className="font-display text-base font-bold">{subj.name}</h3>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{pct}%</span>
                  </div>

                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    {subj.units.map((u) => (
                      <button
                        key={u.id}
                        onClick={() => toggleUnit(subj.id, u.id, u.isCompleted)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors"
                      >
                        {u.isCompleted ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                        )}
                        <span
                          className={`text-xs font-medium ${
                            u.isCompleted ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          Unit {u.unitNumber}: {u.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              );
            })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {(tab === 'midterms'
            ? midtermPapers
            : tab === 'important'
            ? importantQuestions
            : tab === 'unit-notes'
            ? unitNotes
            : revisionList
          ).length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
              No materials in this section yet. Pin documents or upload midterm papers to populate it!
            </div>
          ) : (
            (tab === 'midterms'
              ? midtermPapers
              : tab === 'important'
              ? importantQuestions
              : tab === 'unit-notes'
              ? unitNotes
              : revisionList
            ).map(renderDocRow)
          )}
        </div>
      )}
    </div>
  );
}
