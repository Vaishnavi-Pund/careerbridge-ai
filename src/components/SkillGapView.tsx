import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Loader2,
  Target,
  Trash2,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { LIMITS } from '../lib/validation';
import type { SkillGapAnalysis, StudentProfile } from '../types/career';
import { ConfirmDialog } from './ConfirmDialog';

interface SkillGapViewProps {
  profile: StudentProfile | null;
  analyses: SkillGapAnalysis[];
  initialTargetRole: string;
  onGenerate: (targetRole: string) => Promise<SkillGapAnalysis>;
  onDelete: (analysisId: string) => Promise<void>;
  onCreateRoadmap: (targetRole: string, gapSkills: string[]) => void;
  onGoToProfile: () => void;
}

export function SkillGapView({
  profile,
  analyses,
  initialTargetRole,
  onGenerate,
  onDelete,
  onCreateRoadmap,
  onGoToProfile,
}: SkillGapViewProps) {
  const [targetRole, setTargetRole] = useState(initialTargetRole || '');
  const [selectedId, setSelectedId] = useState<string | null>(analyses[0]?.id ?? null);
  const [expandedSkill, setExpandedSkill] = useState<string | null>(null);
  const [showProjects, setShowProjects] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SkillGapAnalysis | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (initialTargetRole) setTargetRole(initialTargetRole);
  }, [initialTargetRole]);

  const active = analyses.find((a) => a.id === selectedId) ?? analyses[0] ?? null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onGoToProfile();
      return;
    }
    const clean = targetRole.trim();
    if (clean.length < 2) {
      setError('Enter a role title to check your skills.');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const created = await onGenerate(clean);
      setSelectedId(created.id);
      setExpandedSkill(null);
      setShowProjects(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check skill gaps. Try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDelete(pendingDelete.id);
      if (selectedId === pendingDelete.id) {
        const next = analyses.find((a) => a.id !== pendingDelete.id);
        setSelectedId(next?.id ?? null);
      }
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete report.');
    } finally {
      setDeleting(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <Target className="w-8 h-8 text-violet-700 mx-auto mb-3" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-slate-900">
          Add your skills first
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          We compare your profile against the role you pick.
        </p>
        <button
          type="button"
          onClick={onGoToProfile}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors"
        >
          Set up profile
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const readySkills = active?.gaps.filter((g) => g.currentLevel >= g.targetLevel - 10) ?? [];
  const toLearnSkills = active?.gaps.filter((g) => g.currentLevel < g.targetLevel - 10) ?? [];
  const topGap =
    [...toLearnSkills].sort(
      (a, b) => b.targetLevel - b.currentLevel - (a.targetLevel - a.currentLevel)
    )[0] ?? null;

  const ringData = active
    ? [
        { name: 'Ready', value: active.readinessScore },
        { name: 'Gap', value: Math.max(0, 100 - active.readinessScore) },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Compact Input Bar */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            id="targetRoleGap"
            type="text"
            required
            maxLength={LIMITS.targetRoleMax}
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Role to check (e.g., Data Analyst, UX Designer)"
            aria-label="Target career role"
            className="flex-1 px-4 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
          />
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Checking...
              </>
            ) : (
              'Check skills'
            )}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
            {error}
          </p>
        )}
      </form>

      {/* Saved Reports Switcher */}
      {analyses.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {analyses.map((item) => {
            const isSelected = active?.id === item.id;
            return (
              <div
                key={item.id}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-violet-50 border-violet-200 text-violet-800 font-medium'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setExpandedSkill(null);
                    setShowProjects(false);
                  }}
                  className="whitespace-nowrap max-w-[160px] truncate"
                >
                  {item.targetRole} · <span className="font-mono tabular-nums">{item.readinessScore}%</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(item)}
                  aria-label={`Delete ${item.targetRole}`}
                  className="text-slate-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {analyses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Target className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
          <p className="font-display text-base font-semibold text-slate-900">
            No skill checks yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Type any role above to see what you already have and what to learn next.
          </p>
        </div>
      ) : (
        active && (
          <div className="space-y-4">
            {/* Visual Readiness Card + Top Next Priority */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={ringData}
                        dataKey="value"
                        innerRadius={26}
                        outerRadius={36}
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                      >
                        <Cell fill="#6d28d9" />
                        <Cell fill="#ede9fe" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                      {active.readinessScore}%
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Readiness for</p>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {active.targetRole}
                  </h2>
                  {topGap && (
                    <p className="mt-1 text-xs text-slate-600">
                      Start with <strong className="text-violet-700">{topGap.skill}</strong>
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onCreateRoadmap(
                    active.targetRole,
                    toLearnSkills.map((g) => g.skill)
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Build weekly plan
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Two Visual Columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Skills You Have */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    Skills You Have
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-400">
                    {active.strengths.length + readySkills.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {active.strengths.map((item) => (
                    <div key={item} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-slate-800">{item}</span>
                        <span className="text-xs text-emerald-700">Ready</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full w-4/5" />
                      </div>
                    </div>
                  ))}
                  {readySkills.map((g) => (
                    <div key={g.skill} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-slate-800">{g.skill}</span>
                        <span className="font-mono tabular-nums text-xs text-slate-500">
                          {g.currentLevel}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${g.currentLevel}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  {active.strengths.length === 0 && readySkills.length === 0 && (
                    <p className="text-xs text-slate-500">
                      Update your skills in Profile to see strengths here.
                    </p>
                  )}
                </div>
              </section>

              {/* Skills You Need to Learn */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
                    <CircleDot className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    Skills You Need to Learn
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-400">
                    {toLearnSkills.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {toLearnSkills.map((gap) => {
                    const isOpen = expandedSkill === gap.skill;
                    return (
                      <div
                        key={gap.skill}
                        className="border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSkill((prev) => (prev === gap.skill ? null : gap.skill))
                          }
                          aria-expanded={isOpen}
                          className="w-full text-left"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-medium text-slate-900">{gap.skill}</span>
                            <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-500">
                              {gap.currentLevel}% → {gap.targetLevel}%
                              {isOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 bg-slate-100 rounded-full overflow-hidden relative">
                            <div
                              className="h-full bg-violet-200 rounded-full absolute inset-y-0 left-0"
                              style={{ width: `${gap.targetLevel}%` }}
                            />
                            <div
                              className="h-full bg-blue-600 rounded-full absolute inset-y-0 left-0"
                              style={{ width: `${gap.currentLevel}%` }}
                            />
                          </div>
                        </button>
                        {isOpen && (
                          <p className="mt-2 text-xs text-slate-600">
                            <span className="font-medium text-slate-800">
                              {gap.priority} · ~{gap.estimatedHours}h:
                            </span>{' '}
                            {gap.actionHint}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Expandable Practice Projects */}
            {active.recommendedProjects.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowProjects((prev) => !prev)}
                  aria-expanded={showProjects}
                  className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="text-sm font-medium text-slate-800">
                    Quick project ideas ({active.recommendedProjects.length})
                  </span>
                  {showProjects ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  )}
                </button>
                {showProjects && (
                  <div className="px-5 pb-5 pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100">
                    {active.recommendedProjects.map((project) => (
                      <div key={project.title} className="bg-slate-50 rounded-xl p-3.5">
                        <h4 className="text-sm font-semibold text-slate-900">{project.title}</h4>
                        <p className="mt-1 text-xs text-slate-600">{project.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete skill check?"
        description={`"${pendingDelete?.targetRole ?? ''}" will be removed from your account.`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
