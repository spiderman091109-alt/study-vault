import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Info,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DOCUMENT_CATEGORIES, type StudyDocument, type Subject } from '../types';
import { api, getDocumentFileUrl } from '../api';
import { useToast } from '../context/ToastContext';

interface PdfPreviewModalProps {
  doc: StudyDocument | null;
  subjects: Subject[];
  onClose: () => void;
  onUpdated: (doc: StudyDocument) => void;
  onDeleted: (id: string) => void;
}

export function PdfPreviewModal({ doc, onClose, onUpdated, onDeleted }: PdfPreviewModalProps) {
  const { showToast } = useToast();
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (doc) {
      setShowDetails(false);
      setEditing(false);
      setTitle(doc.title);
      setDescription(doc.description);
      setCategory(doc.category);
      setTagsText(doc.tags.join(', '));
    }
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, onClose]);

  if (!doc) return null;

  const previewUrl = getDocumentFileUrl(doc.id, { view: true });
  const downloadUrl = getDocumentFileUrl(doc.id, { download: true });
  const isImage = doc.mimeType.startsWith('image/');

  const handleToggle = async (field: 'isBookmarked' | 'isCompleted' | 'inRevisionList') => {
    try {
      const nextVal = !doc[field];
      const { document: updated } = await api.documents.update(doc.id, { [field]: nextVal });
      onUpdated(updated);
      const labels = {
        isBookmarked: nextVal ? 'Added to Bookmarks' : 'Removed from Bookmarks',
        isCompleted: nextVal ? 'Marked as Completed!' : 'Marked as Pending',
        inRevisionList: nextVal ? 'Added to Revision List' : 'Removed from Revision List',
      };
      showToast(labels[field]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleSaveMeta = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const { document: updated } = await api.documents.update(doc.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      onUpdated(updated);
      setEditing(false);
      showToast('Document details updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.documents.delete(doc.id);
      onDeleted(doc.id);
      onClose();
      showToast('Document deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
      >
        {/* Full-Screen Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors shrink-0 cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: doc.subjectColor || '#3B82F6' }}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">{doc.title}</h3>
              <p className="text-xs text-slate-400 truncate">
                {doc.subjectName} {doc.unitNumber ? `• Unit ${doc.unitNumber}` : ''} • {doc.category} •{' '}
                {(doc.fileSize / 1024).toFixed(1)} KB
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleToggle('isBookmarked')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                doc.isBookmarked
                  ? 'bg-amber-950/60 border-amber-700 text-amber-300'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${doc.isBookmarked ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{doc.isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>

            <button
              onClick={() => handleToggle('isCompleted')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                doc.isCompleted
                  ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{doc.isCompleted ? 'Completed' : 'Mark Done'}</span>
            </button>

            <button
              onClick={() => setShowDetails((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                showDetails
                  ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Details</span>
            </button>

            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors"
              title="Open in new browser tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden md:inline">New Tab</span>
            </a>

            <a
              href={downloadUrl}
              download={doc.fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#3B82F6] text-white hover:bg-blue-600 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Full-Screen PDF Viewer Area */}
        <div className="flex-1 flex overflow-hidden min-h-0 relative">
          <div className="flex-1 min-w-0 min-h-0 bg-slate-950 flex items-center justify-center overflow-hidden">
            {isImage ? (
              <img src={previewUrl} alt={doc.title} className="max-h-full max-w-full object-contain p-4" />
            ) : (
              <iframe
                title={doc.title}
                src={`${previewUrl}#view=FitH`}
                className="w-full h-full border-0 block bg-white"
              />
            )}
          </div>

          {showDetails && (
            <div className="w-80 shrink-0 border-l border-slate-800 p-5 overflow-y-auto space-y-5 bg-slate-900 text-slate-100 z-20">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Document Details</h4>
                <button
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6] hover:underline"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {editing ? 'Cancel' : 'Rename / Edit'}
                </button>
              </div>

              {editing ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-slate-400">Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-400">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white"
                    >
                      {DOCUMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-400">Tags</label>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-400">Description</label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white"
                    />
                  </div>
                  <button
                    onClick={handleSaveMeta}
                    disabled={saving}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-[#3B82F6] text-white text-sm font-semibold hover:bg-blue-600"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-400 mb-1">Description</p>
                    <p className="text-slate-300 leading-relaxed">
                      {doc.description || 'No description added.'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 mb-1.5">Tags</p>
                    <div className="flex flex-wrap gap-1.5">
                      {doc.tags.length > 0 ? (
                        doc.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No tags</span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleToggle('inRevisionList')}
                    className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      doc.inRevisionList
                        ? 'bg-purple-950/50 border-purple-700 text-purple-300'
                        : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    {doc.inRevisionList ? 'In Semester Revision List' : 'Add to Revision List'}
                  </button>

                  <div className="pt-4 border-t border-slate-800">
                    <button
                      onClick={handleDelete}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete Document
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
