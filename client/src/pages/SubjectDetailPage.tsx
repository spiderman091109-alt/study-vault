import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  FileText,
  Plus,
  Trash2,
  Upload,
  Bookmark,
  Download,
} from 'lucide-react';
import { api, getDocumentFileUrl } from '../api';
import type { StudyDocument, Subject, Unit } from '../types';
import { useToast } from '../context/ToastContext';

interface SubjectDetailPageProps {
  refreshTrigger: number;
  onOpenUploadFor: (subjectId: string, unitId?: string) => void;
  onPreviewDoc: (doc: StudyDocument) => void;
  onSubjectsChanged: () => void;
}

export function SubjectDetailPage({
  refreshTrigger,
  onOpenUploadFor,
  onPreviewDoc,
  onSubjectsChanged,
}: SubjectDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
  const [newUnitTitle, setNewUnitTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    if (!id) return;
    try {
      const [{ subject: subj }, { documents }] = await Promise.all([
        api.subjects.get(id),
        api.documents.list({ subjectId: id }),
      ]);
      setSubject(subj);
      setDocs(documents);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load subject', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id, refreshTrigger]);

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !newUnitTitle.trim()) return;
    try {
      await api.subjects.addUnit(id, { title: newUnitTitle.trim() });
      setNewUnitTitle('');
      showToast('Unit added');
      loadData();
      onSubjectsChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add unit', 'error');
    }
  };

  const handleToggleUnit = async (u: Unit) => {
    if (!id) return;
    try {
      await api.subjects.updateUnit(id, u.id, { isCompleted: !u.isCompleted });
      loadData();
      onSubjectsChanged();
    } catch {
      showToast('Failed to update unit', 'error');
    }
  };

  const handleDeleteUnit = async (u: Unit) => {
    if (!id) return;
    try {
      await api.subjects.deleteUnit(id, u.id);
      if (selectedUnitId === u.id) setSelectedUnitId('all');
      showToast('Unit removed');
      loadData();
      onSubjectsChanged();
    } catch {
      showToast('Failed to delete unit', 'error');
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-400">Loading subject workspace...</div>;
  }

  if (!subject) {
    return (
      <div className="py-12 text-center">
        <p className="text-slate-500">Subject not found.</p>
        <Link to="/subjects" className="text-[#3B82F6] text-sm font-semibold hover:underline mt-2 inline-block">
          Back to My Subjects
        </Link>
      </div>
    );
  }

  const filteredDocs =
    selectedUnitId === 'all' ? docs : docs.filter((d) => d.unitId === selectedUnitId);

  const completedUnits = subject.units.filter((u) => u.isCompleted).length;
  const unitPct = subject.units.length > 0 ? Math.round((completedUnits / subject.units.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <Link
        to="/subjects"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#3B82F6] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to My Subjects
      </Link>

      {/* Header */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-mono font-bold text-sm shadow-md shrink-0"
            style={{ backgroundColor: subject.color }}
          >
            {subject.code}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Semester {subject.semester}
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {unitPct}% Units Completed
              </span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {subject.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{subject.description}</p>
          </div>
        </div>

        <button
          onClick={() => onOpenUploadFor(subject.id, selectedUnitId !== 'all' ? selectedUnitId : undefined)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] shadow-md shrink-0"
        >
          <Upload className="w-4 h-4" />
          Upload to Subject
        </button>
      </div>

      {/* Units + Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Units Column */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Subject Units</h2>
            <button
              onClick={() => setSelectedUnitId('all')}
              className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                selectedUnitId === 'all'
                  ? 'bg-[#3B82F6] text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All ({docs.length})
            </button>
          </div>

          <div className="space-y-2">
            {subject.units.map((u) => {
              const count = docs.filter((d) => d.unitId === u.id).length;
              const active = selectedUnitId === u.id;
              return (
                <div
                  key={u.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all ${
                    active
                      ? 'border-[#3B82F6] bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <button
                    onClick={() => handleToggleUnit(u)}
                    className="shrink-0 text-slate-400 hover:text-emerald-500"
                    title="Toggle unit completion"
                  >
                    {u.isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    onClick={() => setSelectedUnitId(u.id)}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="text-xs font-bold text-[#3B82F6]">Unit {u.unitNumber}</p>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{u.title}</p>
                  </button>
                  <span className="text-xs text-slate-400 px-1.5">{count}</span>
                  <button
                    onClick={() => handleDeleteUnit(u)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                    title="Delete unit"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddUnit} className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={newUnitTitle}
              onChange={(e) => setNewUnitTitle(e.target.value)}
              placeholder="New unit title..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-[#3B82F6] text-white text-xs font-semibold hover:bg-blue-600"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Documents Column */}
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-display text-base font-bold mb-4">
            {selectedUnitId === 'all'
              ? `All ${subject.name} Materials (${filteredDocs.length})`
              : `Unit Materials (${filteredDocs.length})`}
          </h2>

          {filteredDocs.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No materials uploaded for this selection yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => onPreviewDoc(doc)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-[#3B82F6]/40 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: subject.color }}
                    >
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {doc.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {doc.unitNumber ? `Unit ${doc.unitNumber} • ` : ''}
                        {doc.category} • {(doc.fileSize / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {doc.isBookmarked && <Bookmark className="w-4 h-4 text-amber-500 fill-amber-500" />}
                    <a
                      href={getDocumentFileUrl(doc.id, { download: true })}
                      download={doc.fileName}
                      className="p-2 rounded-lg text-slate-400 hover:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
