import { auth } from './firebase';
import type { StudentProfileInput } from './validation';
import type {
  GeneratedRecommendationsPayload,
  GeneratedRoadmapPayload,
  GeneratedSkillGapPayload,
} from '../types/career';

async function authenticatedPost<T>(endpoint: string, body: unknown): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to run AI career guidance.');
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    throw new Error('Received an invalid response from the server.');
  }

  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}.`;
    throw new Error(msg);
  }

  return data as T;
}

export function requestCareerRecommendations(
  profile: StudentProfileInput,
  focusPrompt: string
): Promise<GeneratedRecommendationsPayload> {
  return authenticatedPost<GeneratedRecommendationsPayload>('/api/ai/recommendations', {
    profile,
    focusPrompt,
  });
}

export function requestSkillGapAnalysis(
  profile: StudentProfileInput,
  targetRole: string
): Promise<GeneratedSkillGapPayload> {
  return authenticatedPost<GeneratedSkillGapPayload>('/api/ai/skill-gap', {
    profile,
    targetRole,
  });
}

export function requestLearningRoadmap(
  profile: StudentProfileInput,
  targetRole: string,
  durationWeeks: number,
  skillGaps: string[]
): Promise<GeneratedRoadmapPayload> {
  return authenticatedPost<GeneratedRoadmapPayload>('/api/ai/roadmap', {
    profile,
    targetRole,
    durationWeeks,
    skillGaps,
  });
}
