import {
  ArrowRight,
  Compass,
  Layers,
  TrendingUp,
} from 'lucide-react';
import type {
  AppView,
  CareerAssessment,
  LearningRoadmap,
  RoadmapMilestone,
  SkillGapAnalysis,
  StudentProfile,
} from '../types/career';

interface DashboardViewProps {
  profile: StudentProfile | null;
  assessments: CareerAssessment[];
  analyses: SkillGapAnalysis[];
  roadmaps: LearningRoadmap[];
  milestonesByRoadmap: Record<string, RoadmapMilestone[]>;
  onNavigate: (view: AppView) => void;
}

export function DashboardView({
  profile,
  assessments,
  analyses,
  roadmaps,
  milestonesByRoadmap,
  onNavigate,
}: DashboardViewProps) {
  const firstName = profile?.fullName?.split(' ')[0] || 'there';

  const topCareer = assessments[0]?.recommendations[0] ?? null;
  const latestAnalysis = analyses[0] ?? null;

  const totalCompleted = roadmaps.reduce((sum, r) => sum + r.completedMilestones, 0);
  const totalTasks = roadmaps.reduce((sum, r) => sum + r.totalMilestones, 0);
  const overallPct = totalTasks > 0 ? Math.round((totalCompleted / totalTasks) * 100) : 0;
  const skillPct = latestAnalysis ? latestAnalysis.readinessScore : overallPct;

  const activeRoadmap =
    roadmaps.find((r) => r.status === 'active') ?? roadmaps[0] ?? null;
  const activeMilestones = activeRoadmap
    ? milestonesByRoadmap[activeRoadmap.id] ?? []
    : [];
  const nextStep = activeMilestones.find((m) => !m.completed) ?? null;

  // Highlight ONE unmistakable next action
  let actionLabel = 'Add your profile';
  let actionHint = 'Share your studies, skills, and goals in one quick minute.';
  let actionButton = 'Set up profile';
  let actionView: AppView = 'profile';

  if (profile && assessments.length === 0) {
    actionLabel = 'Get your top 3 career matches';
    actionHint = 'See what roles fit you best right now.';
    actionButton = 'Find my matches';
    actionView = 'recommendations';
  } else if (profile && analyses.length === 0) {
    actionLabel = `Check your skills for ${topCareer?.title || 'your target role'}`;
    actionHint = 'See what you have and what to learn next.';
    actionButton = 'Check skill gaps';
    actionView = 'skill-gap';
  } else if (profile && roadmaps.length === 0) {
    actionLabel = 'Build your weekly action plan';
    actionHint = 'Turn your gaps into simple weekly steps.';
    actionButton = 'Create weekly plan';
    actionView = 'roadmaps';
  } else if (nextStep) {
    actionLabel = nextStep.title;
    actionHint = `${nextStep.weekLabel} · ${nextStep.estimatedHours} hrs · ${activeRoadmap?.targetRole || ''}`;
    actionButton = 'Open weekly plan';
    actionView = 'roadmaps';
  } else if (activeRoadmap?.status === 'completed') {
    actionLabel = 'Plan complete — check your new readiness';
    actionHint = 'Run a fresh skill check to see how far you have come.';
    actionButton = 'Check readiness';
    actionView = 'skill-gap';
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Hi {firstName}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Here is your best next move today.
        </p>
      </div>

      {/* Primary Focus: Single Most Important Next Action */}
      <section className="bg-blue-600 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-blue-100">Next recommended action</p>
          <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold leading-snug">
            {actionLabel}
          </h3>
          <p className="mt-1.5 text-sm text-blue-100">{actionHint}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(actionView)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-blue-700 bg-white rounded-xl hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
        >
          {actionButton}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>

      {/* 3 Calm Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <button
          type="button"
          onClick={() => onNavigate('recommendations')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:border-blue-300 transition-colors flex flex-col justify-between min-h-[136px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
              <Compass className="w-4 h-4 text-blue-600" aria-hidden="true" />
              Top match
            </span>
            {topCareer && (
              <span className="font-mono tabular-nums text-xs font-semibold text-blue-700">
                {topCareer.fitScore}%
              </span>
            )}
          </div>
          <div className="mt-3">
            <p className="font-display text-lg font-bold text-slate-900 truncate">
              {topCareer ? topCareer.title : 'Not set yet'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 truncate">
              {topCareer ? topCareer.averageSalary : 'View top 3 matches'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('skill-gap')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:border-violet-300 transition-colors flex flex-col justify-between min-h-[136px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
              <TrendingUp className="w-4 h-4 text-violet-700" aria-hidden="true" />
              Skill progress
            </span>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
              {skillPct}%
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-600 rounded-full transition-all duration-300"
                style={{ width: `${skillPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 truncate">
              {latestAnalysis ? latestAnalysis.targetRole : 'Check your skill gaps'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('roadmaps')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:border-blue-300 transition-colors flex flex-col justify-between min-h-[136px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
              <Layers className="w-4 h-4 text-blue-600" aria-hidden="true" />
              Weekly plan
            </span>
            {activeRoadmap && (
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {activeRoadmap.completedMilestones}/{activeRoadmap.totalMilestones}
              </span>
            )}
          </div>
          <div className="mt-3">
            <p className="font-display text-lg font-bold text-slate-900 truncate">
              {nextStep
                ? nextStep.weekLabel
                : activeRoadmap?.status === 'completed'
                ? 'All done'
                : 'No active plan'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 truncate">
              {activeRoadmap ? activeRoadmap.targetRole : 'Create weekly steps'}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
