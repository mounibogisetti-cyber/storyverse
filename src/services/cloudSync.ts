import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ActivityItem,
  ComparisonRecord,
  EvolutionComparison,
  GameAttempt,
  MentorSession,
  MonthlyAssessment,
  ProgramDayProgress,
  ScenarioTemplate,
  Story,
  StoryVerseState,
  StudioDraft,
  VocabWord,
  WeeklyAssessment,
} from '../types/storyverse';
import { createInitialState, getTodayKey } from '../data/seedData';
import { sanitizeRichHtml } from '../utils/sanitizeHtml';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

export type SyncResolutionStrategy = 'merge' | 'prefer_local' | 'prefer_cloud';

export interface CloudSyncPreview {
  cloudExists: boolean;
  localStories: number;
  cloudStories: number;
  localDrafts: number;
  cloudDrafts: number;
  localVocab: number;
  cloudVocab: number;
  conflictingStoryTitles: string[];
  conflictingDraftTitles: string[];
  profileDiff: {
    localXp: number;
    cloudXp: number;
    localStreak: number;
    cloudStreak: number;
  } | null;
  cloudSnapshot: Partial<StoryVerseState> | null;
  cloudRevision: number;
}

export interface CloudSyncResult {
  mergedState: StoryVerseState;
  uploadedCount: number;
  syncRevision: number;
  syncedAt: string;
}

type RecordType =
  | 'game_attempt'
  | 'mentor_session'
  | 'comparison'
  | 'program_day'
  | 'weekly_assessment'
  | 'monthly_assessment'
  | 'evolution_comparison'
  | 'activity'
  | 'custom_scenario';

const ID_SAFE_REGEX = /^[a-zA-Z0-9_\-]+$/;

