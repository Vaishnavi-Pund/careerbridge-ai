import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  Trash2,
} from 'lucide-react';
import { LIMITS } from '../lib/validation';
import type { CareerAssessment, StudentProfile } from '../types/career';
import { ConfirmDialog } from './ConfirmDialog';

interface RecommendationsViewProps {
  profile: StudentProfile | null;
  assessments: CareerAssessment[];
  onGenerate: (focusPrompt: string) => Promise<CareerAssessment>;
  onDelete: (assessmentId: string) => Promise<void>;
  onOpenSkillGap: (roleTitle: string) => void;
  onOpenRoadmaps: (roleTitle: string) => void;
  onGoToProfile: () => void;
}

function formatDate(ts: CareerAssessment['createdAt']): string {
  if (!ts) return 'Today';
  try {
    return ts.toDate().toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

function toShortLines(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean);
}

function conciseLine(text: string): string {
  const first = text.split(/(?<=[.!?])\s+/)[0] || text;
  return first.length > 105 ? `${first.slice(0, 102).trim()}…` : first;
}

export function RecommendationsView({
  profile,
  assessments,
  onGenerate,
  onDelete,
  onOpenSkillGap,
  onOpenRoadmaps,
  onGoToProfile,
}: RecommendationsViewProps) {
  const [focusPrompt, setFocusPrompt] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(assessments[0]?.id ?? null);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CareerAssessment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const active = assessments.find((a) => a.id === selectedId) ?? assessments[0] ?? null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onGoToProfile();
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const created = await onGenerate(focusPrompt.trim());
      setSelectedId(created.id);
      setExpandedCards({});
      setFocusPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch matches. Try again.');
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
        const next = assessments.find((a) => a.id !== pendingDelete.id);
        setSelectedId(next?.id ?? null);
      }
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete saved matches.');
    } finally {
      setDeleting(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <Compass className="w-8 h-8 text-blue-600 mx-auto mb-3" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-slate-900">
          Add your profile first
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Share your degree and skills to get your 3 best matches.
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

  // Strictly display only the 3 most relevant matches
  const topThree = [...(active?.recommendations ?? [])]
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 3);

  const leadRole = topThree[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Compact Prompt Bar */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            id="focusPrompt"
            type="text"
            maxLength={LIMITS.focusPromptMax}
            value={focusPrompt}
            onChange={(e) => setFocusPrompt(e.target.value)}
            placeholder="Any preference? (e.g., remote, creative, high growth)"
            aria-label="Optional career preference"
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
                Matching...
              </>
            ) : (
              'Get top 3 matches'
            )}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2">
            {error}
          </p>
        )}
      </form>

      {/* Saved History Strip */}
      {assessments.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {assessments.map((item) => {
            const isSelected = active?.id === item.id;
            return (
              <div
                key={item.id}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-blue-50 border-blue-200 text-blue-800 font-medium'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setExpandedCards({});
                  }}
                  className="whitespace-nowrap max-w-[160px] truncate"
                >
                  {formatDate(item.createdAt)} · {item.recommendations[0]?.title || 'Matches'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(item)}
                  aria-label={`Delete ${item.title}`}
                  className="text-slate-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {assessments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Compass className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
          <p className="font-display text-base font-semibold text-slate-900">
            Ready when you are
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Tap <strong className="text-slate-700">Get top 3 matches</strong> to see your best options.
          </p>
        </div>
      ) : (
        active && (
          <div className="space-y-4">
            {/* Single highlighted Next Action line */}
            {leadRole && (
              <div className="bg-violet-50/70 border border-violet-200/80 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-violet-700">Recommended next step</p>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {leadRole.nextStep}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSkillGap(leadRole.title)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Check {leadRole.title} gaps
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Strictly 3 Clean Match Cards */}
            <div className="space-y-3.5">
              {topThree.map((rec, index) => {
                const isOpen = Boolean(expandedCards[rec.title]);
                const dailyLines = toShortLines(rec.dailyWork);

                return (
                  <article
                    key={rec.title}
                    className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 transition-colors hover:border-slate-300"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-mono tabular-nums font-semibold text-blue-700">
                            #{index + 1}
                          </span>{' '}
                          · {rec.domain}
                        </p>
                        <h3 className="mt-0.5 font-display text-lg sm:text-xl font-bold text-slate-900">
                          {rec.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {conciseLine(rec.rationale)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0">
                        <span className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-blue-700">
                          {rec.fitScore}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCards((prev) => ({
                              ...prev,
                              [rec.title]: !prev[rec.title],
                            }))
                          }
                          aria-expanded={isOpen}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
                        >
                          {isOpen ? 'Less' : 'View Details'}
                          {isOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3.5 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          index === 0 ? 'bg-blue-600' : index === 1 ? 'bg-violet-600' : 'bg-slate-400'
                        }`}
                        style={{ width: `${rec.fitScore}%` }}
                      />
                    </div>

                    {isOpen && (
                      <div className="mt-4 pt-4 border-t border-slate-100 space-y-4 text-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="bg-slate-50 rounded-xl p-3.5">
                            <p className="text-[11px] text-slate-500">
                              Approx. pay (India · varies by city)
                            </p>
                            <p className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900">
                              {rec.averageSalary}
                            </p>
                          </div>
                          <div className="bg-slate-50 rounded-xl p-3.5">
                            <p className="text-[11px] text-slate-500">Key skills</p>
                            <p className="mt-0.5 text-slate-800 font-medium">
                              {rec.coreSkills.slice(0, 4).join(' · ')}
                            </p>
                          </div>
                        </div>

                        <div>
                          <p className="text-xs font-medium text-slate-500 mb-1">Day-to-day</p>
                          <ul className="space-y-1 text-slate-700 text-sm">
                            {dailyLines.map((line) => (
                              <li key={line} className="flex items-start gap-2">
                                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" aria-hidden="true" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenSkillGap(rec.title)}
                            className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors"
                          >
                            Check skill gaps
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenRoadmaps(rec.title)}
                            className="px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors"
                          >
                            Start weekly plan
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete saved matches?"
        description={`"${pendingDelete?.title ?? ''}" will be removed from your account.`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
