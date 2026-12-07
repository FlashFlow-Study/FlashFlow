import React from "react";
import { BadgeCheck, Compass, BarChart3, User, Pin, Sparkles, Users } from "lucide-react";

/**
 * What verification actually gets you, limited to features that exist today.
 * Views and copies are deliberately left out — the app doesn't track them.
 */
const BENEFITS = [
  {
    icon: BadgeCheck,
    text: "A verified badge beside your name, and on every deck you publish in Discover and Search.",
  },
  {
    icon: Compass,
    text: "Listing in Discover, the public directory — making a set public and sharing the link is open to everyone, listing it in Discover is verified-only.",
  },
  {
    icon: BarChart3,
    text: "A creator panel on your profile showing stars for each deck.",
  },
  {
    icon: User,
    text: "A public creator page at /creator/your-name listing your public sets, easy to share.",
  },
  {
    icon: Pin,
    text: "Pin up to three decks to the top of your profile.",
  },
  {
    icon: Sparkles,
    text: "Early access to new features as they ship, including Live and Exam practice when they're marked early access.",
  },
  {
    icon: Users,
    text: "A larger participant cap when you host a FlashFlow Live game — 200 players instead of 100.",
  },
];

export default function VerificationBenefits() {
  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl text-foreground">What verification gets you</h2>
      <ul className="mt-3 space-y-2">
        {BENEFITS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5">
            <Icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span className="font-body text-sm text-muted-foreground leading-snug">{text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 font-body text-xs text-muted-foreground">
        More coming soon. <span className="italic">Creator tools and better discovery — not available yet.</span>
      </p>
    </section>
  );
}