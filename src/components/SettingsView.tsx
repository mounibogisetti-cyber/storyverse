import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudOff,
  Download,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { StoryVerseState, UserProfile } from '../types/storyverse';
import { STORY_GENRES } from '../data/programData';
import { checkServerHealth } from '../services/api';
import { localStorageAdapter } from '../services/storage';
import { useAuth } from '../contexts/AuthContext';
import {
  CloudSyncPreview,
  SyncResolutionStrategy,
  inspectCloudWorkspace,
  syncLocalAndCloud,
} from '../services/cloudSync';

interface SettingsViewProps {
  state: StoryVerseState;
  cloudSyncEnabled: boolean;
  lastSyncedAt: string | null;
  syncRevision: number;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onImportState: (nextState: StoryVerseState) => void;
  onApplyCloudSync: (
    mergedState: StoryVerseState,
    revision: number,
    syncedAt: string,
    enableAutoSync: boolean
  ) => void;
  onDisableCloudSync: () => void;
  onResetAll: () => void;
}

export function SettingsView({
  state,
  cloudSyncEnabled,
  lastSyncedAt,
  syncRevision,
  onUpdateProfile,
  onImportState,
  onApplyCloudSync,
  onDisableCloudSync,
  onResetAll,
}: SettingsViewProps) {
  const {
    user,
    emailVerified,
    quota,
    openAuthPrompt,
    signOutUser,
    resendVerificationEmail,
    refreshUser,
    refreshQuota,
  } = useAuth();

  const [name, setName] = useState(state.profile.name);
  const [genre, setGenre] = useState(state.profile.preferredGenre);
  const [dailyGoal, setDailyGoal] = useState(state.profile.dailyWordGoal);
  const [saved, setSaved] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [health, setHealth] = useState<{
    ok: boolean;
    aiConfigured: boolean;
    authConfigured?: boolean;
  } | null>(null);

  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncPreview, setSyncPreview] = useState<CloudSyncPreview | null>(null);
  const [strategy, setStrategy] = useState<SyncResolutionStrategy>('merge');
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  const summary = localStorageAdapter.getStorageSummary(state);

  useEffect(() => {
    checkServerHealth()
      .then((res) => setHealth(res))
      .catch(() => setHealth({ ok: false, aiConfigured: false }));
  }, []);

  const handleSave = () => {
    onUpdateProfile({
      name: name.trim() || 'Writer',
      preferredGenre: genre,
      dailyWordGoal: Math.max(50, Number(dailyGoal) || 250),
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  const handleExport = () => {
    const json = localStorageAdapter.exportJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `storyverse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setImportMessage(null);
    if (file.size > MAX_BACKUP_BYTES) {
      setImportError('Backup file is too large (maximum allowed size is 5 MB).');
      return;
    }
    if (file.type && file.type !== 'application/json' && !file.name.toLowerCase().endsWith('.json')) {
      setImportError('Please choose a valid .json StoryVerse backup file.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setImportError('Could not read that file. Please try again.');
    };
    reader.onload = () => {
      try {
        const { state: imported, warnings } = localStorageAdapter.importJson(String(reader.result));
        onImportState(imported);
        setName(imported.profile.name);
        setGenre(imported.profile.preferredGenre);
        setDailyGoal(imported.profile.dailyWordGoal);
        setImportMessage(
          warnings.length > 0
            ? `Backup restored with notices: ${warnings.join(' ')}`
            : 'Backup validated and restored safely.'
        );
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'That file does not look like a valid backup.'
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-3xl space-y-8 sv-fade-in">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold text-[#2A2338]">Settings</h1>
        <p className="text-[15px] text-[#5D5371]">
          Personalize your writing sanctuary and manage backups and local persistence.
        </p>
      </div>

      {/* Profile preferences */}
      <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
        <h2 className="font-display text-xl font-medium text-[#2A2338]">Writer Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="writer-name" className="text-xs font-medium text-[#5D5371]">
              Display Name
            </label>
            <input
              id="writer-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-4 py-2.5 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="daily-goal" className="text-xs font-medium text-[#5D5371]">
              Daily Word Goal
            </label>
            <input
              id="daily-goal"
              type="number"
              min={50}
              max={5000}
              step={25}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-4 py-2.5 text-sm text-[#2A2338] tabular-nums focus:bg-white focus:border-[#734FA8] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="preferred-genre" className="text-xs font-medium text-[#5D5371]">
            Preferred Story Genre
          </label>
          <select
            id="preferred-genre"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="w-full sm:w-auto min-w-[240px] rounded-xl border border-[#DFD5EC] bg-[#FAF8FC] px-4 py-2.5 text-sm text-[#2A2338] focus:bg-white focus:border-[#734FA8] focus:outline-none"
          >
            {STORY_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-2 flex items-center gap-3">
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90]"
          >
            {saved ? <Check className="w-4 h-4" /> : null}
            <span>{saved ? 'Saved' : 'Save Preferences'}</span>
          </button>
        </div>
      </section>

      {/* Account, Quota & Cloud Sync */}
      <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-medium text-[#2A2338]">
              Account, Quota &amp; Cloud Sync
            </h2>
            <p className="text-sm text-[#5D5371] leading-relaxed">
              Sign in with Google or email to access protected AI coaching quotas and optional
              private cloud sync across devices.
            </p>
          </div>
          {user && (
            <button
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DED4ED] bg-[#FAF8FC] px-3.5 py-2 text-xs font-medium text-[#463C5A] hover:bg-[#F3EFF9]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="rounded-xl bg-[#FAF8FC] border border-[#E9E2F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-medium text-[#2A2338] flex items-center gap-2">
                <CloudOff className="w-4 h-4 text-[#746988]" />
                <span>Local-Only Mode Active</span>
              </div>
              <p className="text-xs text-[#655B78] leading-relaxed">
                Your stories, drafts, vocabulary, and progress stay safely in browser{' '}
                <code>localStorage</code>. Sign in whenever you want AI coaching or cloud sync.
              </p>
            </div>
            <button
              onClick={() =>
                openAuthPrompt(
                  'Sign in with Google or email to unlock verified AI coaching and optional Firestore cloud sync.'
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#734FA8] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#5F3F90] whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in / Create Account</span>
            </button>
          </div>
        ) : !emailVerified ? (
          <div className="rounded-xl bg-[#FDF8EF] border border-[#EEDBB5] p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-[#6E4D14]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-medium">Verify your email ({user.email})</div>
                <p className="text-xs leading-relaxed">
                  Cloud sync and protected AI endpoints require a verified email address. Check your
                  inbox and click the verification link, then refresh below.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={async () => {
                  setVerifyNotice(null);
                  await resendVerificationEmail();
                  setVerifyNotice('Verification email sent.');
                }}
                className="rounded-lg border border-[#E2C78E] bg-white px-3 py-1.5 text-xs font-medium text-[#6E4D14] hover:bg-[#FAF2E1]"
              >
                Resend Verification Email
              </button>
              <button
                onClick={async () => {
                  setVerifyNotice(null);
                  const ok = await refreshUser();
                  setVerifyNotice(
                    ok
                      ? 'Email verified! AI coaching and cloud sync are unlocked.'
                      : 'Still awaiting verification — check your inbox and try again.'
                  );
                }}
                className="rounded-lg bg-[#734FA8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#5F3F90]"
              >
                I&apos;ve Verified — Refresh
              </button>
            </div>
            {verifyNotice && <p className="text-xs font-medium text-[#5A3A8A]">{verifyNotice}</p>}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#F3FAF6] border border-[#CBE6D8] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-[#24573F]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <div>
                  <span className="font-medium">{user.email}</span>
                  <span className="text-xs text-[#3C7458] ml-2">Verified account</span>
                </div>
              </div>
              {quota && (
                <button
                  onClick={() => void refreshQuota()}
                  className="text-xs font-mono text-[#24573F] hover:underline tabular-nums"
                  title="Click to refresh quota"
                >
                  AI quota: {quota.dailyRemaining}/{quota.dailyLimit} today · {quota.minuteUsed}/
                  {quota.minuteLimit} min
                </button>
              )}
            </div>

            {/* Safe local-to-cloud inspection & conflict resolution */}
            <div className="rounded-xl bg-[#FAF8FC] border border-[#E9E2F2] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-[#2A2338] flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-[#734FA8]" />
                    <span>
                      {cloudSyncEnabled
                        ? 'Private Cloud Sync Enabled'
                        : 'Local Storage Only (Cloud Sync Optional)'}
                    </span>
                  </div>
                  <p className="text-xs text-[#655B78]">
                    {lastSyncedAt
                      ? `Last synced ${new Date(lastSyncedAt).toLocaleString()} (rev ${syncRevision}).`
                      : 'Run a conflict check before migrating local data to Firestore.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncError(null);
                      setSyncMessage(null);
                      setSyncBusy(true);
                      try {
                        const preview = await inspectCloudWorkspace(user.uid, state);
                        setSyncPreview(preview);
                        setStrategy('merge');
                      } catch (err) {
                        setSyncError(
                          err instanceof Error ? err.message : 'Could not inspect cloud workspace.'
                        );
                      } finally {
                        setSyncBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#734FA8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
                  >
                    {syncBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>{cloudSyncEnabled ? 'Inspect & Sync Now' : 'Check & Enable Sync'}</span>
                  </button>
                  {cloudSyncEnabled && (
                    <button
                      onClick={onDisableCloudSync}
                      className="rounded-xl border border-[#DED4ED] bg-white px-3 py-2 text-xs font-medium text-[#655B78] hover:text-[#2A2338]"
                    >
                      Pause Sync
                    </button>
                  )}
                </div>
              </div>

              {syncPreview && (
                <div className="rounded-xl bg-white border border-[#DFD5EC] p-4 space-y-3 text-xs">
                  <div className="font-semibold text-[#2A2338]">
                    {syncPreview.cloudExists
                      ? 'Conflict Check Complete — Choose How to Sync'
                      : 'No Existing Cloud Workspace Found'}
                  </div>
                  <div className="grid grid-cols-3 gap-2 tabular-nums text-[#524866]">
                    <div className="rounded-lg bg-[#FAF8FC] p-2.5">
                      <div className="text-[#746988]">Stories</div>
                      <div className="font-medium text-[#2A2338]">
                        Local {syncPreview.localStories} · Cloud {syncPreview.cloudStories}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAF8FC] p-2.5">
                      <div className="text-[#746988]">Drafts</div>
                      <div className="font-medium text-[#2A2338]">
                        Local {syncPreview.localDrafts} · Cloud {syncPreview.cloudDrafts}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FAF8FC] p-2.5">
                      <div className="text-[#746988]">Vocabulary</div>
                      <div className="font-medium text-[#2A2338]">
                        Local {syncPreview.localVocab} · Cloud {syncPreview.cloudVocab}
                      </div>
                    </div>
                  </div>

                  {(syncPreview.conflictingStoryTitles.length > 0 ||
                    syncPreview.conflictingDraftTitles.length > 0 ||
                    syncPreview.profileDiff) && (
                    <div className="rounded-lg bg-[#FDF8EF] border border-[#EEDBB5] p-3 text-[#6E4D14] space-y-1">
                      <div className="font-medium">Differences detected:</div>
                      {syncPreview.conflictingStoryTitles.length > 0 && (
                        <div>Stories: {syncPreview.conflictingStoryTitles.join(', ')}</div>
                      )}
                      {syncPreview.conflictingDraftTitles.length > 0 && (
                        <div>Drafts: {syncPreview.conflictingDraftTitles.join(', ')}</div>
                      )}
                      {syncPreview.profileDiff && (
                        <div>
                          XP (Local {syncPreview.profileDiff.localXp} vs Cloud{' '}
                          {syncPreview.profileDiff.cloudXp}) · Streak (Local{' '}
                          {syncPreview.profileDiff.localStreak} vs Cloud{' '}
                          {syncPreview.profileDiff.cloudStreak})
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="sync-strategy"
                        checked={strategy === 'merge'}
                        onChange={() => setStrategy('merge')}
                        className="mt-0.5 accent-[#734FA8]"
                      />
                      <span>
                        <strong>Merge newest (Recommended)</strong> — combine unique items and keep
                        the latest updated version of each story/draft.
                      </span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="sync-strategy"
                        checked={strategy === 'prefer_local'}
                        onChange={() => setStrategy('prefer_local')}
                        className="mt-0.5 accent-[#734FA8]"
                      />
                      <span>
                        <strong>Prefer local browser data</strong> — keep this browser&apos;s
                        versions on conflicts and upload to cloud.
                      </span>
                    </label>
                    {syncPreview.cloudExists && (
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="sync-strategy"
                          checked={strategy === 'prefer_cloud'}
                          onChange={() => setStrategy('prefer_cloud')}
                          className="mt-0.5 accent-[#734FA8]"
                        />
                        <span>
                          <strong>Prefer cloud data</strong> — download cloud versions (a safety
                          backup snapshot is kept locally first).
                        </span>
                      </label>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      disabled={syncBusy}
                      onClick={async () => {
                        setSyncError(null);
                        setSyncMessage(null);
                        setSyncBusy(true);
                        try {
                          // Save a safety recovery snapshot in localStorage before applying cloud merge
                          localStorageAdapter.save(state);
                          const result = await syncLocalAndCloud(
                            user.uid,
                            state,
                            strategy,
                            syncPreview.cloudRevision
                          );
                          onApplyCloudSync(
                            result.mergedState,
                            result.syncRevision,
                            result.syncedAt,
                            true
                          );
                          setSyncPreview(null);
                          setSyncMessage(
                            `Synced safely (${result.uploadedCount} documents written, rev ${result.syncRevision}).`
                          );
                        } catch (err) {
                          setSyncError(
                            err instanceof Error ? err.message : 'Cloud sync failed.'
                          );
                        } finally {
                          setSyncBusy(false);
                        }
                      }}
                      className="rounded-lg bg-[#734FA8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#5F3F90] disabled:opacity-60"
                    >
                      {syncBusy ? 'Syncing...' : 'Apply & Sync Safely'}
                    </button>
                    <button
                      onClick={() => setSyncPreview(null)}
                      className="text-xs font-medium text-[#6E6482] hover:text-[#2A2338]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {syncMessage && <p className="text-xs font-medium text-[#2E6B4F]">{syncMessage}</p>}
              {syncError && <p className="text-xs font-medium text-[#84304E]">{syncError}</p>}
            </div>
          </div>
        )}
      </section>

      {/* AI Service Connection */}
      <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-medium text-[#2A2338]">AI Coaching Connection</h2>
          <button
            onClick={() =>
              checkServerHealth()
                .then((res) => setHealth(res))
                .catch(() => setHealth({ ok: false, aiConfigured: false, authConfigured: false }))
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#734FA8] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check again</span>
          </button>
        </div>
        <p className="text-sm text-[#5D5371] leading-relaxed">
          {health === null
            ? 'Checking server connection...'
            : health.aiConfigured
              ? health.authConfigured
                ? 'Server-side AI coaching and Firebase ID token verification are connected and active with per-user usage quotas.'
                : 'Server-side AI coaching is connected, but Firebase token verification project ID is not configured.'
              : 'The server is running, but the Gemini API key is not configured yet in the environment secrets. AI features will display a clear message until it is added.'}
        </p>
      </section>

      {/* Data Persistence & Backup */}
      <section className="bg-white border border-[#E9E2F2] rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-medium text-[#2A2338]">
            Data Persistence &amp; Backup
          </h2>
          <p className="text-sm text-[#5D5371] leading-relaxed">
            {cloudSyncEnabled
              ? 'Local browser storage stays active alongside your encrypted Firestore cloud sync for resilient offline continuity.'
              : 'Saved locally in your browser with an automatic recovery snapshot. Enable optional Cloud Sync above after verifying your account.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#FAF8FC] p-3.5">
            <div className="text-[#6E6482]">Stories</div>
            <div className="font-mono text-base font-semibold text-[#2A2338] tabular-nums mt-0.5">
              {summary.storiesCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF8FC] p-3.5">
            <div className="text-[#6E6482]">Studio Drafts</div>
            <div className="font-mono text-base font-semibold text-[#2A2338] tabular-nums mt-0.5">
              {summary.draftsCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF8FC] p-3.5">
            <div className="text-[#6E6482]">Before/After Saves</div>
            <div className="font-mono text-base font-semibold text-[#2A2338] tabular-nums mt-0.5">
              {summary.comparisonsCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF8FC] p-3.5">
            <div className="text-[#6E6482]">30-Day Days Done</div>
            <div className="font-mono text-base font-semibold text-[#2A2338] tabular-nums mt-0.5">
              {summary.programDaysCompleted}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF8FC] p-3.5">
            <div className="text-[#6E6482]">Assessments</div>
            <div className="font-mono text-base font-semibold text-[#2A2338] tabular-nums mt-0.5">
              {summary.assessmentsCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF8FC] p-3.5">
            <div className="text-[#6E6482]">Local Storage Size</div>
            <div className="font-mono text-base font-semibold text-[#2A2338] tabular-nums mt-0.5">
              {(summary.approxBytes / 1024).toFixed(1)} KB
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DED4ED] bg-[#FAF8FC] px-4 py-2 text-xs font-medium text-[#463C5A] hover:bg-[#F3EFF9]"
          >
            <Download className="w-4 h-4" />
            <span>Export Validated JSON Backup</span>
          </button>

          <label className="inline-flex items-center gap-2 rounded-xl border border-[#DED4ED] bg-[#FAF8FC] px-4 py-2 text-xs font-medium text-[#463C5A] hover:bg-[#F3EFF9] cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Import &amp; Restore Backup</span>
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>

        {importMessage && <p className="text-xs text-[#2E6B4F] font-medium">{importMessage}</p>}
        {importError && <p className="text-xs text-[#84304E] font-medium">{importError}</p>}

        <div className="pt-4 border-t border-[#F1EBF8]">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-[#84304E] font-medium">
                Reset all local stories, drafts, and progress?
              </span>
              <button
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-[#9E3254] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#822643]"
              >
                Yes, Reset Everything
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="text-xs font-medium text-[#6E6482] hover:text-[#2A2338]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E3254] hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Local Workspace</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
