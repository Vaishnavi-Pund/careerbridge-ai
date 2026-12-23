import { useEffect, useState } from 'react';
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Layers,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react';
import { LIMITS } from '../lib/validation';
import type {
  LearningRoadmap,
  RoadmapMilestone,
  StudentProfile,
} from '../types/career';
import { ConfirmDialog } from './ConfirmDialog';

interface RoadmapsViewProps {
  profile: StudentProfile | null;
  roadmaps: LearningRoadmap[];
  milestonesByRoadmap: Record<string, RoadmapMilestone[]>;
  loadingMilestones: Record<string, boolean>;
  initialTargetRole: string;
  initialSkillGaps: string[];
  onLoadMilestones: (roadmapId: string) => Promise<void>;
  onGenerate: (
    targetRole: string,
    durationWeeks: number,
    skillGaps: string[]
  ) => Promise<LearningRoadmap>;
  onToggleMilestone: (
    roadmap: LearningRoadmap,
    milestone: RoadmapMilestone,
    nextCompleted: boolean
  ) => Promise<void>;
  onSaveNotes: (
    roadmapId: string,
    milestoneId: string,
    notes: string
  ) => Promise<void>;
  onArchive: (roadmapId: string) => Promise<void>;
  onDelete: (roadmapId: string) => Promise<void>;
  onGoToProfile: () => void;
}

