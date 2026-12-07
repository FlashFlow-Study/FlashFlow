import React from "react";
import { Link } from "react-router-dom";
import { Search, Layers, School, UsersRound, TrendingUp, LogIn } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { NOTEMASTER_LOGO, NOTEMASTER_URL } from "@/lib/notemaster";

const LOGO_URL =
  "https://base44.app/api/apps/6aa2f176f13d78a264f4a844/files/mp/public/6aa2f176f13d78a264f4a844/de1e4bac2_flashflow_logo.png";

function TabItem({ to, icon: Icon, label, active }) {
  return (
    <Link
      to={to}
      className={`flex flex-col items-center justify-center gap-1 min-h-[56px] px-1 font-mono text-[10px] uppercase tracking-wide transition-colors ${
        active ? "text-primary" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="whitespace-nowrap">{label}</span>
    </Link>
  );
}

/**
 * Mobile-only chrome: compact top bar with search, the NoteMaster entry and the
 * account avatar, plus the fixed bottom tab bar. The desktop left sidebar
 * handles everything at md and above.
 */
export default function MobileNav({ user, initial, path }) {
  return (
    <>
      <header className="md:hidden sticky top-0 z-30 bg-card/90 backdrop-blur border-b border-border">
        <div className="px-2 h-14 flex items-center justify-between gap-1">
          <Link
            to="/"
            className="inline-flex items-center gap-2 min-w-0 font-display text-lg font-bold text-foreground tracking-tight"
          >
            <img src={LOGO_URL} alt="FlashFlow logo" className="w-8 h-8 rounded-md shrink-0" />
            <span className="truncate">FlashFlow</span>
          </Link>
          <div className="flex items-center gap-0.5 shrink-0">
            <Link
              to="/search"
              aria-label="Search"
              title="Search"
              className="w-11 h-11 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground transition-colors"
            >
              <Search className="w-5 h-5" />
            </Link>
            <a
              href={NOTEMASTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="NoteMaster"
              title="NoteMaster"
              className="w-11 h-11 inline-flex items-center justify-center rounded-md hover:bg-secondary transition-colors"
            >
              <img src={NOTEMASTER_LOGO} alt="" className="w-5 h-5" />
            </a>
            <ThemeToggle compact />
            <Link
              to={user ? "/account" : "/login"}
              aria-label={user ? "Your account" : "Sign in"}
              title={user ? "Your account" : "Sign in"}
              className={`w-11 h-11 inline-flex items-center justify-center rounded-md border transition-colors ${
                path === "/account" ? "border-primary" : "border-border"
              }`}
            >
              {user ? (
                <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-display text-sm font-bold">
                  {initial}
                </span>
              ) : (
                <LogIn className="w-4 h-4 text-foreground" />
              )}
            </Link>
          </div>
        </div>
      </header>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-card border-t border-blue-100 dark:border-blue-900/50">
        <div className={`grid ${user ? "grid-cols-4" : "grid-cols-3"}`}>
          <TabItem to="/" icon={Layers} label="Home" active={path === "/"} />
          <TabItem to="/classrooms" icon={School} label="Classes" active={path.startsWith("/classroom")} />
          {user && (
            <TabItem
              to="/groups"
              icon={UsersRound}
              label="Groups"
              active={path === "/groups" || path.startsWith("/group/")}
            />
          )}
          {user && (
            <TabItem to="/progress" icon={TrendingUp} label="Progress" active={path === "/progress"} />
          )}
          {!user && <TabItem to="/login" icon={LogIn} label="Sign in" active={path === "/login"} />}
        </div>
      </nav>
    </>
  );
}