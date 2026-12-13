import { useEffect, useState } from 'react';
import { Bookmark, FolderHeart, Plus, Trash2, FileText, Download } from 'lucide-react';
import { api, getDocumentFileUrl } from '../api';
import type { FavoriteCollection, StudyDocument } from '../types';
import { useToast } from '../context/ToastContext';

interface BookmarksPageProps {
  refreshTrigger: number;
  onPreviewDoc: (doc: StudyDocument) => void;
}

const COL_COLORS = ['#8B5CF6', '#3B82F6', '#06B6D4', '#10B981', '#EC4899'];

export function BookmarksPage({ refreshTrigger, onPreviewDoc }: BookmarksPageProps) {
  const { showToast } = useToast();
  const [bookmarkedDocs, setBookmarkedDocs] = useState<StudyDocument[]>([]);
  const [allDocs, setAllDocs] = useState<StudyDocument[]>([]);
  const [collections, setCollections] = useState<FavoriteCollection[]>([]);
  const [activeCollectionId, setActiveCollectionId] = useState<string>('bookmarked');
  const [newColName, setNewColName] = useState('');
  const [newColColor, setNewColColor] = useState(COL_COLORS[0]);

  const loadData = async () => {
    try {
      const [{ documents }, { collections: cols }] = await Promise.all([
        api.documents.list(),
        api.collections.list(),
      ]);
      setAllDocs(documents);
      setBookmarkedDocs(documents.filter((d) => d.isBookmarked));
      setCollections(cols);
    } catch {
      showToast('Failed to load bookmarks', 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshTrigger]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    try {
      await api.collections.create({ name: newColName.trim(), color: newColColor });
      setNewColName('');
      showToast('Collection created');
      loadData();
    } catch {
      showToast('Could not create collection', 'error');
    }
  };

  const handleDeleteCollection = async (id: string) => {
    try {
      await api.collections.delete(id);
      if (activeCollectionId === id) setActiveCollectionId('bookmarked');
      showToast('Collection deleted');
      loadData();
    } catch {
      showToast('Delete failed', 'error');
    }
  };

  const handleToggleInCollection = async (collectionId: string, documentId: string) => {
    try {
      const res = await api.collections.toggleDocument(collectionId, documentId);
      showToast(res.added ? 'Added to collection' : 'Removed from collection');
      loadData();
    } catch {
      showToast('Update failed', 'error');
    }
  };

  const activeCollection = collections.find((c) => c.id === activeCollectionId);
  const displayedDocs =
    activeCollectionId === 'bookmarked'
      ? bookmarkedDocs
      : allDocs.filter((d) => activeCollection?.documentIds.includes(d.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Bookmarks & Favorite Collections
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Quickly access your starred PDFs, formula sheets, and custom study collections
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Collections Sidebar */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <FolderHeart className="w-5 h-5 text-[#8B5CF6]" />
            Collections
          </h2>

          <div className="space-y-1.5">
            <button
              onClick={() => setActiveCollectionId('bookmarked')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                activeCollectionId === 'bookmarked'
                  ? 'bg-[#3B82F6] text-white'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2">
                <Bookmark className="w-4 h-4" />
                All Bookmarked PDFs
              </span>
              <span className="text-xs opacity-80">{bookmarkedDocs.length}</span>
            </button>

            {collections.map((col) => (
              <div
                key={col.id}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  activeCollectionId === col.id
                    ? 'bg-[#8B5CF6] text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <button
                  onClick={() => setActiveCollectionId(col.id)}
                  className="flex-1 flex items-center gap-2 text-left min-w-0"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: col.color }} />
                  <span className="truncate">{col.name}</span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs opacity-80">{col.documentIds.length}</span>
                  <button
                    onClick={() => handleDeleteCollection(col.id)}
                    className="opacity-70 hover:opacity-100"
                    title="Delete collection"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateCollection} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="New collection name..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5">
                {COL_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColColor(c)}
                    className={`w-5 h-5 rounded-full ${newColColor === c ? 'ring-2 ring-offset-1 ring-slate-400' : ''}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Create
              </button>
            </div>
          </form>
        </div>

        {/* Documents */}
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h2 className="font-display text-base font-bold">
            {activeCollectionId === 'bookmarked' ? 'Starred Materials' : activeCollection?.name} ({displayedDocs.length})
          </h2>

          {displayedDocs.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No documents here yet. Star any PDF or assign it to a collection below!
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayedDocs.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => onPreviewDoc(doc)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-[#3B82F6]/40 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: doc.subjectColor || '#3B82F6' }}
                    >
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{doc.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {doc.subjectName} • {doc.category}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {collections.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) handleToggleInCollection(e.target.value, doc.id);
                        }}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      >
                        <option value="">+ Collection</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.documentIds.includes(doc.id) ? `✓ ${c.name}` : c.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <a
                      href={getDocumentFileUrl(doc.id, { download: true })}
                      download={doc.fileName}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#3B82F6]"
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