export function RoadmapsView({
  profile,
  roadmaps,
  milestonesByRoadmap,
  loadingMilestones,
  initialTargetRole,
  initialSkillGaps,
  onLoadMilestones,
  onGenerate,
  onToggleMilestone,
  onSaveNotes,
  onArchive,
  onDelete,
  onGoToProfile,
}: RoadmapsViewProps) {
  const [targetRole, setTargetRole] = useState(initialTargetRole || '');
  const [durationWeeks, setDurationWeeks] = useState(8);
  const [selectedId, setSelectedId] = useState<string | null>(roadmaps[0]?.id ?? null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'archived'>('all');
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<{
    type: 'archive' | 'delete';
    roadmap: LearningRoadmap;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    if (initialTargetRole) setTargetRole(initialTargetRole);
  }, [initialTargetRole]);

  const filteredRoadmaps = roadmaps.filter(
    (r) => statusFilter === 'all' || r.status === statusFilter
  );

  const activeRoadmap =
    filteredRoadmaps.find((r) => r.id === selectedId) ??
    filteredRoadmaps[0] ??
    null;

  useEffect(() => {
    if (
      activeRoadmap &&
      !milestonesByRoadmap[activeRoadmap.id] &&
      !loadingMilestones[activeRoadmap.id]
    ) {
      void onLoadMilestones(activeRoadmap.id);
    }
  }, [activeRoadmap, milestonesByRoadmap, loadingMilestones, onLoadMilestones]);

  const activeMilestones = activeRoadmap
    ? milestonesByRoadmap[activeRoadmap.id] ?? []
    : [];
  const nextStep =
    activeRoadmap?.status !== 'archived'
      ? activeMilestones.find((m) => !m.completed) ?? null
      : null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onGoToProfile();
      return;
    }
    const clean = targetRole.trim();
    if (clean.length < 2) {
      setError('Enter a target role to create weekly steps.');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const created = await onGenerate(clean, durationWeeks, initialSkillGaps);
      setStatusFilter('all');
      setSelectedId(created.id);
      setExpandedTasks({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build plan. Try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggle = async (milestone: RoadmapMilestone) => {
    if (!activeRoadmap || activeRoadmap.status === 'archived') return;
    setError(null);
    setTogglingId(milestone.id);
    try {
      await onToggleMilestone(activeRoadmap, milestone, !milestone.completed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update step.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveNote = async (milestone: RoadmapMilestone) => {
    if (!activeRoadmap || activeRoadmap.status === 'archived') return;
    const draft = noteDrafts[milestone.id] ?? milestone.notes;
    setSavingNoteId(milestone.id);
    setError(null);
    try {
      await onSaveNotes(activeRoadmap.id, milestone.id, draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setConfirmBusy(true);
    setError(null);
    try {
      if (pendingAction.type === 'archive') {
        await onArchive(pendingAction.roadmap.id);
      } else {
        await onDelete(pendingAction.roadmap.id);
        if (selectedId === pendingAction.roadmap.id) {
          const next = roadmaps.find((r) => r.id !== pendingAction.roadmap.id);
          setSelectedId(next?.id ?? null);
        }
      }
      setPendingAction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <Layers className="w-8 h-8 text-blue-600 mx-auto mb-3" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-slate-900">
          Add your profile first
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Save your weekly study hours to get a realistic plan.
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

  return (
    <div className="space-y-5">
      {/* Compact Generator */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            id="roadmapRole"
            type="text"
            required
            maxLength={LIMITS.targetRoleMax}
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Target role (e.g., Data Analyst, Product Designer)"
            aria-label="Target role"
            className="flex-1 px-4 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
          />
          <select
            id="durationWeeks"
            aria-label="Plan length"
            value={durationWeeks}
            onChange={(e) => setDurationWeeks(Number(e.target.value))}
            className="px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 outline-none transition"
          >
            <option value={6}>6 weeks</option>
            <option value={8}>8 weeks</option>
            <option value={12}>12 weeks</option>
            <option value={16}>16 weeks</option>
          </select>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Planning...
              </>
            ) : (
              'Create plan'
            )}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
            {error}
          </p>
        )}
      </form>

      {/* Switcher */}
      {roadmaps.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {filteredRoadmaps.map((rm) => {
              const isSelected = activeRoadmap?.id === rm.id;
              return (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(rm.id);
                    setExpandedTasks({});
                  }}
                  className={`px-3.5 py-1.5 text-xs rounded-xl border whitespace-nowrap shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-blue-50 border-blue-200 text-blue-800 font-medium'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {rm.targetRole} · <span className="font-mono tabular-nums">{rm.progressPercent}%</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0 self-start sm:self-auto">
            {(['all', 'active', 'completed', 'archived'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg capitalize transition-colors ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      )}

      {roadmaps.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Layers className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
          <p className="font-display text-base font-semibold text-slate-900">
            No weekly plans yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Create one above to turn your goal into simple weekly steps.
          </p>
        </div>
      ) : !activeRoadmap ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          No {statusFilter} plans yet.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Highlighted "Do this next" Card */}
          {nextStep && (
            <section className="bg-blue-600 text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-100">
                  Do this next · {nextStep.weekLabel} · {nextStep.estimatedHours}h
                </p>
                <h2 className="mt-1 font-display text-lg sm:text-xl font-bold leading-snug">
                  {nextStep.title}
                </h2>
                <p className="mt-1 text-sm text-blue-100">{nextStep.description}</p>
              </div>
              <button
                type="button"
                disabled={togglingId === nextStep.id}
                onClick={() => handleToggle(nextStep)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-blue-700 bg-white rounded-xl hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65"
              >
                {togglingId === nextStep.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
                Mark done
              </button>
            </section>
          )}

          {/* Plan Progress Header */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {activeRoadmap.targetRole}
                </h3>
                <span className="font-mono tabular-nums text-xs text-slate-500">
                  {activeRoadmap.completedMilestones}/{activeRoadmap.totalMilestones} steps ·{' '}
                  {activeRoadmap.progressPercent}%
                </span>
              </div>
              <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    activeRoadmap.status === 'completed'
                      ? 'bg-emerald-600'
                      : activeRoadmap.status === 'archived'
                      ? 'bg-slate-400'
                      : 'bg-blue-600'
                  }`}
                  style={{ width: `${activeRoadmap.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeRoadmap.status !== 'archived' && (
                <button
                  type="button"
                  onClick={() =>
                    setPendingAction({ type: 'archive', roadmap: activeRoadmap })
                  }
                  aria-label="Archive plan"
                  className="p-2 text-slate-500 hover:text-slate-800 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  <Archive className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setPendingAction({ type: 'delete', roadmap: activeRoadmap })
                }
                aria-label="Delete plan"
                className="p-2 text-red-600 hover:text-red-700 border border-red-200 rounded-xl hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Weekly Action Steps Timeline */}
          {loadingMilestones[activeRoadmap.id] ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
              Loading steps...
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {activeMilestones.map((ms) => {
                const isOpen = Boolean(expandedTasks[ms.id]);
                const currentDraft = noteDrafts[ms.id] ?? ms.notes;
                const noteDirty = currentDraft !== ms.notes;
                const isArchived = activeRoadmap.status === 'archived';
                const isNext = nextStep?.id === ms.id;

                return (
                  <div
                    key={ms.id}
                    className={`p-4 sm:p-5 transition-colors ${isNext ? 'bg-blue-50/40' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={isArchived || togglingId === ms.id}
                        onClick={() => handleToggle(ms)}
                        aria-label={ms.completed ? `Undo "${ms.title}"` : `Complete "${ms.title}"`}
                        className="mt-0.5 shrink-0 disabled:opacity-50"
                      >
                        {togglingId === ms.id ? (
                          <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
                        ) : ms.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Circle
                            className={`w-5 h-5 transition-colors ${
                              isNext
                                ? 'text-blue-600'
                                : 'text-slate-300 hover:text-blue-600'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTasks((prev) => ({ ...prev, [ms.id]: !prev[ms.id] }))
                            }
                            className="text-left flex-1 min-w-0"
                          >
                            <p className="text-[11px] font-mono tabular-nums text-violet-700 font-medium">
                              {ms.weekLabel} · {ms.estimatedHours}h
                            </p>
                            <p
                              className={`text-sm sm:text-base font-semibold mt-0.5 ${
                                ms.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                              }`}
                            >
                              {ms.title}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTasks((prev) => ({ ...prev, [ms.id]: !prev[ms.id] }))
                            }
                            aria-expanded={isOpen}
                            aria-label={isOpen ? 'Hide details' : 'Show details'}
                            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg shrink-0"
                          >
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {isOpen && (
                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                            <p className="text-slate-600">{ms.description}</p>
                            {ms.resources.length > 0 && (
                              <ul className="space-y-1 text-slate-700">
                                {ms.resources.map((res) => (
                                  <li key={res.title} className="flex items-start gap-2">
                                    <span className="mt-1.5 w-1 h-1 rounded-full bg-blue-500 shrink-0" aria-hidden="true" />
                                    <span>
                                      <strong>{res.type}:</strong> {res.title}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                disabled={isArchived}
                                maxLength={LIMITS.notesMax}
                                value={currentDraft}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({ ...prev, [ms.id]: e.target.value }))
                                }
                                placeholder="Add a short note..."
                                className="flex-1 px-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 outline-none disabled:opacity-60"
                              />
                              {!isArchived && noteDirty && (
                                <button
                                  type="button"
                                  disabled={savingNoteId === ms.id}
                                  onClick={() => handleSaveNote(ms)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                                >
                                  <Save className="w-3 h-3" aria-hidden="true" />
                                  Save
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.type === 'archive' ? 'Archive plan?' : 'Delete plan?'}
        description={
          pendingAction?.type === 'archive'
            ? `"${pendingAction.roadmap.targetRole}" will become read-only.`
            : `"${pendingAction?.roadmap.targetRole ?? ''}" and all steps will be deleted.`
        }
        confirmLabel={pendingAction?.type === 'archive' ? 'Archive' : 'Delete'}
        destructive={pendingAction?.type === 'delete'}
        busy={confirmBusy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
