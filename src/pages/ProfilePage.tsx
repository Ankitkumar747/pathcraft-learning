import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, CircleUserRound, GraduationCap, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { Button, PageContainer, PageHeader, StatusMessage } from '../components/PagePrimitives';
import { useAuth } from '../context/AuthContext';
import { updateUserProfileFields } from '../services/firestoreService';
import { formatFriendlyError } from '../utils/errorFormat';

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [learningGoal, setLearningGoal] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);

  const savedValues = useMemo(
    () => ({
      displayName: profile?.displayName || '',
      preferredLanguage: profile?.preferredLanguage || 'English',
      learningGoal: profile?.learningGoal || '',
      bio: profile?.bio || '',
    }),
    [profile]
  );
  const dirty = Boolean(profile) && (
    displayName !== savedValues.displayName ||
    preferredLanguage !== savedValues.preferredLanguage ||
    learningGoal !== savedValues.learningGoal ||
    bio !== savedValues.bio
  );
  const photoURL = profile?.photoURL || user?.photoURL;

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoURL]);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setPreferredLanguage(profile.preferredLanguage || 'English');
    setLearningGoal(profile.learningGoal || '');
    setBio(profile.bio || '');
  }, [profile]);

  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  const requestNavigation = (target: string) => {
    if (!dirty) return true;
    setPendingNavigation(target);
    setDiscardDialogOpen(true);
    return false;
  };

  const discardChanges = () => {
    setDisplayName(savedValues.displayName);
    setPreferredLanguage(savedValues.preferredLanguage);
    setLearningGoal(savedValues.learningGoal);
    setBio(savedValues.bio);
    setSavedMsg(null);
    setError(null);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !dirty || saving) return;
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
      setSavedMsg('Your profile changes have been saved.');
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save profile.'));
    } finally {
      setSaving(false);
    }
  };

  const initials =
    (displayName || profile?.displayName || user?.displayName || 'Learner')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'L';

  const confirmNavigation = () => {
    const target = pendingNavigation;
    setPendingNavigation(null);
    setDiscardDialogOpen(false);
    discardChanges();
    if (target) navigate(target);
  };

  return (
    <DashboardLayout breadcrumb="My Profile" navigationGuard={requestNavigation}>
      <PageContainer className="max-w-4xl space-y-6">
        <PageHeader
          title="My Profile"
          description="Manage your personal information and learning preferences."
        />

        <section className="surface-card flex flex-wrap items-center gap-4 p-5 sm:p-6" aria-label="Profile summary">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-lg font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
            {photoURL && !photoFailed ? (
              <img
                src={photoURL}
                alt=""
                onError={() => setPhotoFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold text-zinc-950 dark:text-white">
              {displayName || profile?.displayName || user?.displayName || 'Learner'}
            </p>
            <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">Learner account</p>
          </div>
          <div className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
            user?.emailVerified
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
          }`}>
            {user?.emailVerified ? <BadgeCheck className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            {user?.emailVerified ? 'Email verified' : 'Email verification pending'}
          </div>
        </section>

        {savedMsg && <StatusMessage tone="success">{savedMsg}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        <form onSubmit={handleSave} className="space-y-5">
          <section className="surface-card space-y-5 p-5 sm:p-6">
            <div className="flex items-start gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <CircleUserRound className="mt-0.5 h-5 w-5 text-indigo-600 dark:text-indigo-300" />
              <div>
                <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">Personal information</h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">The details associated with your learner account.</p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="mb-1.5 block text-sm font-medium">Full name</label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  maxLength={120}
                  value={displayName}
                  onChange={(event) => {
                    setDisplayName(event.target.value);
                    setSavedMsg(null);
                  }}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="mb-1.5 block text-sm font-medium">Email address</label>
                <input
                  id="prof-email"
                  type="email"
                  readOnly
                  value={profile?.email || user?.email || ''}
                  className="h-11 w-full cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                />
                <p className="mt-1 text-xs text-zinc-500">Email address is managed by your sign-in provider.</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-bio" className="mb-1.5 block text-sm font-medium">Study background / notes</label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  maxLength={600}
                  value={bio}
                  onChange={(event) => {
                    setBio(event.target.value);
                    setSavedMsg(null);
                  }}
                  className="w-full resize-y rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
            </div>
          </section>

          <section className="surface-card space-y-5 p-5 sm:p-6">
            <div className="flex items-start gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <GraduationCap className="mt-0.5 h-5 w-5 text-indigo-600 dark:text-indigo-300" />
              <div>
                <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">Learning preferences</h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Set the preferences used across your learning workspace.</p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-lang" className="mb-1.5 block text-sm font-medium">Preferred learning language</label>
                <input
                  id="prof-lang"
                  type="text"
                  maxLength={60}
                  value={preferredLanguage}
                  onChange={(event) => {
                    setPreferredLanguage(event.target.value);
                    setSavedMsg(null);
                  }}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label htmlFor="prof-goal" className="mb-1.5 block text-sm font-medium">Primary learning goal</label>
                <input
                  id="prof-goal"
                  type="text"
                  maxLength={300}
                  value={learningGoal}
                  onChange={(event) => {
                    setLearningGoal(event.target.value);
                    setSavedMsg(null);
                  }}
                  placeholder="What would you like to learn?"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse justify-between gap-3 pb-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={discardChanges}
              disabled={!dirty || saving}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              <RotateCcw className="h-4 w-4" /> Discard changes
            </button>
            <Button
              type="submit"
              disabled={!dirty || saving}
              variant="primary"
              className="min-h-11 px-5"
              leadingIcon={<Save className="h-4 w-4" />}
            >
              {saving ? 'Saving changes...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </PageContainer>
      <ConfirmDialog
        open={discardDialogOpen}
        title="Discard unsaved changes?"
        description="You have profile changes that have not been saved. Leave this page and discard them?"
        confirmLabel="Discard and Leave"
        cancelLabel="Stay on Page"
        destructive
        onCancel={() => {
          setDiscardDialogOpen(false);
          setPendingNavigation(null);
        }}
        onConfirm={confirmNavigation}
      />
    </DashboardLayout>
  );
}
