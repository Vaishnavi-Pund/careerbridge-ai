import type { Timestamp } from 'firebase/firestore';
import type { EducationLevel, WorkStyle } from '../lib/validation';

export interface StudentProfile {
  ownerId: string;
  email: string;
  fullName: string;
  educationLevel: EducationLevel;
  institution: string;
  major: string;
  graduationYear: string;
  interests: string[];
  skills: string[];
  careerGoals: string;
  weeklyHours: number;
  preferredWorkStyle: WorkStyle;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CareerRecommendationItem {
  title: string;
  domain: string;
  fitScore: number;
  rationale: string;
  averageSalary: string;
  demandOutlook: string;
  coreSkills: string[];
  dailyWork: string;
  nextStep: string;
}

export interface CareerAssessment {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  educationSnapshot: string;
  focusPrompt: string;
  recommendations: CareerRecommendationItem[];
  createdAt: Timestamp | null;
}

export interface SkillGapItem {
  skill: string;
  category: string;
  currentLevel: number; // 0-100
  targetLevel: number; // 0-100
  priority: 'High' | 'Medium' | 'Foundational';
  estimatedHours: number;
  actionHint: string;
}

export interface RecommendedProject {
  title: string;
  description: string;
  skillsCovered: string[];
}

export interface SkillGapAnalysis {
  id: string;
  ownerId: string;
  targetRole: string;
  readinessScore: number;
  summary: string;
  strengths: string[];
  gaps: SkillGapItem[];
  recommendedProjects: RecommendedProject[];
  createdAt: Timestamp | null;
}

export type RoadmapStatus = 'active' | 'completed' | 'archived';

export interface LearningRoadmap {
  id: string;
  ownerId: string;
  targetRole: string;
  title: string;
  summary: string;
  totalWeeks: number;
  weeklyHours: number;
  status: RoadmapStatus;
  completedMilestones: number;
  totalMilestones: number;
  progressPercent: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MilestoneResource {
  title: string;
  type: 'Course' | 'Guide' | 'Project' | 'Documentation' | 'Practice';
  note: string;
}

export interface RoadmapMilestone {
  id: string;
  ownerId: string;
  roadmapId: string;
  order: number;
  phase: string;
  weekLabel: string;
  title: string;
  description: string;
  skills: string[];
  estimatedHours: number;
  resources: MilestoneResource[];
  completed: boolean;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GeneratedRecommendationsPayload {
  title: string;
  summary: string;
  recommendations: CareerRecommendationItem[];
}

export interface GeneratedSkillGapPayload {
  targetRole: string;
  readinessScore: number;
  summary: string;
  strengths: string[];
  gaps: SkillGapItem[];
  recommendedProjects: RecommendedProject[];
}

export interface GeneratedRoadmapPayload {
  targetRole: string;
  title: string;
  summary: string;
  totalWeeks: number;
  weeklyHours: number;
  milestones: Array<{
    order: number;
    phase: string;
    weekLabel: string;
    title: string;
    description: string;
    skills: string[];
    estimatedHours: number;
    resources: MilestoneResource[];
  }>;
}

export type AppView =
  | 'dashboard'
  | 'profile'
  | 'recommendations'
  | 'skill-gap'
  | 'roadmaps';
