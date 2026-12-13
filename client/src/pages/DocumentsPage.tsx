import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bookmark,
  CheckCircle2,
  Download,
  FileText,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, getDocumentFileUrl } from '../api';
import { DOCUMENT_CATEGORIES, type StudyDocument, type Subject } from '../types';
import { useToast } from '../context/ToastContext';
import { ListSkeleton } from '../components/Skeleton';

interface DocumentsPageProps {
  title: string;
  subtitle: string;
  mode: 'all' | 'midterm' | 'recent';
  subjects: Subject[];
  refreshTrigger: number;
  onOpenUpload: (defaultCategory?: string) => void;
  onPreviewDoc: (doc: StudyDocument) => void;
}

export function DocumentsPage({
  title,
  subtitle,
  mode,
  subjects,
  refreshTrigger,
  onOpenUpload,
  onPreviewDoc,
}: DocumentsPageProps) {
  const { showToast } = useToast();
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectId, setSubjectId] = useState('all');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState(mode === 'recent' ? 'viewed' : 'date_desc');

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const { documents } = await api.documents.list({
        search: search.trim() || undefined,
        subjectId: subjectId !== 'all' ? subjectId : undefined,
        category: category !== 'all' ? category : undefined,
        midtermOnly: mode === 'midterm' ? 'true' : undefined,
        sort,
      });
      setDocs(documents);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load documents', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchDocs, 150);
    return () => clearTimeout(t);
  }, [search, subjectId, category, sort, mode, refreshTrigger]);

  const toggleBookmark = async (doc: StudyDocument) => {
    try {
      const { document: updated } = await api.documents.update(doc.id, { isBookmarked: !doc.isBookmarked });
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      showToast(updated.isBookmarked ? 'Bookmarked!' : 'Bookmark removed');
    } catch {
      showToast('Action failed', 'error');
    }
  };

  const handleDelete = async (doc: StudyDocument) => {
    if (!confirm(`Delete "${doc.title}"?`)) return;
    try {
      await api.documents.delete(doc.id);
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      showToast('Document deleted');
    } catch {
      showToast('Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">{title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <button
          onClick={() => onOpenUpload(mode === 'midterm' ? 'Midterm Question Papers' : undefined)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] shadow-md"
        >
          <Upload className="w-4 h-4" />
          Upload PDFs
        </button>
      </div>

      {/* Filters & Search Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, tags, unit..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
          />
        </div>

        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        >
          <option value="all">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} — {s.name}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        >
          <option value="all">All Categories</option>
          {DOCUMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        >
          <option value="date_desc">Newest First</option>
          <option value="date_asc">Oldest First</option>
          <option value="subject">Sort by Subject</option>
          <option value="category">Sort by Document Type</option>
          <option value="title">Sort by Title (A-Z)</option>
          <option value="viewed">Recently Viewed</option>
        </select>
      </div>

      {/* Document List */}
      {loading ? (
        <ListSkeleton rows={6} />
      ) : docs.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-700 dark:text-slate-200">No documents found</p>
          <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or upload a new PDF.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((doc, idx) => (
            <motion.div
              key={doc.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.03, 0.25) }}
              onClick={() => onPreviewDoc(doc)}
              className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm hover:shadow-md hover:border-[#3B82F6]/40 cursor-pointer transition-all flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                    style={{ backgroundColor: doc.subjectColor || '#3B82F6' }}
                  >
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white truncate group-hover:text-[#3B82F6] transition-colors">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {doc.subjectName} {doc.unitNumber ? `• Unit ${doc.unitNumber}` : ''}
                    </p>
                  </div>
                </div>

                {doc.isCompleted && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3 h-3" /> Done
                  </span>
                )}
              </div>

              {doc.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{doc.description}</p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-[#3B82F6]">
                    {doc.category}
                  </span>
                  {doc.tags.slice(0, 2).map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                    >
                      #{t}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => toggleBookmark(doc)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      doc.isBookmarked
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                        : 'text-slate-400 hover:text-amber-500'
                    }`}
                    title="Bookmark"
                  >
                    <Bookmark className={`w-4 h-4 ${doc.isBookmarked ? 'fill-current' : ''}`} />
                  </button>
                  <a
                    href={getDocumentFileUrl(doc.id, { download: true })}
                    download={doc.fileName}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#3B82F6]"
                    title="Download"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => handleDelete(doc)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
