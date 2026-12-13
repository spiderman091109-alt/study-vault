import React, { useEffect, useState } from 'react';
import { User as UserIcon, Sun, Moon, HardDrive, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const AVATAR_PRESETS = [
  'https://api.dicebear.com/9.x/avataaars/svg?seed=Aarav',
  'https://api.dicebear.com/9.x/avataaars/svg?seed=Priya',
  'https://api.dicebear.com/9.x/avataaars/svg?seed=Rohan',
  'https://api.dicebear.com/9.x/avataaars/svg?seed=Maya',
];

export function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [collegeName, setCollegeName] = useState(user?.collegeName || '');
  const [courseBranch, setCourseBranch] = useState(user?.courseBranch || '');
  const [currentSemester, setCurrentSemester] = useState(user?.currentSemester || 3);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || AVATAR_PRESETS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setCollegeName(user.collegeName || '');
      setCourseBranch(user.courseBranch || '');
      setCurrentSemester(user.currentSemester || 1);
      setAvatarUrl(user.avatarUrl || AVATAR_PRESETS[0]);
    }
  }, [user]);

  if (!user) return null;

  const usedMb = (user.storageUsedBytes / (1024 * 1024)).toFixed(2);
  const limitMb = (user.storageLimitBytes / (1024 * 1024)).toFixed(0);
  const storagePct = Math.min(100, Math.round((user.storageUsedBytes / user.storageLimitBytes) * 100));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ fullName, collegeName, courseBranch, currentSemester, avatarUrl });
      showToast('Profile settings saved!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTheme = async (theme: 'light' | 'dark') => {
    try {
      await updateProfile({ theme });
      showToast(`Switched to ${theme} mode`);
    } catch {
      showToast('Failed to switch theme', 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Profile & Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your student profile, appearance, and private storage quota
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center gap-4">
            <img
              src={avatarUrl || AVATAR_PRESETS[0]}
              alt={fullName}
              className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 object-cover"
            />
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Choose Avatar</p>
              <div className="flex items-center gap-2">
                {AVATAR_PRESETS.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setAvatarUrl(url)}
                    className={`w-9 h-9 rounded-xl overflow-hidden border-2 transition-all ${
                      avatarUrl === url ? 'border-[#3B82F6] scale-105' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt="avatar preset" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Student Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Email</label>
              <input
                disabled
                type="email"
                value={user.email}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/50 text-sm text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">College Name</label>
              <input
                type="text"
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Current Semester</label>
              <select
                value={currentSemester}
                onChange={(e) => setCurrentSemester(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Course & Branch</label>
              <input
                type="text"
                value={courseBranch}
                onChange={(e) => setCourseBranch(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white text-sm font-semibold shadow-md"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Right Column: Theme + Storage */}
        <div className="space-y-5">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#8B5CF6]" />
              Appearance
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleTheme('light')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  user.theme === 'light'
                    ? 'border-[#3B82F6] bg-blue-50 text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <Sun className="w-4 h-4" /> Light
              </button>
              <button
                type="button"
                onClick={() => handleTheme('dark')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  user.theme === 'dark'
                    ? 'border-[#3B82F6] bg-blue-950/50 text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <Moon className="w-4 h-4" /> Dark
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#06B6D4]" />
              Vault Storage
            </h2>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-bold text-slate-900 dark:text-white">{usedMb} MB</span>
              <span className="text-xs text-slate-400">of {limitMb} MB used</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#3B82F6] via-[#8B5CF6] to-[#06B6D4] rounded-full"
                style={{ width: `${Math.max(storagePct, 3)}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your PDFs and handwritten notes are stored privately for your account only.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
