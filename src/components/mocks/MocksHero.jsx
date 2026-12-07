import React from "react";
import { ArrowRight, Share2 } from "lucide-react";
import MainLink from "@/components/mocks/MainLink";

const SUBJECTS = ["Maths", "Science", "English", "History", "Geography"];

const CSS = `
.mocksh-hero { position: relative; isolation: isolate; overflow: hidden; background: hsl(var(--background)); }
.mocksh-bg { position: absolute; inset: 0; z-index: 0; overflow: hidden;
  background:
    radial-gradient(20% 14% at 50% 60%, hsl(var(--primary) / 0.24) 0%, hsl(var(--primary) / 0.09) 55%, transparent 100%),
    linear-gradient(180deg,
      hsl(var(--background)) 0%,
      hsl(var(--primary) / 0.05) 35%,
      hsl(var(--primary) / 0.09) 58%,
      hsl(var(--primary) / 0.13) 76%,
      hsl(var(--primary) / 0.18) 90%,
      hsl(var(--primary) / 0.22) 100%);
}
.mocksh-rings { position: absolute; left: 50%; top: 60%; width: 150%; aspect-ratio: 1;
  transform: translate(-50%, -50%) perspective(680px) rotateX(62deg); transform-origin: 50% 50%;
  -webkit-mask-image: radial-gradient(closest-side, #000 55%, rgba(0,0,0,0) 100%);
  mask-image: radial-gradient(closest-side, #000 55%, rgba(0,0,0,0) 100%); }
.mocksh-rings::before { content: ""; position: absolute; inset: -25%;
  background: repeating-radial-gradient(circle at 50% 50%,
    transparent 0 12.5px,
    hsl(var(--primary) / 0.26) 13px 14px,
    transparent 14.5px 15px); }
@media (prefers-reduced-motion: no-preference) {
  .mocksh-rings::before { animation: mocksh-breathe 8s ease-in-out infinite; }
}
@keyframes mocksh-breathe { 0%, 100% { transform: scale(1); opacity: 0.9; } 50% { transform: scale(1.05); opacity: 1; } }
.mocksh-frame { position: relative; z-index: 2; max-width: 80rem; margin: 0 auto;
  display: flex; flex-direction: column; align-items: center; gap: clamp(26px, 4vw, 46px);
  padding: clamp(44px, 7vw, 88px) clamp(20px, 5vw, 64px) clamp(26px, 4vw, 42px); }
.mocksh-inner { display: flex; flex-direction: column; align-items: center; text-align: center;
  gap: clamp(14px, 2.2vw, 20px); width: 100%; }
.mocksh-label { font-family: var(--font-mono); font-size: 0.625rem; letter-spacing: 0.3em;
  text-transform: uppercase; color: hsl(var(--primary)); }
.mocksh-title { margin: 0; font-family: var(--font-display); font-weight: 700; color: hsl(var(--foreground));
  font-size: clamp(2.1rem, 1rem + 5.4vw, 4.25rem); line-height: 1.05; letter-spacing: -0.02em; max-width: 18em; }
.mocksh-lead { margin: 0; max-width: 64ch; font-family: var(--font-body); color: hsl(var(--muted-foreground));
  font-size: clamp(0.9rem, 0.85rem + 0.35vw, 1.05rem); line-height: 1.6; }
.mocksh-stats { margin: 0; font-family: var(--font-mono); font-size: 0.6875rem; letter-spacing: 0.18em;
  text-transform: uppercase; color: hsl(var(--foreground) / 0.85); }
.mocksh-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 4px; }
.mocksh-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px;
  padding: 12px 22px; border-radius: var(--radius); font-family: var(--font-mono); font-size: 0.6875rem;
  letter-spacing: 0.18em; text-transform: uppercase; text-decoration: none; cursor: pointer;
  transition: background-color .2s ease, color .2s ease, border-color .2s ease, opacity .2s ease; }
.mocksh-btn--solid { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); border: 1px solid hsl(var(--primary)); }
.mocksh-btn--solid:hover { opacity: 0.9; }
.mocksh-btn--ghost { background: hsl(var(--card) / 0.6); color: hsl(var(--foreground)); border: 1px solid hsl(var(--border)); }
.mocksh-btn--ghost:hover { border-color: hsl(var(--primary)); color: hsl(var(--primary)); }
.mocksh-btn:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
.mocksh-subjects { position: relative; z-index: 2; width: 100%; display: flex; flex-wrap: wrap;
  align-items: center; justify-content: center; gap: 10px; }
.mocksh-subjects-label { font-family: var(--font-mono); font-size: 0.625rem; letter-spacing: 0.24em;
  text-transform: uppercase; color: hsl(var(--muted-foreground)); margin-right: 4px; }
.mocksh-subject { font-family: var(--font-mono); font-size: 0.625rem; letter-spacing: 0.2em;
  text-transform: uppercase; color: hsl(var(--foreground) / 0.9); border: 1px solid hsl(var(--primary) / 0.3);
  padding: 6px 10px; border-radius: var(--radius); }
@media (prefers-reduced-motion: no-preference) {
  .mocksh-title { animation: mocksh-rise .7s cubic-bezier(.2,.7,.2,1) both; }
  .mocksh-lead, .mocksh-stats { animation: mocksh-rise .7s .08s cubic-bezier(.2,.7,.2,1) both; }
  .mocksh-actions { animation: mocksh-rise .7s .16s cubic-bezier(.2,.7,.2,1) both; }
  .mocksh-subjects { animation: mocksh-rise .7s .24s cubic-bezier(.2,.7,.2,1) both; }
}
@keyframes mocksh-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
`;

/**
 * Full-bleed mock-season hero: gradient field with a perspective ripple,
 * centred label / headline / intro / CTAs, and a subject strip along the bottom.
 */
export default function MocksHero({ startHref, statLine, onShare }) {
  return (
    <section aria-label="Mock exam revision sets" className="mocksh-hero border-b border-blue-100 dark:border-blue-900/40">
      <style>{CSS}</style>

      <div className="mocksh-bg" aria-hidden="true">
        <div className="mocksh-rings" />
      </div>

      <div className="mocksh-frame">
        <div className="mocksh-inner">
          <span className="mocksh-label">Mock season</span>
          <h1 className="mocksh-title">Mock exam revision sets</h1>
          <p className="mocksh-lead">
            Free flashcard sets for GCSE and A Level, built for the November and December mocks.
            No account needed — open a set and start revising.
          </p>
          <p className="mocksh-stats">{statLine}</p>
          <div className="mocksh-actions">
            <MainLink to={startHref} className="mocksh-btn mocksh-btn--solid">
              Start revising <ArrowRight className="w-3.5 h-3.5" />
            </MainLink>
            <MainLink to="/discover" className="mocksh-btn mocksh-btn--ghost">
              Browse all decks
            </MainLink>
            <button type="button" onClick={onShare} className="mocksh-btn mocksh-btn--ghost">
              <Share2 className="w-3.5 h-3.5" /> Share this page
            </button>
          </div>
        </div>

        <div className="mocksh-subjects">
          <span className="mocksh-subjects-label">Subjects covered</span>
          {SUBJECTS.map((subject) => (
            <span key={subject} className="mocksh-subject">
              {subject}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}