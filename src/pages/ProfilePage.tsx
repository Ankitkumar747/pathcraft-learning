import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { updateUserProfileFields } from '../services/firestoreService';
import { formatFriendlyError } from '../utils/errorFormat';

export function ProfilePage() {
  const { user, profile, isAdmin, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [learningGoal, setLearningGoal] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPreferredLanguage(profile.preferredLanguage || 'English');
      setLearningGoal(profile.learningGoal || '');
      setBio(profile.bio || '');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      await updateUserProfileFields(user.uid, {
        displayName,
        preferredLanguage,
        learningGoal,
        bio,
      });
      await refreshProfile();
      setSavedMsg('Profile preferences updated.');
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout breadcrumb="Profile">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            Learner Profile
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Manage your account information and personalized learning preferences.
          </p>
        </div>

        {savedMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200">
            {savedMsg}
          </div>
        )}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
        >
          <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>Email: <strong className="text-slate-800 dark:text-slate-200">{user?.email}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Role: <strong className="text-slate-800 dark:text-slate-200">{isAdmin ? 'Admin' : 'Student'}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Email Verified: <strong className="text-slate-800 dark:text-slate-200">{user?.emailVerified ? 'Yes' : 'Pending'}</strong></span>
          </div>

          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium mb-1.5">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="prof-lang" className="block text-sm font-medium mb-1.5">
              Preferred Learning Language
            </label>
            <input
              id="prof-lang"
              type="text"
              maxLength={60}
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="prof-goal" className="block text-sm font-medium mb-1.5">
              Primary Learning Goal
            </label>
            <input
              id="prof-goal"
              type="text"
              maxLength={300}
              value={learningGoal}
              onChange={(e) => setLearningGoal(e.target.value)}
              placeholder="e.g., Master Full-Stack Web Development & Distributed Systems"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-sm font-medium mb-1.5">
              Study Background / Notes
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              maxLength={600}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
