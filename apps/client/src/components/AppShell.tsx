import type { ReactNode } from "react";
import { BarChart3, CalendarClock, LayoutDashboard, LogOut, Sparkles, UsersRound } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuthStore } from "../store/auth";

export function AppShell({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">IM</div>
          <div>
            <strong>IntellMeet</strong>
            <span>Enterprise workspace</span>
          </div>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          <NavLink to="/app" className="nav-item">
            <LayoutDashboard size={18} />
            Overview
          </NavLink>
          <a className="nav-item" href="#meetings">
            <CalendarClock size={18} />
            Meetings
          </a>
          <a className="nav-item" href="#tasks">
            <UsersRound size={18} />
            Work board
          </a>
          <a className="nav-item" href="#analytics">
            <BarChart3 size={18} />
            Analytics
          </a>
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">{user?.name.slice(0, 2).toUpperCase()}</div>
            <div>
              <strong>{user?.name}</strong>
              <span>{user?.role}</span>
            </div>
          </div>
          <button className="icon-button wide" type="button" onClick={logout}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">
              <Sparkles size={14} />
              AI meeting intelligence
            </span>
            <h1>Meeting command center</h1>
          </div>
          <div className="topbar-meta">
            <span>{user?.teamName ?? "Product Operations"}</span>
            <strong>{new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}</strong>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
