import { useEffect, useState } from 'react';
import { Check, Plus, Save, X } from 'lucide-react';
import {
  EDUCATION_LEVELS,
  LIMITS,
  studentProfileInputSchema,
  WORK_STYLES,
  type EducationLevel,
  type StudentProfileInput,
  type WorkStyle,
} from '../lib/validation';
import type { StudentProfile } from '../types/career';

const SUGGESTED_INTERESTS = [
  'Artificial Intelligence',
  'Product Design',
  'Healthcare Tech',
  'Data Science',
  'Finance',
  'Cybersecurity',
  'Software Engineering',
  'Sustainability',
];

const SUGGESTED_SKILLS = [
  'Python',
  'SQL',
  'Excel',
  'JavaScript',
  'React',
  'Statistics',
  'UI/UX Research',
  'Communication',
];

interface ProfileViewProps {
  profile: StudentProfile | null;
  defaultName: string;
  email: string;
  onSave: (input: StudentProfileInput) => Promise<void>;
  onNavigateNext?: () => void;
}

export function ProfileView({
  profile,
  defaultName,
  email,
  onSave,
  onNavigateNext,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(profile?.fullName || defaultName || '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    profile?.educationLevel || 'Undergraduate'
  );
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [major, setMajor] = useState(profile?.major || '');
  const [graduationYear, setGraduationYear] = useState(profile?.graduationYear || '');
  const [interests, setInterests] = useState<string[]>(profile?.interests || []);
  const [skills, setSkills] = useState<string[]>(profile?.skills || []);
  const [careerGoals, setCareerGoals] = useState(profile?.careerGoals || '');
  const [weeklyHours, setWeeklyHours] = useState(profile?.weeklyHours ?? 10);
  const [preferredWorkStyle, setPreferredWorkStyle] = useState<WorkStyle>(
    profile?.preferredWorkStyle || 'Collaborative Teams'
  );

  const [interestInput, setInterestInput] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setEducationLevel(profile.educationLevel);
    setInstitution(profile.institution);
    setMajor(profile.major);
    setGraduationYear(profile.graduationYear);
    setInterests(profile.interests);
    setSkills(profile.skills);
    setCareerGoals(profile.careerGoals);
    setWeeklyHours(profile.weeklyHours);
    setPreferredWorkStyle(profile.preferredWorkStyle);
  }, [profile]);

  const addInterest = (raw: string) => {
    const clean = raw.trim().slice(0, LIMITS.skillItemMax);
    if (!clean) return;
    if (interests.length >= LIMITS.interestsMax) {
      setError(`Maximum ${LIMITS.interestsMax} interests allowed.`);
      return;
    }
    if (interests.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setInterestInput('');
      return;
    }
    setInterests((prev) => [...prev, clean]);
    setInterestInput('');
    setError(null);
  };

  const addSkill = (raw: string) => {
    const clean = raw.trim().slice(0, LIMITS.skillItemMax);
    if (!clean) return;
    if (skills.length >= LIMITS.skillsMax) {
      setError(`Maximum ${LIMITS.skillsMax} skills allowed.`);
      return;
    }
    if (skills.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setSkillInput('');
      return;
    }
    setSkills((prev) => [...prev, clean]);
    setSkillInput('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    const parsed = studentProfileInputSchema.safeParse({
      fullName,
      educationLevel,
      institution,
      major,
      graduationYear,
      interests,
      skills,
      careerGoals,
      weeklyHours,
      preferredWorkStyle,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please review your profile fields.');
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed.data);
      setSavedNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const completionPct = Math.round(
    ([
      Boolean(fullName.trim()),
      Boolean(major.trim()),
      interests.length >= 2,
      skills.length >= 2,
      Boolean(careerGoals.trim()),
    ].filter(Boolean).length /
      5) *
      100
  );

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Compact Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Your Profile
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">{email}</p>
        </div>

        <div className="w-full sm:w-44">
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>Completeness</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {completionPct}%
            </span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100"
      >
        {/* Basics */}
        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="fullName" className="block text-xs font-medium text-slate-600 mb-1">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              required
              maxLength={LIMITS.fullNameMax}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Aarav Sharma"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
            />
          </div>

          <div>
            <label htmlFor="educationLevel" className="block text-xs font-medium text-slate-600 mb-1">
              Education level
            </label>
            <select
              id="educationLevel"
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
            >
              {EDUCATION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="major" className="block text-xs font-medium text-slate-600 mb-1">
              Degree / Major
            </label>
            <input
              id="major"
              type="text"
              maxLength={LIMITS.majorMax}
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="e.g., B.Tech CSE, B.Com, BBA"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="institution" className="block text-xs font-medium text-slate-600 mb-1">
                College / School
              </label>
              <input
                id="institution"
                type="text"
                maxLength={LIMITS.institutionMax}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
              />
            </div>
            <div>
              <label htmlFor="graduationYear" className="block text-xs font-medium text-slate-600 mb-1">
                Year
              </label>
              <input
                id="graduationYear"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="2027"
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition"
              />
            </div>
          </div>
        </div>

        {/* Interests & Skills */}
        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="interestInput" className="font-medium text-slate-600">
                Interests
              </label>
              <span className="font-mono tabular-nums text-slate-400">
                {interests.length}/{LIMITS.interestsMax}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                id="interestInput"
                type="text"
                maxLength={LIMITS.skillItemMax}
                value={interestInput}
                onChange={(e) => setInterestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addInterest(interestInput);
                  }
                }}
                placeholder="Add an interest..."
                className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 outline-none transition"
              />
              <button
                type="button"
                onClick={() => addInterest(interestInput)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            </div>
            {interests.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {interests.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setInterests((prev) => prev.filter((x) => x !== item))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-violet-800 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100 transition-colors"
                  >
                    {item}
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              {SUGGESTED_INTERESTS.filter(
                (s) => !interests.some((i) => i.toLowerCase() === s.toLowerCase())
              )
                .slice(0, 5)
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addInterest(s)}
                    className="hover:text-blue-700 transition-colors"
                  >
                    + {s}
                  </button>
                ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="skillInput" className="font-medium text-slate-600">
                Skills you have
              </label>
              <span className="font-mono tabular-nums text-slate-400">
                {skills.length}/{LIMITS.skillsMax}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                id="skillInput"
                type="text"
                maxLength={LIMITS.skillItemMax}
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill(skillInput);
                  }
                }}
                placeholder="Add a skill..."
                className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 outline-none transition"
              />
              <button
                type="button"
                onClick={() => addSkill(skillInput)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add
              </button>
            </div>
            {skills.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {skills.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSkills((prev) => prev.filter((x) => x !== item))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                  >
                    {item}
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              {SUGGESTED_SKILLS.filter(
                (s) => !skills.some((i) => i.toLowerCase() === s.toLowerCase())
              )
                .slice(0, 5)
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addSkill(s)}
                    className="hover:text-blue-700 transition-colors"
                  >
                    + {s}
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Pace & Goal */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="preferredWorkStyle" className="block text-xs font-medium text-slate-600 mb-1">
                Work style
              </label>
              <select
                id="preferredWorkStyle"
                value={preferredWorkStyle}
                onChange={(e) => setPreferredWorkStyle(e.target.value as WorkStyle)}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 outline-none transition"
              >
                {WORK_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="weeklyHours" className="font-medium text-slate-600">
                  Study time / week
                </label>
                <span className="font-mono tabular-nums font-semibold text-blue-700">
                  {weeklyHours} hrs
                </span>
              </div>
              <input
                id="weeklyHours"
                type="range"
                min={LIMITS.weeklyHoursMin}
                max={40}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label htmlFor="careerGoals" className="block text-xs font-medium text-slate-600 mb-1">
              Short goal (optional)
            </label>
            <textarea
              id="careerGoals"
              rows={2}
              maxLength={LIMITS.careerGoalsMax}
              value={careerGoals}
              onChange={(e) => setCareerGoals(e.target.value)}
              placeholder="e.g., Land a summer internship in analytics or product."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none transition resize-y"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5"
            >
              {error}
            </p>
          )}
          {savedNotice && (
            <div className="flex items-center justify-between gap-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
              <span className="inline-flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                {savedNotice}
              </span>
              {onNavigateNext && (
                <button
                  type="button"
                  onClick={onNavigateNext}
                  className="text-xs font-medium text-emerald-900 underline underline-offset-2 whitespace-nowrap"
                >
                  Find top 3 matches
                </button>
              )}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-65"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