function toSafeDocId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  if (cleaned && ID_SAFE_REGEX.test(cleaned)) return cleaned;
  return `${prefix}-${Date.now()}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return value;
}

function ensureVerifiedOwner(expectedUid: string): void {
  const user = auth.currentUser;
  if (!user || user.uid !== expectedUid) {
    throw new Error('You must be signed in to sync with your cloud workspace.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before enabling cloud synchronization.');
  }
}

function isNewerIso(a?: string, b?: string): boolean {
  const ta = a ? Date.parse(a) : 0;
  const tb = b ? Date.parse(b) : 0;
  return (Number.isFinite(ta) ? ta : 0) >= (Number.isFinite(tb) ? tb : 0);
}

function safePayloadClone<T>(obj: T, maxSerializedBytes = 250000): T {
  const clean = stripUndefined(obj);
  const size = JSON.stringify(clean).length;
  if (size > maxSerializedBytes) {
    throw new Error('One of your entries exceeds the safe cloud document size limit.');
  }
  return clean;
}

async function ensureWorkspaceAnchor(uid: string, nextRevision: number): Promise<void> {
  const anchorPath = `users/${uid}`;
  const anchorRef = doc(db, 'users', uid);
  try {
    const existing = await getDoc(anchorRef);
    if (!existing.exists()) {
      await setDoc(anchorRef, {
        ownerId: uid,
        schemaVersion: 2,
        syncRevision: nextRevision,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        anchorRef,
        {
          schemaVersion: 2,
          syncRevision: nextRevision,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, anchorPath);
  }
}

export async function inspectCloudWorkspace(
  uid: string,
  localState: StoryVerseState
): Promise<CloudSyncPreview> {
  ensureVerifiedOwner(uid);
  const anchorRef = doc(db, 'users', uid);
  const anchorSnap = await getDoc(anchorRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `users/${uid}`)
  );

  if (!anchorSnap.exists()) {
    return {
      cloudExists: false,
      localStories: localState.stories.length,
      cloudStories: 0,
      localDrafts: localState.drafts.length,
      cloudDrafts: 0,
      localVocab: localState.vocab.length,
      cloudVocab: 0,
      conflictingStoryTitles: [],
      conflictingDraftTitles: [],
      profileDiff: null,
      cloudSnapshot: null,
      cloudRevision: 0,
    };
  }

  const cloudRevision = Number(anchorSnap.data()?.syncRevision) || 1;
  const cloudSnapshot = await loadCloudWorkspace(uid);

  const cloudStories = cloudSnapshot.stories ?? [];
  const cloudDrafts = cloudSnapshot.drafts ?? [];
  const cloudVocab = cloudSnapshot.vocab ?? [];

  const conflictingStoryTitles = localState.stories
    .filter((ls) => {
      const cs = cloudStories.find((item) => item.id === ls.id);
      return cs && cs.updatedAt !== ls.updatedAt && (cs.totalWords !== ls.totalWords || cs.status !== ls.status);
    })
    .map((s) => s.title);

  const conflictingDraftTitles = localState.drafts
    .filter((ld) => {
      const cd = cloudDrafts.find((item) => item.id === ld.id);
      return cd && cd.updatedAt !== ld.updatedAt && cd.plainText !== ld.plainText;
    })
    .map((d) => d.title);

  const cloudProfile = cloudSnapshot.profile;
  const profileDiff =
    cloudProfile &&
    (cloudProfile.xp !== localState.profile.xp ||
      cloudProfile.streak !== localState.profile.streak)
      ? {
          localXp: localState.profile.xp,
          cloudXp: cloudProfile.xp,
          localStreak: localState.profile.streak,
          cloudStreak: cloudProfile.streak,
        }
      : null;

  return {
    cloudExists: true,
    localStories: localState.stories.length,
    cloudStories: cloudStories.length,
    localDrafts: localState.drafts.length,
    cloudDrafts: cloudDrafts.length,
    localVocab: localState.vocab.length,
    cloudVocab: cloudVocab.length,
    conflictingStoryTitles,
    conflictingDraftTitles,
    profileDiff,
    cloudSnapshot,
    cloudRevision,
  };
}

export async function loadCloudWorkspace(uid: string): Promise<Partial<StoryVerseState>> {
  ensureVerifiedOwner(uid);

  const profilePath = `users/${uid}/private/profile`;
  const profileSnap = await getDoc(doc(db, 'users', uid, 'private', 'profile')).catch((err) =>
    handleFirestoreError(err, OperationType.GET, profilePath)
  );

  const storiesPath = `users/${uid}/stories`;
  const storiesSnap = await getDocs(
    query(collection(db, storiesPath), where('ownerId', '==', uid), limit(100))
  ).catch((err) => handleFirestoreError(err, OperationType.LIST, storiesPath));

  const draftsPath = `users/${uid}/drafts`;
  const draftsSnap = await getDocs(
    query(collection(db, draftsPath), where('ownerId', '==', uid), limit(100))
  ).catch((err) => handleFirestoreError(err, OperationType.LIST, draftsPath));

  const vocabPath = `users/${uid}/vocab`;
  const vocabSnap = await getDocs(
    query(collection(db, vocabPath), where('ownerId', '==', uid), limit(250))
  ).catch((err) => handleFirestoreError(err, OperationType.LIST, vocabPath));

  const recordsPath = `users/${uid}/records`;
  const recordsSnap = await getDocs(
    query(collection(db, recordsPath), where('ownerId', '==', uid), limit(300))
  ).catch((err) => handleFirestoreError(err, OperationType.LIST, recordsPath));

  const stories: Story[] = [];
  storiesSnap.forEach((snap) => {
    const data = snap.data();
    if (data?.payload && typeof data.payload === 'object') {
      stories.push(data.payload as Story);
    }
  });

  const drafts: StudioDraft[] = [];
  draftsSnap.forEach((snap) => {
    const data = snap.data();
    if (data?.payload && typeof data.payload === 'object') {
      const draft = data.payload as StudioDraft;
      drafts.push({
        ...draft,
        html: sanitizeRichHtml(draft.html ?? ''),
      });
    }
  });

  const vocab: VocabWord[] = [];
  vocabSnap.forEach((snap) => {
    const data = snap.data();
    if (data?.payload && typeof data.payload === 'object') {
      vocab.push(data.payload as VocabWord);
    }
  });

  const gameAttempts: GameAttempt[] = [];
  const mentorSessions: MentorSession[] = [];
  const comparisons: ComparisonRecord[] = [];
  const programProgress: Record<number, ProgramDayProgress> = {};
  const weeklyAssessments: WeeklyAssessment[] = [];
  const monthlyAssessments: MonthlyAssessment[] = [];
  const evolutionComparisons: EvolutionComparison[] = [];
  const activities: ActivityItem[] = [];
  const customScenarios: ScenarioTemplate[] = [];

  recordsSnap.forEach((snap) => {
    const data = snap.data();
    const t = data?.recordType as RecordType | undefined;
    const payload = data?.payload;
    if (!t || !payload || typeof payload !== 'object') return;
    switch (t) {
      case 'game_attempt':
        gameAttempts.push(payload as GameAttempt);
        break;
      case 'mentor_session':
        mentorSessions.push(payload as MentorSession);
        break;
      case 'comparison':
        comparisons.push(payload as ComparisonRecord);
        break;
      case 'program_day': {
        const dayObj = payload as ProgramDayProgress;
        if (typeof dayObj.day === 'number') {
          programProgress[dayObj.day] = dayObj;
        }
        break;
      }
      case 'weekly_assessment':
        weeklyAssessments.push(payload as WeeklyAssessment);
        break;
      case 'monthly_assessment':
        monthlyAssessments.push(payload as MonthlyAssessment);
        break;
      case 'evolution_comparison':
        evolutionComparisons.push(payload as EvolutionComparison);
        break;
      case 'activity':
        activities.push(payload as ActivityItem);
        break;
      case 'custom_scenario':
        customScenarios.push(payload as ScenarioTemplate);
        break;
    }
  });

  const profileData = profileSnap.exists() ? profileSnap.data() : null;
  const base = createInitialState();

  return {
    profile: profileData
      ? {
          name: String(profileData.name ?? base.profile.name),
          preferredGenre: String(profileData.preferredGenre ?? base.profile.preferredGenre),
          dailyWordGoal: Number(profileData.dailyWordGoal) || base.profile.dailyWordGoal,
          xp: Number(profileData.xp) || 0,
          streak: Number(profileData.streak) || 0,
          lastActiveDate: String(profileData.lastActiveDate ?? getTodayKey()),
          sidebarCollapsed: Boolean(profileData.sidebarCollapsed),
          programStartDate:
            typeof profileData.programStartDate === 'string'
              ? profileData.programStartDate
              : base.profile.programStartDate,
        }
      : undefined,
    activeStoryId:
      typeof profileData?.activeStoryId === 'string' ? profileData.activeStoryId : null,
    skills: profileData?.skills ?? undefined,
    initialSkills: profileData?.initialSkills ?? undefined,
    gameBests: profileData?.gameBests ?? undefined,
    wordHistory: Array.isArray(profileData?.wordHistory) ? profileData.wordHistory : undefined,
    missions: Array.isArray(profileData?.missions) ? profileData.missions : undefined,
    missionsDate:
      typeof profileData?.missionsDate === 'string' ? profileData.missionsDate : undefined,
    unlockedAchievements: Array.isArray(profileData?.unlockedAchievements)
      ? profileData.unlockedAchievements
      : undefined,
    adaptiveScenarioHistory: Array.isArray(profileData?.adaptiveScenarioHistory)
      ? profileData.adaptiveScenarioHistory
      : undefined,
    stories: stories.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    drafts: drafts.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    vocab,
    gameAttempts: gameAttempts.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    mentorSessions: mentorSessions.sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    ),
    comparisons: comparisons.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    programProgress,
    weeklyAssessments: weeklyAssessments.sort((a, b) =>
      (b.completedAt || '').localeCompare(a.completedAt || '')
    ),
    monthlyAssessments: monthlyAssessments.sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    ),
    evolutionComparisons: evolutionComparisons.sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    ),
    activities: activities
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .slice(0, 30),
    customScenarios,
  };
}

function mergeById<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  localItems: T[],
  cloudItems: T[],
  strategy: SyncResolutionStrategy
): T[] {
  const map = new Map<string, T>();
  if (strategy === 'prefer_cloud') {
    localItems.forEach((item) => map.set(item.id, item));
    cloudItems.forEach((item) => map.set(item.id, item));
  } else if (strategy === 'prefer_local') {
    cloudItems.forEach((item) => map.set(item.id, item));
    localItems.forEach((item) => map.set(item.id, item));
  } else {
    cloudItems.forEach((item) => map.set(item.id, item));
    localItems.forEach((localItem) => {
      const cloudItem = map.get(localItem.id);
      if (!cloudItem) {
        map.set(localItem.id, localItem);
        return;
      }
      const localStamp = localItem.updatedAt || localItem.createdAt;
      const cloudStamp = cloudItem.updatedAt || cloudItem.createdAt;
      map.set(localItem.id, isNewerIso(localStamp, cloudStamp) ? localItem : cloudItem);
    });
  }
  return Array.from(map.values());
}

export function resolveMergedState(
  local: StoryVerseState,
  cloud: Partial<StoryVerseState>,
  strategy: SyncResolutionStrategy
): StoryVerseState {
  if (strategy === 'prefer_cloud' && cloud.profile) {
    return {
      ...local,
      ...cloud,
      profile: cloud.profile,
      skills: cloud.skills ?? local.skills,
      stories: cloud.stories && cloud.stories.length > 0 ? cloud.stories : local.stories,
      drafts: cloud.drafts && cloud.drafts.length > 0 ? cloud.drafts : local.drafts,
      vocab: cloud.vocab && cloud.vocab.length > 0 ? cloud.vocab : local.vocab,
      programProgress: cloud.programProgress ?? local.programProgress,
    };
  }

  const stories = mergeById(local.stories, cloud.stories ?? [], strategy).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
  const drafts = mergeById(local.drafts, cloud.drafts ?? [], strategy).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );

  const vocabMap = new Map<string, VocabWord>();
  (cloud.vocab ?? []).forEach((w) => vocabMap.set(w.id, w));
  local.vocab.forEach((lw) => {
    const cw = vocabMap.get(lw.id);
    if (!cw) {
      vocabMap.set(lw.id, lw);
      return;
    }
    vocabMap.set(lw.id, {
      ...(strategy === 'prefer_cloud' ? cw : lw),
      saved: Boolean(lw.saved || cw.saved),
      mastered: Boolean(lw.mastered || cw.mastered),
      usedInWriting: Boolean(lw.usedInWriting || cw.usedInWriting),
    });
  });

  const mergedProgram: Record<number, ProgramDayProgress> = {
    ...(cloud.programProgress ?? {}),
    ...local.programProgress,
  };
  Object.entries(cloud.programProgress ?? {}).forEach(([dayStr, cp]) => {
    const day = Number(dayStr);
    const lp = local.programProgress[day];
    if (lp && cp.completedAt && !lp.completedAt) {
      mergedProgram[day] = cp;
    }
  });

  const mergedProfile =
    strategy === 'prefer_local' || !cloud.profile
      ? local.profile
      : {
          ...local.profile,
          xp: Math.max(local.profile.xp, cloud.profile.xp),
          streak: Math.max(local.profile.streak, cloud.profile.streak),
          lastActiveDate:
            local.profile.lastActiveDate >= cloud.profile.lastActiveDate
              ? local.profile.lastActiveDate
              : cloud.profile.lastActiveDate,
        };

  return {
    ...local,
    profile: mergedProfile,
    skills: strategy === 'prefer_local' ? local.skills : cloud.skills ?? local.skills,
    stories,
    drafts,
    vocab: Array.from(vocabMap.values()),
    gameAttempts: mergeById(local.gameAttempts, cloud.gameAttempts ?? [], strategy).slice(0, 60),
    mentorSessions: mergeById(local.mentorSessions, cloud.mentorSessions ?? [], strategy).slice(
      0,
      40
    ),
    comparisons: mergeById(local.comparisons, cloud.comparisons ?? [], strategy).slice(0, 40),
    programProgress: mergedProgram,
    weeklyAssessments: mergeById(
      local.weeklyAssessments,
      cloud.weeklyAssessments ?? [],
      strategy
    ).slice(0, 24),
    monthlyAssessments: mergeById(
      local.monthlyAssessments ?? [],
      cloud.monthlyAssessments ?? [],
      strategy
    ).slice(0, 24),
    evolutionComparisons: mergeById(
      local.evolutionComparisons ?? [],
      cloud.evolutionComparisons ?? [],
      strategy
    ).slice(0, 30),
    activities: mergeById(
      local.activities.map((a) => ({ ...a, updatedAt: a.timestamp })),
      (cloud.activities ?? []).map((a) => ({ ...a, updatedAt: a.timestamp })),
      strategy
    )
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .slice(0, 30),
    customScenarios: [
      ...local.customScenarios,
      ...(cloud.customScenarios ?? []).filter(
        (cs) => !local.customScenarios.some((ls) => ls.id === cs.id)
      ),
    ].slice(0, 12),
  };
}

export async function pushWorkspaceToCloud(
  uid: string,
  state: StoryVerseState,
  nextRevision: number
): Promise<number> {
  ensureVerifiedOwner(uid);
  const email = auth.currentUser?.email ?? undefined;

  // Step 1: Commit parent root anchor first so Master Gate exists() passes for all subcollections
  await ensureWorkspaceAnchor(uid, nextRevision);

  // Step 2: Check existing profile to preserve createdAt on updates
  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  const existingProfile = await getDoc(profileRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`)
  );

  const profilePayload = stripUndefined({
    ownerId: uid,
    ...(email ? { email: email.slice(0, 254) } : {}),
    name: (state.profile.name || 'Writer').slice(0, 100),
    preferredGenre: (state.profile.preferredGenre || 'Literary Mystery').slice(0, 80),
    dailyWordGoal: Math.min(10000, Math.max(50, Math.round(state.profile.dailyWordGoal || 250))),
    xp: Math.max(0, Math.round(state.profile.xp || 0)),
    streak: Math.max(0, Math.round(state.profile.streak || 0)),
    lastActiveDate: (state.profile.lastActiveDate || getTodayKey()).slice(0, 32),
    sidebarCollapsed: Boolean(state.profile.sidebarCollapsed),
    programStartDate: (state.profile.programStartDate || getTodayKey()).slice(0, 32),
    ...(state.activeStoryId ? { activeStoryId: toSafeDocId(state.activeStoryId, 'story') } : {}),
    skills: state.skills,
    ...(state.initialSkills ? { initialSkills: state.initialSkills } : {}),
    gameBests: state.gameBests ?? {},
    wordHistory: (state.wordHistory ?? []).slice(-31),
    missions: (state.missions ?? []).slice(0, 20),
    missionsDate: (state.missionsDate || getTodayKey()).slice(0, 32),
    unlockedAchievements: (state.unlockedAchievements ?? []).slice(0, 64),
    adaptiveScenarioHistory: (state.adaptiveScenarioHistory ?? []).slice(0, 16),
    syncRevision: nextRevision,
    createdAt: existingProfile.exists()
      ? existingProfile.data()?.createdAt ?? serverTimestamp()
      : serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(profileRef, profilePayload).catch((err) =>
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/profile`)
  );

  let writesCount = 1;
  const pendingWrites: Array<{
    path: string;
    data: Record<string, unknown>;
    preserveCreatedAt?: boolean;
  }> = [];

  for (const story of state.stories.slice(0, 80)) {
    const storyId = toSafeDocId(story.id, 'story');
    pendingWrites.push({
      path: `users/${uid}/stories/${storyId}`,
      preserveCreatedAt: true,
      data: {
        ownerId: uid,
        storyId,
        title: (story.title || 'Untitled Story').slice(0, 200),
        genre: (story.genre || 'Fiction').slice(0, 80),
        status: story.status === 'completed' ? 'completed' : 'in_progress',
        totalWords: Math.max(0, Math.round(story.totalWords || 0)),
        updatedAtIso: (story.updatedAt || new Date().toISOString()).slice(0, 64),
        payload: safePayloadClone(story),
        syncRevision: nextRevision,
      },
    });
  }

  for (const draft of state.drafts.slice(0, 80)) {
    const draftId = toSafeDocId(draft.id, 'draft');
    const safeDraft: StudioDraft = {
      ...draft,
      html: sanitizeRichHtml(draft.html),
      history: (draft.history ?? []).slice(0, 10).map((h) => ({
        ...h,
        html: sanitizeRichHtml(h.html),
      })),
    };
    pendingWrites.push({
      path: `users/${uid}/drafts/${draftId}`,
      preserveCreatedAt: true,
      data: {
        ownerId: uid,
        draftId,
        title: (safeDraft.title || 'Untitled Draft').slice(0, 200),
        folder: (safeDraft.folder || 'Personal Essays').slice(0, 80),
        wordCount: Math.max(0, Math.round(safeDraft.wordCount || 0)),
        updatedAtIso: (safeDraft.updatedAt || new Date().toISOString()).slice(0, 64),
        payload: safePayloadClone(safeDraft),
        syncRevision: nextRevision,
      },
    });
  }

  for (const word of state.vocab.slice(0, 160)) {
    const wordId = toSafeDocId(word.id, 'word');
    pendingWrites.push({
      path: `users/${uid}/vocab/${wordId}`,
      preserveCreatedAt: true,
      data: {
        ownerId: uid,
        wordId,
        word: (word.word || 'word').slice(0, 100),
        category: (word.category || 'Descriptive').slice(0, 60),
        saved: Boolean(word.saved),
        mastered: Boolean(word.mastered),
        payload: safePayloadClone(word, 25000),
        syncRevision: nextRevision,
      },
    });
  }

  const pushRecord = (recordType: RecordType, rawId: string, updatedAtIso: string, payload: unknown) => {
    const recordId = toSafeDocId(rawId, recordType);
    pendingWrites.push({
      path: `users/${uid}/records/${recordId}`,
      preserveCreatedAt: true,
      data: {
        ownerId: uid,
        recordId,
        recordType,
        updatedAtIso: (updatedAtIso || new Date().toISOString()).slice(0, 64),
        payload: safePayloadClone(payload, 80000),
        syncRevision: nextRevision,
      },
    });
  };

  state.gameAttempts.slice(0, 40).forEach((g) => pushRecord('game_attempt', g.id, g.createdAt, g));
  state.mentorSessions
    .slice(0, 25)
    .forEach((m) => pushRecord('mentor_session', m.id, m.createdAt, m));
  state.comparisons.slice(0, 25).forEach((c) => pushRecord('comparison', c.id, c.createdAt, c));
  Object.values(state.programProgress).forEach((p) =>
    pushRecord('program_day', `day-${p.day}`, p.completedAt || new Date().toISOString(), p)
  );
  state.weeklyAssessments
    .slice(0, 16)
    .forEach((a) => pushRecord('weekly_assessment', a.id, a.completedAt, a));
  (state.monthlyAssessments ?? [])
    .slice(0, 16)
    .forEach((a) => pushRecord('monthly_assessment', a.id, a.createdAt, a));
  (state.evolutionComparisons ?? [])
    .slice(0, 20)
    .forEach((e) => pushRecord('evolution_comparison', e.id, e.createdAt, e));
  state.activities.slice(0, 30).forEach((a) => pushRecord('activity', a.id, a.timestamp, a));
  state.customScenarios
    .slice(0, 10)
    .forEach((s) => pushRecord('custom_scenario', s.id, new Date().toISOString(), s));

  // Commit in safe batches (< 400 writes per batch)
  const existingMap = new Map<string, unknown>();
  const [storiesSnap, draftsSnap, vocabSnap, recordsSnap] = await Promise.all([
    getDocs(query(collection(db, `users/${uid}/stories`), where('ownerId', '==', uid), limit(100))),
    getDocs(query(collection(db, `users/${uid}/drafts`), where('ownerId', '==', uid), limit(100))),
    getDocs(query(collection(db, `users/${uid}/vocab`), where('ownerId', '==', uid), limit(250))),
    getDocs(query(collection(db, `users/${uid}/records`), where('ownerId', '==', uid), limit(300))),
  ]).catch((err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}`));

  storiesSnap.forEach((s) => existingMap.set(s.ref.path, s.data()?.createdAt));
  draftsSnap.forEach((s) => existingMap.set(s.ref.path, s.data()?.createdAt));
  vocabSnap.forEach((s) => existingMap.set(s.ref.path, s.data()?.createdAt));
  recordsSnap.forEach((s) => existingMap.set(s.ref.path, s.data()?.createdAt));

  for (let i = 0; i < pendingWrites.length; i += 250) {
    const chunk = pendingWrites.slice(i, i + 250);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      const ref = doc(db, item.path);
      const prevCreatedAt = existingMap.get(item.path);
      batch.set(ref, {
        ...item.data,
        createdAt: prevCreatedAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit().catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`)
    );
    writesCount += chunk.length;
  }

  return writesCount;
}

export async function syncLocalAndCloud(
  uid: string,
  localState: StoryVerseState,
  strategy: SyncResolutionStrategy,
  existingRevision = 0
): Promise<CloudSyncResult> {
  ensureVerifiedOwner(uid);
  const cloudSnapshot = await loadCloudWorkspace(uid);
  const mergedState = resolveMergedState(localState, cloudSnapshot, strategy);
  const nextRevision = Math.max(1, existingRevision + 1);
  const uploadedCount = await pushWorkspaceToCloud(uid, mergedState, nextRevision);
  return {
    mergedState,
    uploadedCount,
    syncRevision: nextRevision,
    syncedAt: new Date().toISOString(),
  };
}
