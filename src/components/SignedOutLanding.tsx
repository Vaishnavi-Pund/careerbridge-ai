import { ArrowRight, Compass, Layers, TrendingUp } from 'lucide-react';
import { useState } from 'react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  error: string | null;
}

function GoogleIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="block w-full h-full"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  error,
}: SignedOutLandingProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-100">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            CareerBridge AI
          </a>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#what-you-get" className="hover:text-slate-900 transition-colors whitespace-nowrap">
              What you get
            </a>
            <a href="#how" className="hover:text-slate-900 transition-colors whitespace-nowrap">
              How it works
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap disabled:opacity-65"
          >
            {isSigningIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-5 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-20">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
            <div className="md:col-span-6">
              <p className="text-sm font-medium text-violet-700">
                Your personal career assistant
              </p>
              <h1
                className="mt-2.5 font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.2rem)', textWrap: 'balance' }}
              >
                Pick a career path. Know what to do this week.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-md">
                Simple guidance tailored to your studies, skills, and goals — with zero clutter.
              </p>

              <div className="mt-7 max-w-xs">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <GoogleIcon />
                    </div>
                    <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
                  </div>
                </button>
                <p className="mt-2.5 text-xs text-slate-500">
                  Private account. Your progress saves automatically.
                </p>
                {error && (
                  <p
                    role="alert"
                    className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
                  >
                    {error}
                  </p>
                )}
              </div>
            </div>

            <div className="md:col-span-6">
              <div className="aspect-[16/11] rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                {heroImgFailed ? (
                  <div className="w-full h-full bg-gradient-to-br from-blue-50 via-white to-violet-50 flex items-center justify-center">
                    <Compass className="w-10 h-10 text-blue-600" aria-hidden="true" />
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/hero_career_compass_1798033915673.jpg"
                    alt="Students planning their career path together"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3 Clear Pillars */}
        <section id="what-you-get" className="border-t border-slate-100 bg-slate-50/50">
          <div className="max-w-5xl mx-auto px-5 sm:px-6 py-14">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                {
                  icon: Compass,
                  color: 'text-blue-600 bg-blue-50',
                  title: 'Top 3 Matches',
                  copy: 'See match score, one clear reason, and approx. INR pay.',
                },
                {
                  icon: TrendingUp,
                  color: 'text-violet-700 bg-violet-50',
                  title: 'Visual Skill Gaps',
                  copy: 'Know what you have and what to learn next in seconds.',
                },
                {
                  icon: Layers,
                  color: 'text-blue-600 bg-blue-50',
                  title: 'Weekly Steps',
                  copy: 'Short weekly actions you can check off as you go.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="bg-white border border-slate-200/80 rounded-2xl p-6"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.color}`}>
                    <item.icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 font-display text-base font-semibold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">{item.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Simple CTA Strip */}
        <section id="how" className="max-w-5xl mx-auto px-5 sm:px-6 py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Ready to find your next step?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Add your profile in 1 minute. Get your top 3 paths right away.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            Start now
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      </main>

      <footer className="border-t border-slate-100 bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>CareerBridge AI</span>
          <span>Approximate salary estimates reflect India and vary by city.</span>
        </div>
      </footer>
    </div>
  );
}
