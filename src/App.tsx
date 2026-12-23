/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProfileView } from './components/ProfileView';
import { RecommendationsView } from './components/RecommendationsView';
import { RoadmapsView } from './components/RoadmapsView';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SkillGapView } from './components/SkillGapView';
import {
  requestCareerRecommendations,
  requestLearningRoadmap,
  requestSkillGapAnalysis,
} from './lib/apiClient';
import {
  auth,
  getFriendlyErrorMessage,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  archiveRoadmap,
  createRoadmapWithMilestones,
  deleteAssessment,
  deleteRoadmapWithMilestones,
  deleteSkillGapAnalysis,
  fetchAssessments,
  fetchMilestones,
  fetchRoadmaps,
  fetchSkillGapAnalyses,
  fetchStudentProfile,
  saveCareerAssessment,
  saveMilestoneNotes,
  saveSkillGapAnalysis,
  saveStudentProfile,
  toggleMilestoneCompletion,
} from './lib/firestoreService';
import type { StudentProfileInput } from './lib/validation';
import type {
  AppView,
  CareerAssessment,
  LearningRoadmap,
  RoadmapMilestone,
  SkillGapAnalysis,
  StudentProfile,
} from './types/career';

function toProfileInput(profile: StudentProfile): StudentProfileInput {
  return {
    fullName: profile.fullName,
    educationLevel: profile.educationLevel,
    institution: profile.institution,
    major: profile.major,
    graduationYear: profile.graduationYear,
    interests: profile.interests,
    skills: profile.skills,
    careerGoals: profile.careerGoals,
    weeklyHours: profile.weeklyHours,
    preferredWorkStyle: profile.preferredWorkStyle,
  };
}

function CareerBridgeApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [assessments, setAssessments] = useState<CareerAssessment[]>([]);
  const [analyses, setAnalyses] = useState<SkillGapAnalysis[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [milestonesByRoadmap, setMilestonesByRoadmap] = useState<
    Record<string, RoadmapMilestone[]>
  >({});
  const [loadingMilestones, setLoadingMilestones] = useState<Record<string, boolean>>({});

  // Cross-view handoff context
  const [gapTargetRole, setGapTargetRole] = useState('');
  const [roadmapTargetRole, setRoadmapTargetRole] = useState('');
  const [roadmapSkillGaps, setRoadmapSkillGaps] = useState<string[]>([]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setAssessments([]);
        setAnalyses([]);
        setRoadmaps([]);
        setMilestonesByRoadmap({});
        setWorkspaceError(null);
        setActiveView('dashboard');
      }
    });
    return unsub;
  }, []);

  const hydrateWorkspace = useCallback(async (uid: string) => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const [loadedProfile, loadedAssessments, loadedAnalyses, loadedRoadmaps] =
        await Promise.all([
          fetchStudentProfile(uid),
          fetchAssessments(uid),
          fetchSkillGapAnalyses(uid),
          fetchRoadmaps(uid),
        ]);

      setProfile(loadedProfile);
      setAssessments(loadedAssessments);
      setAnalyses(loadedAnalyses);
      setRoadmaps(loadedRoadmaps);

      // Preload milestones for the first active roadmap so Dashboard shows the next step
      const primaryActive = loadedRoadmaps.find((r) => r.status === 'active');
      if (primaryActive) {
        const ms = await fetchMilestones(uid, primaryActive.id);
        setMilestonesByRoadmap({ [primaryActive.id]: ms });
      } else {
        setMilestonesByRoadmap({});
      }
    } catch (err) {
      setWorkspaceError(getFriendlyErrorMessage(err));
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    void hydrateWorkspace(uid);
  }, [authReady, uid, hydrateWorkspace]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
        setAuthError('Sign-in was cancelled. Click the button again to continue.');
      } else if (raw.includes('popup-blocked')) {
        setAuthError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
      } else {
        setAuthError(getFriendlyErrorMessage(err));
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleSaveProfile = async (input: StudentProfileInput) => {
    if (!user?.uid) throw new Error('You must be signed in to save your profile.');
    const saved = await saveStudentProfile(
      user.uid,
      user.email || '',
      input,
      profile?.createdAt ?? null
    );
    setProfile(saved);
  };

  const handleGenerateRecommendations = async (focusPrompt: string) => {
    if (!user?.uid || !profile) throw new Error('Complete your profile first.');
    const generated = await requestCareerRecommendations(toProfileInput(profile), focusPrompt);
    const snapshot = [
      profile.educationLevel,
      profile.major,
      profile.graduationYear ? `Class of ${profile.graduationYear}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const saved = await saveCareerAssessment(user.uid, snapshot, focusPrompt, generated);
    setAssessments((prev) => [saved, ...prev]);
    return saved;
  };

  const handleDeleteAssessment = async (assessmentId: string) => {
    if (!user?.uid) return;
    await deleteAssessment(user.uid, assessmentId);
    setAssessments((prev) => prev.filter((a) => a.id !== assessmentId));
  };

  const handleGenerateSkillGap = async (targetRole: string) => {
    if (!user?.uid || !profile) throw new Error('Complete your profile first.');
    const generated = await requestSkillGapAnalysis(toProfileInput(profile), targetRole);
    const saved = await saveSkillGapAnalysis(user.uid, generated);
    setAnalyses((prev) => [saved, ...prev]);
    return saved;
  };

  const handleDeleteSkillGap = async (analysisId: string) => {
    if (!user?.uid) return;
    await deleteSkillGapAnalysis(user.uid, analysisId);
    setAnalyses((prev) => prev.filter((a) => a.id !== analysisId));
  };

  const handleLoadMilestones = useCallback(
    async (roadmapId: string) => {
      if (!user?.uid) return;
      setLoadingMilestones((prev) => ({ ...prev, [roadmapId]: true }));
      try {
        const list = await fetchMilestones(user.uid, roadmapId);
        setMilestonesByRoadmap((prev) => ({ ...prev, [roadmapId]: list }));
      } catch (err) {
        setWorkspaceError(getFriendlyErrorMessage(err));
      } finally {
        setLoadingMilestones((prev) => ({ ...prev, [roadmapId]: false }));
      }
    },
    [user?.uid]
  );

  const handleGenerateRoadmap = async (
    targetRole: string,
    durationWeeks: number,
    skillGaps: string[]
  ) => {
    if (!user?.uid || !profile) throw new Error('Complete your profile first.');
    const generated = await requestLearningRoadmap(
      toProfileInput(profile),
      targetRole,
      durationWeeks,
      skillGaps
    );
    const { roadmap, milestones } = await createRoadmapWithMilestones(user.uid, generated);
    setRoadmaps((prev) => [roadmap, ...prev]);
    setMilestonesByRoadmap((prev) => ({ ...prev, [roadmap.id]: milestones }));
    setRoadmapSkillGaps([]);
    return roadmap;
  };

  const handleToggleMilestone = async (
    roadmap: LearningRoadmap,
    milestone: RoadmapMilestone,
    nextCompleted: boolean
  ) => {
    if (!user?.uid) return;
    const list = milestonesByRoadmap[roadmap.id] ?? [];
    const result = await toggleMilestoneCompletion(
      user.uid,
      roadmap,
      milestone,
      nextCompleted,
      list
    );
    setMilestonesByRoadmap((prev) => ({
      ...prev,
      [roadmap.id]: (prev[roadmap.id] ?? []).map((m) =>
        m.id === milestone.id ? { ...m, completed: nextCompleted } : m
      ),
    }));
    setRoadmaps((prev) =>
      prev.map((r) =>
        r.id === roadmap.id
          ? {
              ...r,
              completedMilestones: result.completedMilestones,
              progressPercent: result.progressPercent,
              status: result.status,
            }
          : r
      )
    );
  };

  const handleSaveNotes = async (roadmapId: string, milestoneId: string, notes: string) => {
    if (!user?.uid) return;
    const cleaned = await saveMilestoneNotes(user.uid, roadmapId, milestoneId, notes);
    setMilestonesByRoadmap((prev) => ({
      ...prev,
      [roadmapId]: (prev[roadmapId] ?? []).map((m) =>
        m.id === milestoneId ? { ...m, notes: cleaned } : m
      ),
    }));
  };

  const handleArchiveRoadmap = async (roadmapId: string) => {
    if (!user?.uid) return;
    await archiveRoadmap(user.uid, roadmapId);
    setRoadmaps((prev) =>
      prev.map((r) => (r.id === roadmapId ? { ...r, status: 'archived' } : r))
    );
  };

  const handleDeleteRoadmap = async (roadmapId: string) => {
    if (!user?.uid) return;
    await deleteRoadmapWithMilestones(user.uid, roadmapId);
    setRoadmaps((prev) => prev.filter((r) => r.id !== roadmapId));
    setMilestonesByRoadmap((prev) => {
      const next = { ...prev };
      delete next[roadmapId];
      return next;
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
          <span>Loading CareerBridge AI...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutLanding
        onSignIn={handleSignIn}
        isSigningIn={signingIn}
        error={authError}
      />
    );
  }

  const displayName = profile?.fullName || user.displayName || user.email?.split('@')[0] || 'Student';

  return (
    <AppShell
      activeView={activeView}
      onSelectView={setActiveView}
      userName={displayName}
      userEmail={user.email || ''}
      onSignOut={handleSignOut}
    >
      {workspaceError && (
        <div
          role="alert"
          className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm"
        >
          <span>{workspaceError}</span>
          <button
            type="button"
            onClick={() => user.uid && void hydrateWorkspace(user.uid)}
            className="text-xs font-medium underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            Retry loading
          </button>
        </div>
      )}

      {loadingWorkspace ? (
        <div className="space-y-6" aria-busy="true">
          <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {activeView === 'dashboard' && (
            <DashboardView
              profile={profile}
              assessments={assessments}
              analyses={analyses}
              roadmaps={roadmaps}
              milestonesByRoadmap={milestonesByRoadmap}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'profile' && (
            <ProfileView
              profile={profile}
              defaultName={user.displayName || ''}
              email={user.email || ''}
              onSave={handleSaveProfile}
              onNavigateNext={() => setActiveView('recommendations')}
            />
          )}

          {activeView === 'recommendations' && (
            <RecommendationsView
              profile={profile}
              assessments={assessments}
              onGenerate={handleGenerateRecommendations}
              onDelete={handleDeleteAssessment}
              onOpenSkillGap={(role) => {
                setGapTargetRole(role);
                setActiveView('skill-gap');
              }}
              onOpenRoadmaps={(role) => {
                setRoadmapTargetRole(role);
                setRoadmapSkillGaps([]);
                setActiveView('roadmaps');
              }}
              onGoToProfile={() => setActiveView('profile')}
            />
          )}

          {activeView === 'skill-gap' && (
            <SkillGapView
              profile={profile}
              analyses={analyses}
              initialTargetRole={gapTargetRole}
              onGenerate={handleGenerateSkillGap}
              onDelete={handleDeleteSkillGap}
              onCreateRoadmap={(role, gaps) => {
                setRoadmapTargetRole(role);
                setRoadmapSkillGaps(gaps);
                setActiveView('roadmaps');
              }}
              onGoToProfile={() => setActiveView('profile')}
            />
          )}

          {activeView === 'roadmaps' && (
            <RoadmapsView
              profile={profile}
              roadmaps={roadmaps}
              milestonesByRoadmap={milestonesByRoadmap}
              loadingMilestones={loadingMilestones}
              initialTargetRole={roadmapTargetRole}
              initialSkillGaps={roadmapSkillGaps}
              onLoadMilestones={handleLoadMilestones}
              onGenerate={handleGenerateRoadmap}
              onToggleMilestone={handleToggleMilestone}
              onSaveNotes={handleSaveNotes}
              onArchive={handleArchiveRoadmap}
              onDelete={handleDeleteRoadmap}
              onGoToProfile={() => setActiveView('profile')}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CareerBridgeApp />
    </ErrorBoundary>
  );
}
