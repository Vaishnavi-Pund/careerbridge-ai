import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  clampNumber,
  clampString,
  clampStringArray,
  LIMITS,
  type StudentProfileInput,
} from './validation';
import type {
  CareerAssessment,
  GeneratedRecommendationsPayload,
  GeneratedRoadmapPayload,
  GeneratedSkillGapPayload,
  LearningRoadmap,
  RoadmapMilestone,
  SkillGapAnalysis,
  StudentProfile,
} from '../types/career';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, LIMITS.idMax);
}

// ---- Student Profile ----
export async function fetchStudentProfile(uid: string): Promise<StudentProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as StudentProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveStudentProfile(
  uid: string,
  email: string,
  input: StudentProfileInput,
  existingCreatedAt: Timestamp | null
): Promise<StudentProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const sanitized = {
    fullName: clampString(input.fullName, LIMITS.fullNameMax, 'Student'),
    educationLevel: input.educationLevel,
    institution: clampString(input.institution, LIMITS.institutionMax, ''),
    major: clampString(input.major, LIMITS.majorMax, ''),
    graduationYear: clampString(input.graduationYear, LIMITS.graduationYearMax, ''),
    interests: clampStringArray(input.interests, LIMITS.interestsMax, LIMITS.skillItemMax),
    skills: clampStringArray(input.skills, LIMITS.skillsMax, LIMITS.skillItemMax),
    careerGoals: clampString(input.careerGoals, LIMITS.careerGoalsMax, ''),
    weeklyHours: clampNumber(input.weeklyHours, LIMITS.weeklyHoursMin, LIMITS.weeklyHoursMax, 8),
    preferredWorkStyle: input.preferredWorkStyle,
  };

  try {
    if (existingCreatedAt) {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        email: clampString(email, LIMITS.emailMax, ''),
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(ref);
    return fresh.data() as StudentProfile;
  } catch (err) {
    handleFirestoreError(err, existingCreatedAt ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// ---- Career Assessments ----
export async function fetchAssessments(uid: string): Promise<CareerAssessment[]> {
  const path = `users/${uid}/assessments`;
  try {
    const q = query(
      collection(db, 'users', uid, 'assessments'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<CareerAssessment, 'id'>),
      id: d.id,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCareerAssessment(
  uid: string,
  educationSnapshot: string,
  focusPrompt: string,
  payload: GeneratedRecommendationsPayload
): Promise<CareerAssessment> {
  const id = makeSafeId('asmt');
  const path = `users/${uid}/assessments/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'assessments', id);
    await setDoc(ref, {
      ownerId: uid,
      title: clampString(payload.title, LIMITS.assessmentTitleMax, 'Career Assessment'),
      summary: clampString(payload.summary, LIMITS.assessmentSummaryMax, 'Career guidance summary.'),
      educationSnapshot: clampString(educationSnapshot, LIMITS.educationSnapshotMax, 'Student'),
      focusPrompt: clampString(focusPrompt, LIMITS.focusPromptMax, ''),
      recommendations: payload.recommendations.slice(0, LIMITS.recommendationsMax),
      createdAt: serverTimestamp(),
    });
    const fresh = await getDoc(ref);
    return {
      ...(fresh.data() as Omit<CareerAssessment, 'id'>),
      id: fresh.id,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAssessment(uid: string, assessmentId: string): Promise<void> {
  const path = `users/${uid}/assessments/${assessmentId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'assessments', assessmentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- Skill Gap Analyses ----
export async function fetchSkillGapAnalyses(uid: string): Promise<SkillGapAnalysis[]> {
  const path = `users/${uid}/skillGapAnalyses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'skillGapAnalyses'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<SkillGapAnalysis, 'id'>),
      id: d.id,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveSkillGapAnalysis(
  uid: string,
  payload: GeneratedSkillGapPayload
): Promise<SkillGapAnalysis> {
  const id = makeSafeId('gap');
  const path = `users/${uid}/skillGapAnalyses/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'skillGapAnalyses', id);
    await setDoc(ref, {
      ownerId: uid,
      targetRole: clampString(payload.targetRole, LIMITS.targetRoleMax, 'Target Role'),
      readinessScore: clampNumber(payload.readinessScore, 0, 100, 0),
      summary: clampString(payload.summary, LIMITS.gapSummaryMax, 'Skill gap analysis summary.'),
      strengths: clampStringArray(payload.strengths, LIMITS.strengthsMax, 80),
      gaps: payload.gaps.slice(0, LIMITS.gapsMax),
      recommendedProjects: payload.recommendedProjects.slice(0, LIMITS.projectsMax),
      createdAt: serverTimestamp(),
    });
    const fresh = await getDoc(ref);
    return {
      ...(fresh.data() as Omit<SkillGapAnalysis, 'id'>),
      id: fresh.id,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSkillGapAnalysis(uid: string, analysisId: string): Promise<void> {
  const path = `users/${uid}/skillGapAnalyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'skillGapAnalyses', analysisId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- Learning Roadmaps & Milestones ----
export async function fetchRoadmaps(uid: string): Promise<LearningRoadmap[]> {
  const path = `users/${uid}/roadmaps`;
  try {
    const q = query(
      collection(db, 'users', uid, 'roadmaps'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<LearningRoadmap, 'id'>),
      id: d.id,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMilestones(
  uid: string,
  roadmapId: string
): Promise<RoadmapMilestone[]> {
  const path = `users/${uid}/roadmaps/${roadmapId}/milestones`;
  try {
    const q = query(
      collection(db, 'users', uid, 'roadmaps', roadmapId, 'milestones'),
      where('ownerId', '==', uid),
      where('roadmapId', '==', roadmapId),
      orderBy('order', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<RoadmapMilestone, 'id'>),
      id: d.id,
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createRoadmapWithMilestones(
  uid: string,
  payload: GeneratedRoadmapPayload
): Promise<{ roadmap: LearningRoadmap; milestones: RoadmapMilestone[] }> {
  const roadmapId = makeSafeId('rm');
  const path = `users/${uid}/roadmaps/${roadmapId}`;
  const milestoneList = payload.milestones.slice(0, LIMITS.totalMilestonesMax);
  if (milestoneList.length === 0) {
    throw new Error('Cannot save a roadmap without milestones.');
  }

  try {
    const batch = writeBatch(db);
    const rRef = doc(db, 'users', uid, 'roadmaps', roadmapId);
    batch.set(rRef, {
      ownerId: uid,
      targetRole: clampString(payload.targetRole, LIMITS.targetRoleMax, 'Career Role'),
      title: clampString(payload.title, LIMITS.roadmapTitleMax, 'Learning Roadmap'),
      summary: clampString(payload.summary, LIMITS.roadmapSummaryMax, 'Personalized roadmap.'),
      totalWeeks: clampNumber(payload.totalWeeks, LIMITS.totalWeeksMin, LIMITS.totalWeeksMax, 12),
      weeklyHours: clampNumber(payload.weeklyHours, LIMITS.weeklyHoursMin, LIMITS.weeklyHoursMax, 8),
      status: 'active',
      completedMilestones: 0,
      totalMilestones: milestoneList.length,
      progressPercent: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const createdIds: string[] = [];
    milestoneList.forEach((m, index) => {
      const mId = makeSafeId(`ms${index + 1}`);
      createdIds.push(mId);
      const mRef = doc(db, 'users', uid, 'roadmaps', roadmapId, 'milestones', mId);
      batch.set(mRef, {
        ownerId: uid,
        roadmapId,
        order: clampNumber(m.order, 1, 50, index + 1),
        phase: clampString(m.phase, LIMITS.phaseMax, `Phase ${Math.floor(index / 2) + 1}`),
        weekLabel: clampString(m.weekLabel, LIMITS.weekLabelMax, `Week ${index + 1}`),
        title: clampString(m.title, LIMITS.milestoneTitleMax, `Milestone ${index + 1}`),
        description: clampString(m.description, LIMITS.milestoneDescMax, 'Actionable step.'),
        skills: clampStringArray(m.skills, LIMITS.milestoneSkillsMax, 48),
        estimatedHours: clampNumber(m.estimatedHours, LIMITS.estimatedHoursMin, LIMITS.estimatedHoursMax, 8),
        resources: m.resources.slice(0, LIMITS.resourcesMax),
        completed: false,
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    const [rSnap, mSnaps] = await Promise.all([
      getDoc(rRef),
      fetchMilestones(uid, roadmapId),
    ]);
    return {
      roadmap: {
        ...(rSnap.data() as Omit<LearningRoadmap, 'id'>),
        id: rSnap.id,
      },
      milestones: mSnaps,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function toggleMilestoneCompletion(
  uid: string,
  roadmap: LearningRoadmap,
  milestone: RoadmapMilestone,
  nextCompleted: boolean,
  allMilestones: RoadmapMilestone[]
): Promise<{
  completedMilestones: number;
  progressPercent: number;
  status: 'active' | 'completed';
}> {
  const path = `users/${uid}/roadmaps/${roadmap.id}/milestones/${milestone.id}`;
  const updatedCompletedCount = allMilestones.reduce(
    (sum, m) => sum + ((m.id === milestone.id ? nextCompleted : m.completed) ? 1 : 0),
    0
  );
  const clampedCount = Math.max(0, Math.min(roadmap.totalMilestones, updatedCompletedCount));
  const progressPercent =
    roadmap.totalMilestones > 0
      ? Math.round((clampedCount / roadmap.totalMilestones) * 100)
      : 0;
  const nextStatus: 'active' | 'completed' =
    clampedCount >= roadmap.totalMilestones ? 'completed' : 'active';

  try {
    const batch = writeBatch(db);
    const mRef = doc(db, 'users', uid, 'roadmaps', roadmap.id, 'milestones', milestone.id);
    const rRef = doc(db, 'users', uid, 'roadmaps', roadmap.id);

    batch.update(mRef, {
      completed: nextCompleted,
      updatedAt: serverTimestamp(),
    });
    batch.update(rRef, {
      completedMilestones: clampedCount,
      progressPercent,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { completedMilestones: clampedCount, progressPercent, status: nextStatus };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMilestoneNotes(
  uid: string,
  roadmapId: string,
  milestoneId: string,
  notes: string
): Promise<string> {
  const path = `users/${uid}/roadmaps/${roadmapId}/milestones/${milestoneId}`;
  const cleaned = clampString(notes, LIMITS.notesMax, '');
  try {
    await updateDoc(doc(db, 'users', uid, 'roadmaps', roadmapId, 'milestones', milestoneId), {
      notes: cleaned,
      updatedAt: serverTimestamp(),
    });
    return cleaned;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function archiveRoadmap(uid: string, roadmapId: string): Promise<void> {
  const path = `users/${uid}/roadmaps/${roadmapId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'roadmaps', roadmapId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteRoadmapWithMilestones(
  uid: string,
  roadmapId: string
): Promise<void> {
  const path = `users/${uid}/roadmaps/${roadmapId}`;
  try {
    const q = query(
      collection(db, 'users', uid, 'roadmaps', roadmapId, 'milestones'),
      where('ownerId', '==', uid),
      where('roadmapId', '==', roadmapId),
      limit(50)
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'roadmaps', roadmapId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
