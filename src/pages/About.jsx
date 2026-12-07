import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, School, Sparkles, Layers, Github } from "lucide-react";
import { useSeo } from "@/lib/useSeo";

export default function About() {
  useSeo(
    "About FlashFlow — A Privacy-First Flashcard App for Classrooms",
    "FlashFlow is a free, privacy-first flashcard app built by a student for classrooms: AI card creation, five study modes, live games and teacher assignments."
  );

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 md:py-20">
      <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
        ← Back
      </Link>

      <span className="block mt-6 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        About FlashFlow
      </span>
      <h1 className="font-display text-4xl md:text-5xl text-foreground mt-2 tracking-tight">
        Built by a student, made for the classroom.
      </h1>
      <p className="mt-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Created 10 September 2026 · Free · No ads
      </p>

      <div className="mt-8 space-y-5 font-body text-sm md:text-base text-muted-foreground leading-relaxed">
        <p>
          FlashFlow started with a problem close to home. My school stopped using a large flashcard
          site over the way it handled pupil data, and there was nothing to replace it that was both
          quick to revise with and honest about privacy. So I built one: a study app that does the
          job of a flashcard site without collecting more than it needs to.
        </p>
        <p>
          It has been running since 10 September 2026. Every feature on it exists because a real
          revision session needed it — a deck built from class notes, a test the night before, a
          language you have to say out loud rather than just read.
        </p>
      </div>

      <h2 className="mt-12 font-display text-2xl font-bold text-foreground">What you can study with</h2>
      <div className="mt-4 space-y-5 font-body text-sm md:text-base text-muted-foreground leading-relaxed">
        <p>
          Build decks by hand, paste in notes and let AI draft the cards, or import a set you already
          have from CSV, JSON or a spreadsheet. Once a deck exists you can work through it five ways:
          flip through flashcards, take a multiple-choice quiz, type answers from memory, sit a timed
          test, or use speaking practice, which reads each term aloud and listens back to check how
          you say it in the language you are learning.
        </p>
        <p>
          Spaced repetition and active recall do the heavy lifting. Star the terms that keep tripping
          you up, watch your progress build, and pick up where you left off. Public decks can be
          browsed and practised by anyone, with or without an account.
        </p>
      </div>

      <h2 className="mt-12 font-display text-2xl font-bold text-foreground">Made for teachers, not just students</h2>
      <div className="mt-4 space-y-5 font-body text-sm md:text-base text-muted-foreground leading-relaxed">
        <p>
          Teachers can create a class, share a join code, and set decks as assignments with due
          dates. Students see what is due on their home page, and teachers get a dashboard showing
          who has finished, who submitted late and what is now overdue. Teacher accounts can be
          verified against a school email address, which is what the verified badge beside a
          creator's name actually stands for.
        </p>
        <p>
          Two newer pieces are marked beta: FlashFlow Live, a host-and-join class game you run from a
          code, and Exam practice, which writes past-paper style questions for a deck and gives
          feedback on written answers. Both are there because teachers asked for them.
        </p>
      </div>

      <h2 className="mt-12 font-display text-2xl font-bold text-foreground">Free, and private by design</h2>
      <div className="mt-4 space-y-5 font-body text-sm md:text-base text-muted-foreground leading-relaxed">
        <p>
          FlashFlow is free to use and carries no advertising. There are no third-party advertising
          or analytics trackers on the site, and no study data is sold or shared with advertisers.
          Decks and progress are private by default, and you decide what to make public.
        </p>
        <p>
          The source code is public at{" "}
          <a
            href="https://github.com/FlashFlow-Study/FlashFlow"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            github.com/FlashFlow-Study/FlashFlow
          </a>
          , so anyone can check what the site does with their data rather than take it on trust.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { icon: ShieldCheck, title: "Private by default", body: "No ads, no trackers. Your decks stay yours." },
          { icon: School, title: "Classroom-ready", body: "Classes, assignments and a teacher dashboard." },
          { icon: Layers, title: "Five ways to study", body: "Flashcards, quiz, type-in, test and speaking." },
          { icon: Sparkles, title: "AI-assisted", body: "Cards and exam questions drafted from your notes." },
        ].map((f) => (
          <div key={f.title} className="p-5 border border-border bg-card rounded-md">
            <f.icon className="w-5 h-5 text-primary mb-3" />
            <h3 className="font-display text-lg text-foreground">{f.title}</h3>
            <p className="mt-1 font-body text-sm text-muted-foreground">{f.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <Github className="w-3.5 h-3.5" />
        Created 10 September 2026 · Still built by one student
      </div>
    </div>
  );
}